// en pausa cada video se coloca en su fotograma exacto y se detiene. aparte del bucle de reproducción
// porque son dos modos que no coinciden nunca, y el de pausa se reduce a colocar y callar

import { RefObject, useEffect } from 'react'
import { clipEnTiempo } from '../../../lib/timeline/clips'
import { Clip } from '../../../types/timeline'
import { cruceCentradoEn } from '../../../lib/transiciones/pintar'

export function usePausedFrameSync({
  reproduciendo,
  phVista,
  clipsOrdenados,
  ocultas,
  videosRef,
  fondosRef,
}: {
  reproduciendo: boolean
  phVista: number
  clipsOrdenados: Clip[]
  ocultas: Set<number>
  videosRef: RefObject<Map<string, HTMLVideoElement>>
  fondosRef: RefObject<Map<string, HTMLVideoElement>>
}) {
  // en pausa cada video se coloca en su fotograma exacto y se detiene. se usa phVista
  // para que, parado al final del montaje, cada clip se sitúe en su último fotograma
  // en vez de quedarse el visor en negro
  useEffect(() => {
    if (reproduciendo) return
    const act = clipEnTiempo(clipsOrdenados, phVista, ocultas)
    // durante un cruce (solape) también se ve por encima el clip que ENTRA, no solo el activo (que
    // es el que SALE). en pausa hay que colocar SU fotograma igual, o se quedaría congelado en su
    // primer cuadro mientras el activo sí se posiciona, y al reproducir/scrub daría un salto
    const cruceP = cruceCentradoEn(clipsOrdenados, phVista, (t) => t !== 'ninguna' && t !== 'corte')
    const companeroP = cruceP ? (act && act.id === cruceP.entra.id ? cruceP.sale : cruceP.entra) : null
    // el fotograma exacto en el que va un clip para este instante del cabezal
    const cuadroDe = (c: Clip) => Math.max(0, c.recorteInicio + (phVista - c.inicio) * c.velocidad)
    clipsOrdenados.forEach((c) => {
      const v = videosRef.current.get(c.id)
      if (!v) return
      if ((act && c.id === act.id) || (companeroP && c.id === companeroP.id)) {
        const objetivo = cuadroDe(c)
        // al terminar la reproducción el video puede quedar en estado "ended"; varios navegadores lo
        // muestran entonces en su PRIMER cuadro en vez del último, y parece que el visor volvió al
        // inicio. cuando está así se le fuerza un fotograma apenas antes de su final, para dejarlo
        // clavado en el último cuadro visible. no toca la lógica de reiniciar con play (esa vive en
        // el store), solo asegura qué imagen queda mientras está pausado al final
        const destino = v.ended ? Math.max(0, Math.min(objetivo, (v.duration || objetivo) - 0.05)) : objetivo
        if (Math.abs(v.currentTime - objetivo) > 0.05 || v.ended) {
          try {
            v.currentTime = destino
          } catch {
            // el video aún no tiene metadatos listos; se ignora
          }
        }
      }
      if (!v.paused) v.pause()
    })
    // el relleno borroso comparte asset y tiempos con su clip, así que se coloca en el mismo
    // fotograma (activo y compañero del cruce) y se queda quieto mientras el visor no corre. los
    // fondos de los demás clips se dejan en pausa, listos para cuando les toque
    fondosRef.current.forEach((f, id) => {
      const suyo = (act && id === act.id && act) || (companeroP && id === companeroP.id && companeroP)
      if (suyo) {
        const objetivo = cuadroDe(suyo)
        if (Math.abs(f.currentTime - objetivo) > 0.05) {
          try {
            f.currentTime = objetivo
          } catch {
            // todavía sin metadatos, no pasa nada
          }
        }
      }
      if (!f.paused) f.pause()
    })
  }, [phVista, reproduciendo, clipsOrdenados, ocultas])
}
