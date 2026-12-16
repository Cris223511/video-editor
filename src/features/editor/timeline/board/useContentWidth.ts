// ancho total del contenido de la línea de tiempo, con su regla de no menguar mientras se recorta
// un clip. se aísla porque lee y escribe refs durante el render a propósito (para que la vista no
// salte al acortarse el último clip) y conviene tener esa trampa delimitada en un solo sitio
import { RefObject, useRef } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'

export function useContentWidth(
  scrollRef: RefObject<HTMLDivElement | null>,
  total: number,
  pxPorSegundo: number,
  anchoVisible: number,
) {
  const anchoBase = Math.max(total * pxPorSegundo + 200, anchoVisible || 600)
  // durante un recorte activo el ancho del contenido no debe MENGUAR: al acortar el último clip,
  // `total` baja, el contenido se encoge y el navegador re-clampea el scroll, con lo que la vista
  // saltaba y arrastraba el tirador lejos del cursor. mientras dura el recorte se congela hacia
  // abajo (solo puede crecer); al soltar, se recalcula limpio
  const recortando = useEditorStore((s) => s.previsualizacion) !== null
  const anchoRef = useRef(0)
  if (!recortando) anchoRef.current = anchoBase
  // al soltar el recorte el contenido sí se acorta, y si la vista estaba al final el navegador la
  // corría de golpe. por eso se recuerda hasta dónde llegaba lo visible mientras se recortaba y se
  // mantiene ese ancho hasta que la persona vuelva a desplazar o a cambiar el zoom
  const retenidoRef = useRef({ ancho: 0, px: pxPorSegundo })
  if (retenidoRef.current.px !== pxPorSegundo) retenidoRef.current = { ancho: 0, px: pxPorSegundo }
  if (recortando && scrollRef.current) {
    retenidoRef.current.ancho = scrollRef.current.scrollLeft + scrollRef.current.clientWidth
  }
  const anchoContenido = recortando
    ? Math.max(anchoBase, anchoRef.current)
    : Math.max(anchoBase, retenidoRef.current.ancho)

  // en cuanto la persona se desplaza por su cuenta, el ancho retenido tras un recorte ya no hace falta
  const alDesplazar = () => {
    if (!recortando) retenidoRef.current.ancho = 0
  }

  return { anchoContenido, alDesplazar }
}
