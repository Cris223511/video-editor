// mide el ancho útil de la zona de filas con un observador, para que la regla y las filas cubran todo
// lo visible aunque cambie el panel o se pliegue la biblioteca de medios. el valor local lo guarda
// quien llama y el mismo ancho se comparte con el store
import { Dispatch, RefObject, SetStateAction, useEffect } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'
import { HUECO_COLUMNAS } from './constants'

export function useMeasureWidth(
  scrollRef: RefObject<HTMLDivElement | null>,
  anchoCabeceras: number,
  setAnchoVisible: Dispatch<SetStateAction<number>>,
) {
  const setAnchoTimeline = useEditorStore((s) => s.setAnchoTimeline)

  // el ancho útil de la pista se sigue con un observador: al cambiar el tamaño
  // del panel o plegar los medios, la regla se reajusta para no quedarse a medias
  useEffect(() => {
    const cont = scrollRef.current
    if (!cont) return
    const medir = () => {
      // a las filas les queda el ancho del contenedor menos la columna de
      // cabeceras y el hueco que las separa; ese es el espacio que deben cubrir
      const util = Math.max(0, cont.clientWidth - anchoCabeceras - HUECO_COLUMNAS)
      setAnchoVisible(util)
      // el mismo ancho se comparte con el store, que lo usa para encuadrar el
      // zoom al soltar un video
      setAnchoTimeline(util)
    }
    const ro = new ResizeObserver(medir)
    ro.observe(cont)
    medir()
    return () => ro.disconnect()
  }, [setAnchoTimeline, anchoCabeceras])
}
