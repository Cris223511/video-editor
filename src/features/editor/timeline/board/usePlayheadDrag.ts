// cabezal de reproducción y scrubber. cubre el arrastre de la manija, el clic o arrastre por la regla
// y la línea de previsualización que sigue al cursor. se separa porque los tres gestos comparten
// la misma conversión de píxeles a segundos y nada de ello toca a los bloques
import { MouseEvent, RefObject, useState } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'

export function usePlayheadDrag(contenidoRef: RefObject<HTMLDivElement | null>, total: number) {
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)
  const irA = useEditorStore((s) => s.irA)
  const pausar = useEditorStore((s) => s.pausar)

  // segundo bajo el cursor mientras se pasea por la línea de tiempo, para dibujar
  // el scrubber (una línea fina de previsualización) y su etiqueta de tiempo. es
  // null cuando el cursor está fuera de la zona
  const [hoverSeg, setHoverSeg] = useState<number | null>(null)
  // se enciende mientras se arrastra el cabezal para mostrar su etiqueta de
  // tiempo junto a la manija
  const [cabezalActivo, setCabezalActivo] = useState(false)

  function moverCabezal(clientX: number) {
    const zona = contenidoRef.current
    if (!zona) return
    const rect = zona.getBoundingClientRect()
    const t = Math.max(0, (clientX - rect.left) / pxPorSegundo)
    // el cabezal no se deja arrastrar más allá del final del montaje: pasado el
    // último clip no hay nada que mostrar, así que se topa justo en el total. con la
    // pista vacía (total cero) se deja libre, que ahí sí hace falta para posicionar
    irA(total > 0 ? Math.min(t, total) : t)
  }

  // el cabezal se puede arrastrar agarrando su manija superior, además de
  // pulsando en la regla. el gesto reutiliza moverCabezal, así que el cabezal
  // sigue al cursor mientras se mantiene pulsado
  function arrastrarCabezal(e: React.PointerEvent) {
    e.stopPropagation()
    e.preventDefault()
    // mover el cabezal a mano pausa la reproducción: uno agarra la línea para
    // buscar un fotograma, no para seguir viendo. al soltar se queda quieto ahí
    pausar()
    setCabezalActivo(true)
    moverCabezal(e.clientX)
    const mover = (ev: globalThis.PointerEvent) => moverCabezal(ev.clientX)
    const soltar = () => {
      setCabezalActivo(false)
      document.body.style.cursor = ''
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
    document.body.style.cursor = 'grabbing'
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  function alPresionarRegla(e: React.PointerEvent) {
    // la regla mueve el cabezal, no cambia la selección: por eso corta la
    // propagación antes de que el clic llegue al deseleccionado del fondo
    e.stopPropagation()
    // pulsar o arrastrar por la regla también pausa, para buscar sin que el video
    // siga corriendo por debajo
    pausar()
    setCabezalActivo(true)
    moverCabezal(e.clientX)
    const mover = (ev: globalThis.PointerEvent) => moverCabezal(ev.clientX)
    const soltar = () => {
      setCabezalActivo(false)
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  // sigue el cursor por la zona de la línea de tiempo y guarda el segundo bajo
  // él para pintar el scrubber. el cálculo replica el de mover el cabezal, pero
  // sin tocar el estado del reproductor: es solo una previsualización
  function seguirScrubber(e: MouseEvent) {
    const zona = contenidoRef.current
    if (!zona) return
    const rect = zona.getBoundingClientRect()
    setHoverSeg(Math.max(0, (e.clientX - rect.left) / pxPorSegundo))
  }

  // al salir de la zona se apaga el scrubber
  function salirScrubber() {
    setHoverSeg(null)
  }

  return { cabezalActivo, hoverSeg, arrastrarCabezal, alPresionarRegla, seguirScrubber, salirScrubber }
}
