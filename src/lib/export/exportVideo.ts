import { DatosExport, ControlExport, OnProgreso, relojExport } from './types'
import { bitrateVideo } from './bitrate'
import { Escena, dibujarFotograma } from './compositor'
import { clipEnTiempo, duracionProyecto, resolverSolapes } from '../timeline/clips'
import { anterior, posterior, cruceCentradoEn } from '../transitions/paint'
import { montarDefsColor } from './colorDefs'
import { abrirMedioVideo, FuenteVideo, MedioVideo, ModoDecodificador } from './videoSource'
import { EscritorVideo, limpiarTemporales } from './videoWriter'
import { prepararMezcla } from './audioMixer'
import { ReductorRuido } from './audioNoise'
import { hayFiltrosExport, montarFiltrosExport, fuerzaSuavizado, dentroDelTramo } from './exportFilters'
import { Clip } from '../../types/timeline'

// dice si el navegador trae WebCodecs, que es lo que permite decodificar y codificar sin pasar por
// elementos <video> a velocidad real
export function haiWebCodecs(): boolean {
  return typeof VideoDecoder !== 'undefined' && typeof VideoEncoder !== 'undefined'
}

function cargarImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo cargar una de las imágenes del proyecto.'))
    img.src = src
  })
}

// con cuánta antelación se abre el decodificador del clip vecino de una transición, para que ya esté
// colocado en su cuadro cuando el cruce empieza
const ANTELACION_VECINO = 0.5

const hayTransicion = (tipo: string) => tipo !== 'ninguna' && tipo !== 'corte'

// los clips cuyos cuadros hacen falta para componer el instante `t`. es el que se ve y, solo mientras
// dura una transición, el vecino contra el que se mezcla. abrir un decodificador por cada vecino en todo
// momento gastaba decodificadores de sobra, y varios equipos solo dejan abrir uno o dos a la vez
function clipsNecesarios(clips: Clip[], t: number, ocultas: Set<number>): Clip[] {
  const lista = new Map<string, Clip>()
  const activo = clipEnTiempo(clips, t, ocultas)
  if (activo) {
    lista.set(activo.id, activo)
    const ent = activo.transicion
    if (ent && hayTransicion(ent.tipo) && t < activo.inicio + ent.duracion + ANTELACION_VECINO) {
      const a = anterior(activo, clips)
      if (a) lista.set(a.id, a)
    }
    const sal = activo.transicionSalida
    if (sal && hayTransicion(sal.tipo) && t > activo.inicio + activo.duracion - sal.duracion - ANTELACION_VECINO) {
      const p = posterior(activo, clips)
      if (p) lista.set(p.id, p)
    }
  }
  // las disoluciones centradas en el corte mezclan los dos clips desde antes de que el segundo empiece
  for (const dt of [0, ANTELACION_VECINO]) {
    const cruce = cruceCentradoEn(clips, t + dt, hayTransicion)
    if (cruce) {
      lista.set(cruce.entra.id, cruce.entra)
      lista.set(cruce.sale.id, cruce.sale)
    }
  }
  return [...lista.values()]
}

// exporta el proyecto: decodifica cada video con WebCodecs (mucho más veloz que a 1x), compone cada
// cuadro con el mismo motor que el visor, lo codifica y lo escribe directo a disco. el audio se mezcla
// por bloques de diez segundos y va entrando a medida que avanza el video, así la memoria no crece con
// la duración. todo avanza sobre un reloj de cuadros exacto (cuadro n = n / fps), que es también el
// reloj del audio, y de ahí sale que imagen y sonido queden alineados
export function exportarVideo(datos: DatosExport, onProgreso: OnProgreso): ControlExport {
  const { ancho, alto, fps } = datos
  // el lienzo se crea ya para devolverlo enseguida: el diálogo lo enseña como vista del avance
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const señal = { cancelado: false }
  const cancelar = () => {
    señal.cancelado = true
  }

  const promesa = correr()
  return { promesa, cancelar, lienzo: canvas }

  async function correr(): Promise<Blob> {
    if (!haiWebCodecs()) {
      throw new Error('Este navegador no permite exportar. Usa una versión reciente de Chrome, Edge o Firefox.')
    }
    // con los solapes de transición resueltos: cada cruce es un solape donde el que sale y el que entra
    // corren a la vez, igual que en el visor, y el total queda acortado
    const clips = resolverSolapes(datos.clips).sort((a, b) => a.inicio - b.inicio)
    const ocultas = new Set<number>()
    datos.pistasMeta.forEach((m, i) => {
      if (m.oculta) ocultas.add(i)
    })
    const total = duracionProyecto(clips, datos.capas, datos.audios, datos.audioRegiones)
    if (total <= 0) throw new Error('No hay nada que exportar.')
    onProgreso(0, 'Preparando el video…')

    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No se pudo preparar el lienzo.')
    const off = document.createElement('canvas')
    // lienzo aparte para las pasadas de mejoras, para no pisar el que usa el compositor
    const offFx = document.createElement('canvas')
    const fx = hayFiltrosExport(datos.filtros) ? montarFiltrosExport(datos.filtros!) : null
    const defs = montarDefsColor(clips, datos.capas)

    const medios = new Map<string, MedioVideo>()
    const fuentes = new Map<string, FuenteVideo>()
    const modo: ModoDecodificador = { software: false }
    let escritor: EscritorVideo | null = null
    let reductor: ReductorRuido | null = null
    let terminado = false

    try {
      // imágenes de las capas
      const imagenes = new Map<string, HTMLImageElement>()
      await Promise.all(
        datos.capas
          .filter((c) => c.tipo === 'imagen')
          .map(async (c) => {
            if (c.tipo === 'imagen') imagenes.set(c.id, await cargarImagen(c.src))
          }),
      )

      // se abren los archivos de video del proyecto (solo se leen sus cabeceras, no el contenido)
      const assetsUnicos = [...new Set(clips.map((c) => c.assetId))]
      for (let i = 0; i < assetsUnicos.length; i++) {
        if (señal.cancelado) throw new Error('Exportación cancelada.')
        const blob = datos.fileDeAsset(assetsUnicos[i])
        const medio = blob ? await abrirMedioVideo(blob) : null
        if (medio) medios.set(assetsUnicos[i], medio)
        onProgreso(0.005 + 0.02 * ((i + 1) / assetsUnicos.length), `Leyendo los videos… ${i + 1} de ${assetsUnicos.length}`)
      }

      // el audio se prepara antes de armar el escritor, que necesita saber si hay pista de sonido
      const mezclador = await prepararMezcla(datos, total)
      if (mezclador && datos.filtros?.audioRuido) reductor = await ReductorRuido.crear()

      // bitrate objetivo igualado a la fuente (viene calculado desde el diálogo); si no llega, se cae a una
      // densidad por resolución. así el video sale con la misma calidad que el material original
      const bitrate = datos.bitrateObjetivo ?? bitrateVideo(ancho, alto, fps)
      await limpiarTemporales()
      escritor = await EscritorVideo.crear({
        canvas,
        fps,
        bitrate,
        contenedor: datos.formato ?? 'mp4',
        codec: datos.codecVideo ?? 'h264',
        conAudio: !!mezclador,
      })

      const escena = (): Escena => ({
        ancho,
        alto,
        colorFondo: datos.colorFondo,
        fondo: datos.fondo,
        desenfoqueFondo: datos.desenfoqueFondo,
        fondoGiro: datos.fondoGiro,
        clips,
        capas: datos.capas,
        impactos: datos.impactos,
        marco: datos.marco,
        ocultas,
      })
      // el compositor solo le pide a la fuente de video su videoWidth/videoHeight y la dibuja con
      // drawImage; el lienzo del proveedor cumple ambas cosas, así que se pasa como si fuera un <video>
      // (el cast es a propósito, el runtime es correcto)
      const videoDe = (id: string) => (fuentes.get(id)?.lienzo ?? null) as unknown as HTMLVideoElement | null
      const imagenDe = (id: string) => imagenes.get(id)

      // suavizado de movimiento: mezcla temporal. se guarda el cuadro anterior (ya terminado) y se pinta
      // una fracción sobre el actual, lo que deja una estela suave que reduce el salto entre cuadros
      const suav = fuerzaSuavizado(datos.filtros?.suavizar ?? 0)
      const frameAnterior = suav > 0 ? document.createElement('canvas') : null
      const antCtx = frameAnterior?.getContext('2d') ?? null
      let hayAnterior = false

      let bloqueSiguiente = 0
      const totalFrames = Math.max(1, Math.round(total * fps))
      for (let f = 0; f < totalFrames; f++) {
        if (señal.cancelado) throw new Error('Exportación cancelada.')
        // instante del cuadro. el último se recorta un pelo por debajo del total, igual que el visor, para
        // que el rango [inicio, fin) del último clip aún lo incluya
        const t = Math.min(f / fps, total - 0.0001)

        // cada bloque de audio entra en cuanto el video llega a su comienzo, así los dos van parejos
        while (mezclador && bloqueSiguiente < mezclador.bloques && bloqueSiguiente * mezclador.duracionBloque <= t) {
          let bloque = await mezclador.renderizar(bloqueSiguiente)
          if (reductor) bloque = reductor.procesar(bloque)
          await escritor.escribirAudio(bloque)
          bloqueSiguiente++
        }

        // se colocan los clips que este cuadro necesita, cada uno en su instante de fuente acotado a su
        // tramo (fuera de él se muestra su primer o último fotograma). dos a la vez en una transición
        const necesarios = clipsNecesarios(clips, t, ocultas)
        await Promise.all(
          necesarios.map(async (c) => {
            let fu = fuentes.get(c.id)
            if (!fu) {
              const medio = medios.get(c.assetId)
              if (!medio) return
              fu = new FuenteVideo(medio, modo)
              fuentes.set(c.id, fu)
            }
            await fu.irAlSegundo(c.recorteInicio + Math.max(0, Math.min(t - c.inicio, c.duracion)) * c.velocidad)
          }),
        )
        // los clips que ya no hacen falta se sueltan para no acumular decodificadores abiertos
        const idsNec = new Set(necesarios.map((c) => c.id))
        for (const [id, fu] of fuentes) {
          if (!idsNec.has(id)) {
            fu.cerrar()
            fuentes.delete(id)
          }
        }

        defs.refrescar(t)
        dibujarFotograma(ctx, escena(), t, videoDe, imagenDe, off)
        // las mejoras de imagen solo se aplican si el instante cae dentro del tramo elegido (o siempre, si
        // no se acotó ninguno)
        if (dentroDelTramo(datos.filtros?.tramo, t)) {
          // mejoras sobre el cuadro ya compuesto (nitidez, etc.), antes de codificar
          fx?.aplicar(ctx, canvas, offFx)
          // mezcla temporal para suavizar el movimiento: una parte del cuadro anterior sobre el actual
          if (frameAnterior && antCtx) {
            if (hayAnterior) {
              ctx.globalAlpha = suav
              ctx.drawImage(frameAnterior, 0, 0)
              ctx.globalAlpha = 1
            }
            if (frameAnterior.width !== canvas.width) frameAnterior.width = canvas.width
            if (frameAnterior.height !== canvas.height) frameAnterior.height = canvas.height
            antCtx.clearRect(0, 0, frameAnterior.width, frameAnterior.height)
            antCtx.drawImage(canvas, 0, 0)
            hayAnterior = true
          }
        }
        await escritor.agregar(f / fps)
        onProgreso(
          Math.min(0.98, f / totalFrames),
          `Codificando · ${relojExport(t)} / ${relojExport(total)} · cuadro ${f + 1} de ${totalFrames}`,
        )
      }

      onProgreso(0.99, 'Empaquetando el archivo…')
      const blob = await escritor.finalizar()
      terminado = true
      onProgreso(1, 'Listo')
      return blob
    } catch (e) {
      // un fallo o una cancelación no deben dejar el archivo temporal a medias ni los codificadores abiertos
      if (escritor && !terminado) await escritor.cancelar()
      throw e
    } finally {
      defs.quitar()
      fx?.quitar()
      reductor?.cerrar()
      fuentes.forEach((fu) => fu.cerrar())
      medios.forEach((m) => m.input.dispose())
    }
  }
}
