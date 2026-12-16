// bucle de reproducción. mientras suena avanza el clip activo, salta al siguiente al terminar y
// deriva el cabezal del tiempo real del video, con una red de seguridad contra estancamientos

import { RefObject, useEffect } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { clipEnTiempo } from '../../../lib/timeline/clips'
import { gananciaEn, fundidoAudioEn } from '../../../lib/audio/gain'
import { Clip } from '../../../types/timeline'
import { cruceCentradoEn, fundidoTransicionAudio } from '../../../lib/transitions/paint'
import { esTransicionReal } from './transitionKinds'
import { sincronizarVideoActivo, seguirFondoBorroso, precargarSiguiente, instanteSeguro } from './clipChange'
import { AudioGraph } from './useAudioGraph'

export function usePlaybackLoop({
  reproduciendo,
  clipsOrdenados,
  total,
  irA,
  pausar,
  phRef,
  videosRef,
  fondosRef,
  audio,
}: {
  reproduciendo: boolean
  clipsOrdenados: Clip[]
  total: number
  irA: ReturnType<typeof useEditorStore.getState>['irA']
  pausar: ReturnType<typeof useEditorStore.getState>['pausar']
  phRef: RefObject<number>
  videosRef: RefObject<Map<string, HTMLVideoElement>>
  fondosRef: RefObject<Map<string, HTMLVideoElement>>
  audio: AudioGraph
}) {
  const { audioCtxRef, gananciasClipRef, audioRef, asegurarGrafo, cablearVideo, rampaGanancia, pausarSuave } = audio
  // durante la reproducción avanza el clip activo y salta al siguiente al
  // terminar; el cabezal se calcula desde el tiempo real del video
  useEffect(() => {
    if (!reproduciendo) return
    // se puede reproducir aunque no haya ningún video: basta con que el proyecto
    // dure algo (un texto, un dibujo o un audio ya le dan duración). solo se para
    // en seco si de verdad no hay nada que mostrar ni oír
    if (total <= 0) {
      pausar()
      return
    }
    // el contexto de audio arranca suspendido; se reanuda dentro del gesto de
    // reproducir para que el navegador deje sonar
    asegurarGrafo()
    if (audioCtxRef.current?.state === 'suspended') audioCtxRef.current.resume().catch(() => {})
    let raf = 0
    let cancelado = false
    // red de seguridad contra congelamientos: si el video del clip activo no está
    // listo (recién duplicado y aún cargando, buffer, cambio de clip), su
    // currentTime deja de avanzar y, atado a él, el cabezal se quedaba clavado. se
    // vigila cuánto lleva el video sin progresar y, pasado un umbral, el cabezal
    // avanza con el reloj para que la línea de tiempo nunca se congele
    let tPrev = performance.now()
    let ctPrev = -1
    let estancado = 0

    const paso = () => {
      if (cancelado) return
      // si el cabezal se movió a mano durante la reproducción (arrastrando la línea
      // azul), el store tendrá un instante distinto del que sigue el video. en ese
      // caso la reproducción salta a esa posición en vez de ignorarla, para poder
      // rebobinar o adelantar sin tener que pausar antes
      let ph = phRef.current
      const playheadStore = useEditorStore.getState().playhead
      const salto = Math.abs(playheadStore - ph) > 0.05
      if (salto) {
        ph = playheadStore
        phRef.current = ph
      }
      // tiempo real transcurrido desde el fotograma anterior, acotado por si la pestaña
      // estuvo en segundo plano y volvió con un salto enorme. se calcula aquí arriba
      // porque también hace avanzar el cabezal cuando no hay ningún clip de video que
      // marque el ritmo. antes se sumaba un 0.033 fijo por fotograma dando por hecho 30
      // hz, y en una pantalla de 60 o 120 hz el cabezal corría al doble o al cuádruple
      const ahora = performance.now()
      const dt = Math.min(0.25, (ahora - tPrev) / 1000)
      tPrev = ahora
      // mientras se graba un recorrido, la reproducción no se para al llegar al
      // final: el cabezal sigue y el elemento se va estirando para abarcar todo el
      // movimiento, tal como se pidió. fuera de la grabación, al acabar el montaje
      // se detiene en el último fotograma
      const grabando = useEditorStore.getState().grabandoMovimiento
      // mientras se graba, el bloque de la capa se estira cuadro a cuadro hasta el
      // cabezal, aunque el cursor no se mueva. así la toma no se corta y el elemento
      // no desaparece del visor al pasar del final que tenía el bloque
      if (grabando) useEditorStore.getState().crecerCapaGrabando(ph)
      if (ph >= total && !grabando) {
        irA(total)
        pausar()
        // nada puede seguir corriendo por detrás. si algún clip o el fondo borroso
        // se quedan reproduciendo, la imagen sigue moviéndose con el cabezal ya
        // parado y parece que el video se repitiera
        videosRef.current.forEach((el) => {
          if (!el.paused) el.pause()
        })
        fondosRef.current.forEach((el) => {
          if (!el.paused) el.pause()
        })
        return
      }
      // los metadatos se leen en vivo para que esconder o silenciar un nivel
      // surta efecto sin cortar la reproducción
      const metas = useEditorStore.getState().pistasMeta
      const ocultasVivo = new Set<number>()
      metas.forEach((m, i) => {
        if (m.oculta) ocultasVivo.add(i)
      })
      const act = clipEnTiempo(clipsOrdenados, ph, ocultasVivo)
      if (!act) {
        // ya en el final del montaje y sin video que marque el ritmo (el audio o una
        // capa duran un poco más que el último clip): se detiene de verdad. sin esto
        // el bucle se quedaba girando con reproduciendo en true, y darle al play luego
        // solo pausaba ese estado congelado, dando la sensación de que "no hacía nada"
        if (!grabando && ph >= total - 0.02) {
          irA(total)
          pausar()
          videosRef.current.forEach((el) => { if (!el.paused) el.pause() })
          fondosRef.current.forEach((f) => { if (!f.paused) f.pause() })
          return
        }
        // sin clip de video que marque el ritmo, el cabezal avanza con el reloj real.
        // el avance normal se topa al final del montaje; grabando no, para que el
        // recorrido pueda pasarse y estirar el bloque
        phRef.current = grabando ? ph + dt : Math.min(ph + dt, total)
        irA(phRef.current)
        raf = requestAnimationFrame(paso)
        return
      }
      const v = videosRef.current.get(act.id)
      if (!v) {
        raf = requestAnimationFrame(paso)
        return
      }
      // fin del clip, en el tiempo del video (fin del recorte) y en el del montaje.
      // si este clip es lo último de la línea de tiempo y su video ya se terminó, la
      // reproducción se detiene aquí y se queda clavada en el último fotograma. sin
      // esta guarda, un video que acaba un pelín antes de que el cabezal alcance el
      // total se volvía a mandar reproducir, y darle play a un video ya terminado lo
      // reinicia desde cero: de ahí que la reproducción "volviera sola al inicio"
      const finUsoClip = act.recorteInicio + act.duracion * act.velocidad
      const finClip = act.inicio + act.duracion
      // se detiene solo si el cabezal llegó de verdad al final. antes bastaba con que el
      // video estuviera en `ended`, y al reiniciar desde el principio (con el `ended`
      // todavía puesto del pase anterior) esta guarda saltaba en el primer fotograma y
      // devolvía el cabezal al total: por eso "no se podía volver a reproducir"
      if (
        !grabando &&
        finClip >= total - 0.02 &&
        ph >= finClip - 0.05 &&
        (v.ended || v.currentTime >= finUsoClip - 0.03)
      ) {
        v.pause()
        irA(total)
        pausar()
        videosRef.current.forEach((el) => {
          if (!el.paused) el.pause()
        })
        fondosRef.current.forEach((el) => {
          if (!el.paused) el.pause()
        })
        return
      }
      // en un cruce centrado corren los dos clips a la vez: el activo por su camino normal
      // y el otro (el que sale, rodando hacia su cola; o el que entra, desde su cabeza aún
      // antes de su inicio) también, para que ninguna imagen se congele. su audio va a
      // cero para que no suene doble
      const cruceVivo = cruceCentradoEn(clipsOrdenados, ph, esTransicionReal)
      const companero = cruceVivo ? (act.id === cruceVivo.entra.id ? cruceVivo.sale : cruceVivo.entra) : null
      const companeroId = companero?.id
      clipsOrdenados.forEach((c) => {
        if (c.id !== act.id && c.id !== companeroId) {
          const otro = videosRef.current.get(c.id)
          if (otro && !otro.paused) pausarSuave(c.id, otro)
        }
      })
      const nodo = asegurarGrafo()
      cablearVideo(act.id, v)
      // el VOLUMEN de cada clip (su volumen propio, sus fundidos y el cruce de audio de la
      // transición) vive en su ganancia PROPIA, no en la maestra; así el que sale y el que entra de
      // un cruce pueden sonar a la vez cada uno con su curva. la maestra solo lleva lo compartido
      // (franjas, volumen general y el del preview). el silencio del nivel, el mudo o el clip
      // silenciado lo dejan en cero
      const volPropio = (c: Clip): number =>
        metas[c.pista]?.silenciada || c.mudo || c.silenciado
          ? 0
          : (c.volumen ?? 1) *
            fundidoAudioEn(ph, c.inicio, c.duracion, c.fundidoEntrada, c.fundidoSalida) *
            fundidoTransicionAudio(clipsOrdenados, ph, c.id)
      const gAct = gananciasClipRef.current.get(act.id)
      if (gAct) rampaGanancia(gAct, volPropio(act))
      // el compañero sigue corriendo, y su AUDIO ya no se calla del todo: entra con el cruce de la
      // transición (desde el medio del solape), para que se oiga el fundido de sonido entre planos
      if (companero) {
        const cv = videosRef.current.get(companero.id)
        if (cv) {
          cablearVideo(companero.id, cv)
          const gc = gananciasClipRef.current.get(companero.id)
          if (gc) rampaGanancia(gc, volPropio(companero))
          cv.playbackRate = companero.velocidad
          // su tiempo continuo: la cola del que sale, o la cabeza del que entra antes de
          // su inicio (offset negativo). se recoloca si está pausado o se desfasó; si ya
          // venía rodando, se deja para no dar tirones
          const objetivo = companero.recorteInicio + (ph - companero.inicio) * companero.velocidad
          if (cv.paused || Math.abs(cv.currentTime - objetivo) > 0.4) {
            try {
              cv.currentTime = instanteSeguro(cv, objetivo)
            } catch {
              // sin metadatos todavía
            }
          }
          if (cv.paused) cv.play().catch(() => {})
        }
      }
      // un nivel silenciado no aporta sonido: su clip se ve pero la ganancia baja
      // a cero, igual que hará la exportación
      if (nodo) {
        // la maestra solo lleva lo COMPARTIDO por todos los clips: las franjas de ganancia, el
        // volumen general del proyecto y el del preview. el volumen y los fundidos de cada clip (y
        // el silencio de su nivel o su mudo) ya van en su ganancia propia, arriba, para que el cruce
        // de audio de una transición suene con los dos clips a la vez
        nodo.gain.value =
          gananciaEn(audioRef.current.regiones, audioRef.current.general, ph) * audioRef.current.preview
      }
      // recolocar el video activo, seguir con los fondos borrosos y precargar el clip que viene son
      // los pasos que tocan los elementos al cambiar de clip, y viven juntos en clipChange.ts
      const recolocado = sincronizarVideoActivo(v, act, ph, salto)
      seguirFondoBorroso(fondosRef, act, v, companero, companeroId)
      precargarSiguiente(act, companeroId, clipsOrdenados, videosRef, fondosRef)
      // recolocar el video es un seek asíncrono: su currentTime todavía no refleja el
      // instante pedido, así que no se puede calcular el cabezal desde él (aún valdría 0 y
      // saltaría al inicio del clip). la diferencia clave está en QUÉ pasó:
      // - salto a mano (arrastrando la línea azul): el cabezal se queda donde el usuario soltó,
      //   esperando a que el video reenganche. no debe avanzar solo
      // - cambio de clip normal: el video nuevo entra pausado y tarda uno o dos fotogramas en
      //   arrancar. si el cabezal se CONGELA esperándolo, el corte se ve "pegado", repitiendo el
      //   último cuadro varias veces. por eso, en este caso, el cabezal AVANZA con el reloj y el
      //   video reengancha en cuanto tenga datos, dando un corte fluido
      if (recolocado) {
        phRef.current = Math.min(salto ? ph : ph + dt, total)
        irA(phRef.current)
        ctPrev = -1
        estancado = 0
        raf = requestAnimationFrame(paso)
        return
      }
      const finUso = act.recorteInicio + act.duracion * act.velocidad
      if (v.currentTime >= finUso - 0.02) {
        v.pause()
        phRef.current = Math.min(act.inicio + act.duracion, total)
        irA(phRef.current)
        raf = requestAnimationFrame(paso)
        return
      }
      // ¿avanzó el video desde la última vuelta? si no, se acumula ese tiempo; en
      // cuanto cambia su currentTime se reinicia el contador de estancamiento
      if (v.currentTime === ctPrev) estancado += dt
      else {
        estancado = 0
        ctPrev = v.currentTime
      }
      let nuevo: number
      if (estancado > 0.15) {
        // el video lleva un buen rato sin progresar: el cabezal avanza con el
        // reloj para no congelar la línea, y se empuja el video a esa posición
        // para que reenganche en cuanto tenga datos
        nuevo = phRef.current + dt * act.velocidad
        try {
          v.currentTime = instanteSeguro(v, act.recorteInicio + (nuevo - act.inicio) * act.velocidad)
        } catch {
          // sin metadatos todavía
        }
      } else {
        nuevo = act.inicio + (v.currentTime - act.recorteInicio) / act.velocidad
      }
      phRef.current = Math.min(nuevo, total)
      irA(phRef.current)
      raf = requestAnimationFrame(paso)
    }

    raf = requestAnimationFrame(paso)
    return () => {
      cancelado = true
      cancelAnimationFrame(raf)
      videosRef.current.forEach((v) => v.pause())
      fondosRef.current.forEach((f) => f.pause())
    }
  }, [reproduciendo, clipsOrdenados, total, irA, pausar])
}
