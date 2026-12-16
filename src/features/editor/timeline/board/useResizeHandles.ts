// arrastres que cambian medidas de la línea de tiempo: el ancho de la columna de cabeceras y el alto
// de las filas de un carril. son dos gestos casi idénticos de seguir el cursor en un solo eje, y
// ninguno depende del resto del componente
import { useEditorStore } from '../../../../store/useEditorStore'

export function useResizeHandles() {
  const anchoCabeceras = useEditorStore((s) => s.anchoCabeceras)
  const setAnchoCabeceras = useEditorStore((s) => s.setAnchoCabeceras)
  const setCongelarLayout = useEditorStore((s) => s.setCongelarLayout)
  const setAltoCarril = useEditorStore((s) => s.setAltoCarril)

  // arrastre del borde derecho de la columna de cabeceras para ensancharla o
  // estrecharla. así los nombres largos dejan de quedar cortados. el store acota el
  // valor entre su mínimo y su máximo
  const estirarCabeceras = (e: React.PointerEvent) => {
    e.preventDefault()
    const inicioX = e.clientX
    const original = anchoCabeceras
    // mientras dura el arrastre se apagan las animaciones de posición para que los
    // bloques se peguen al ancho nuevo sin ir por detrás del cursor con suavizado
    setCongelarLayout(true)
    const mover = (ev: globalThis.PointerEvent) => setAnchoCabeceras(original + (ev.clientX - inicioX))
    const soltar = () => {
      setCongelarLayout(false)
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
      document.body.style.cursor = ''
    }
    document.body.style.cursor = 'ew-resize'
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  // arranca el arrastre que cambia el alto de las filas de un carril. el mismo
  // gesto que el de las pistas de video: se sigue el cursor en vertical y el store
  // acota el valor a su mínimo y máximo. cada carril lleva su propio alto, así que
  // estirar uno no arrastra a los de al lado
  const estirarCarril = (carril: 'audio' | 'texto', altoActual: number) => (e: React.PointerEvent) => {
    e.preventDefault()
    const inicioY = e.clientY
    const mover = (ev: globalThis.PointerEvent) => setAltoCarril(carril, altoActual + (ev.clientY - inicioY))
    const soltar = () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
      document.body.style.cursor = ''
    }
    document.body.style.cursor = 'ns-resize'
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }
  return { estirarCabeceras, estirarCarril }
}
