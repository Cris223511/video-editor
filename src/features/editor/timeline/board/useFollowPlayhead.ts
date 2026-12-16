// hace que la línea de tiempo acompañe al cabezal mientras se reproduce. es un efecto aparte porque
// solo depende del cabezal y del zoom, y nada más del componente necesita saber cómo se reencuadra
import { RefObject, useEffect } from 'react'

export function useFollowPlayhead(
  scrollRef: RefObject<HTMLDivElement | null>,
  playhead: number,
  reproduciendo: boolean,
  pxPorSegundo: number,
) {
  // durante la reproducción la línea de tiempo sigue al cabezal: cuando este se sale
  // de la vista (avanzando por la derecha, o al reiniciarse al inicio tras llegar al
  // final) se reencuadra el desplazamiento para que quede visible, sin arrastrarse en
  // continuo. así, al acabar y volver a dar play, el scroll también vuelve al arranque
  useEffect(() => {
    if (!reproduciendo) return
    const cont = scrollRef.current
    if (!cont) return
    const x = playhead * pxPorSegundo
    const margen = 48
    if (x < cont.scrollLeft + margen || x > cont.scrollLeft + cont.clientWidth - margen) {
      // salto de página: en cuanto el cabezal toca el borde de lo visible, el
      // desplazamiento salta de golpe al siguiente bloque y deja el cabezal pegado al
      // borde izquierdo, con toda la ventana por delante para seguir avanzando. así se
      // pasa al bloque nuevo de una vez, sin quedarse a media vista ni con suavizado
      cont.style.scrollBehavior = 'auto'
      cont.scrollLeft = Math.max(0, x - margen)
    }
  }, [playhead, reproduciendo, pxPorSegundo])
}
