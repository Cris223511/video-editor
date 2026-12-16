// aquí está todo lo que toca los elementos de video cuando la reproducción pasa de un clip a otro. se
// recoloca el activo, se siguen los fondos borrosos y se deja listo el primer fotograma del que viene
// después. vive aparte porque el corte entre clips es la parte más delicada de la temporización (seeks
// asíncronos y estancamientos), y así se revisa sin tener que leer el resto del bucle

import { RefObject } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { Clip } from '../../../types/timeline'
import { posterior } from '../../../lib/transitions/paint'

// reproducir un <video> que está justo en su último instante lo manda al principio, y de ahí salía el
// cabezal saltando a 0:00 cuando un clip terminaba debajo de una transición. por eso todo seek que
// va seguido de un play pasa por aquí: se queda unas centésimas antes del final, que es lo bastante
// cerca para que el último fotograma se vea igual, y el video termina por sí solo
export function instanteSeguro(v: HTMLVideoElement, t: number): number {
  const d = v.duration
  const tope = Number.isFinite(d) && d > 0 ? Math.max(0, d - 0.05) : Infinity
  return Math.max(0, Math.min(t, tope))
}

// recoloca el video del clip activo en el instante que toca. devuelve si lo tuvo que recolocar,
// porque el bucle decide con eso si el cabezal espera o avanza con el reloj
export function sincronizarVideoActivo(v: HTMLVideoElement, act: Clip, ph: number, salto: boolean): boolean {
  // grabando un recorrido el video corre más despacio, que es la única forma
  // de seguir con el cursor algo que se mueve rápido sin ir a tirones. el
  // cabezal se sigue calculando desde el tiempo real del video, así que la
  // línea de tiempo no se descuadra
  const st = useEditorStore.getState()
  v.playbackRate = act.velocidad * (st.grabandoMovimiento ? st.velocidadGrabacion : 1)
  // se recoloca el video si estaba en pausa o si el cabezal acaba de saltar a
  // mano; así el arrastre de la línea azul mueve de verdad la imagen. también pasa
  // al cambiar de un clip al siguiente, cuando el nuevo video entra pausado
  const recolocado = v.paused || salto
  if (recolocado) {
    try {
      v.currentTime = instanteSeguro(v, act.recorteInicio + (ph - act.inicio) * act.velocidad)
    } catch {
      // sin metadatos todavía
    }
    if (v.paused) v.play().catch(() => {})
  }
  return recolocado
}

// el fondo borroso del clip activo persigue al video real, y el del compañero de un cruce sigue corriendo
export function seguirFondoBorroso(
  fondosRef: RefObject<Map<string, HTMLVideoElement>>,
  act: Clip,
  v: HTMLVideoElement,
  companero: Clip | null,
  companeroId: string | undefined,
) {
  // el fondo borroso del clip activo persigue al video real: mismo asset, misma
  // velocidad y mismo tiempo, para que se vea el material en movimiento y no un
  // cuadro congelado. si se desfasa un poco se reengancha sin cortar la imagen. los
  // fondos de los otros clips se pausan para que no corran por detrás, salvo el del
  // compañero de un cruce, que sigue para que sus bandas tampoco se congelen
  fondosRef.current.forEach((otro, id) => {
    if (id !== act.id && id !== companeroId && !otro.paused) otro.pause()
  })
  if (companero) {
    const cf = fondosRef.current.get(companero.id)
    if (cf) {
      cf.playbackRate = companero.velocidad
      if (cf.paused) cf.play().catch(() => {})
    }
  }
  const f = fondosRef.current.get(act.id)
  if (f) {
    f.playbackRate = v.playbackRate
    if (Math.abs(f.currentTime - v.currentTime) > 0.15) {
      try {
        f.currentTime = v.currentTime
      } catch {
        // sin metadatos todavía
      }
    }
    if (f.paused) f.play().catch(() => {})
  }
}

// deja colocado el primer fotograma del clip siguiente (y su fondo) antes de llegar al corte
export function precargarSiguiente(
  act: Clip,
  companeroId: string | undefined,
  clipsOrdenados: Clip[],
  videosRef: RefObject<Map<string, HTMLVideoElement>>,
  fondosRef: RefObject<Map<string, HTMLVideoElement>>,
) {
  // mientras se reproduce este clip se deja ya colocado el primer fotograma del que
  // viene después, para que al cambiar de clip muestre su imagen buena de una vez.
  // sin esto asomaba un instante su fotograma inicial (el segundo cero del video)
  // antes de saltar a donde toca, y el corte se veía con un frame malo
  // ...salvo que ese "siguiente" sea el COMPAÑERO de un cruce en curso: entonces ya lo está
  // reproduciendo el bloque del compañero (su cabeza, avanzando), y volver a clavarlo en su
  // primer fotograma cada frame lo dejaba pegado en cero y descuadraba el cabezal
  const sig = posterior(act, clipsOrdenados)
  if (sig && sig.id !== companeroId) {
    const vsig = videosRef.current.get(sig.id)
    if (vsig && Math.abs(vsig.currentTime - sig.recorteInicio) > 0.05) {
      try {
        vsig.currentTime = sig.recorteInicio
      } catch {
        // sin metadatos todavía
      }
    }
    // el relleno borroso del clip que viene se deja colocado igual que su video: si
    // no, al cruzar el corte sus bandas aparecen un instante en negro porque el video
    // del fondo aún no tiene fotograma decodificado en esa posición
    const fsig = fondosRef.current.get(sig.id)
    if (fsig && Math.abs(fsig.currentTime - sig.recorteInicio) > 0.05) {
      try {
        fsig.currentTime = sig.recorteInicio
      } catch {
        // sin metadatos todavía
      }
    }
  }
}
