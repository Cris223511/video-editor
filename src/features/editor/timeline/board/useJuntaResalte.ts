// sombra de la junta entre dos clips pegados mientras se arrastra una transición encima. el estado y
// el apagado global del gesto van juntos aquí porque uno no tiene sentido sin el otro
import { useEffect, useState } from 'react'

export function useJuntaResalte() {
  // junta (corte entre dos clips pegados) sobre la que se está arrastrando una transición.
  // se pinta una sombra centrada ahí, que monta sobre los dos clips, para que se vea que la
  // transición irá al medio y no al borde de uno solo
  const [resalteJunta, setResalteJunta] = useState<{ pista: number; corte: number } | null>(null)
  // al terminar cualquier arrastre (se suelte donde se suelte) se apaga la sombra de la
  // junta, por si el gesto acabó fuera de un clip y no llegó a limpiarla su onDragLeave
  useEffect(() => {
    const limpiar = () => setResalteJunta(null)
    window.addEventListener('dragend', limpiar)
    window.addEventListener('drop', limpiar)
    return () => {
      window.removeEventListener('dragend', limpiar)
      window.removeEventListener('drop', limpiar)
    }
  }, [])
  return { resalteJunta, setResalteJunta }
}
