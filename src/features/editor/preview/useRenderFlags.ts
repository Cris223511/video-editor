// banderas que encienden cada lienzo de dibujo por cuadro. se derivan del proyecto con selectores
// baratos, para que el bucle de un lienzo solo corra si de verdad hay algo que pintar en él

import { useEditorStore } from '../../../store/useEditorStore'

export function useRenderFlags() {
  const hayCapas = useEditorStore((s) => s.capas.length > 0)
  const hayCensura = useEditorStore((s) => s.capas.some((c) => c.tipo === 'censura'))
  const hayContorno = useEditorStore((s) =>
    s.impactos.some((i) => i.tipo === 'contorno' || i.tipo === 'lineas3d' || i.tipo === 'rayosObjeto'),
  )
  // hay algún impacto de manchas, para encender su lienzo de inversión por diferencia
  const hayManchas = useEditorStore((s) => s.impactos.some((i) => i.tipo === 'manchas'))
  // hay alguna textura animada en algún clip, para encender su lienzo de dibujo por cuadro
  const hayAnimado = useEditorStore((s) =>
    s.pista.clips.some((c) => (c.efectos ?? []).some((e) => e.tipo === 'animado' && e.intensidad > 0)),
  )
  // el desenfoque radial también se pinta en el lienzo que va sobre el video, así que enciende
  // el mismo bucle por cuadro que las texturas animadas. lo encienden tanto el efecto de clip
  // como el impacto "Zoom veloz", que comparten el mismo dibujo
  const hayZoomBlur = useEditorStore((s) =>
    s.pista.clips.some((c) => (c.efectos ?? []).some((e) => e.tipo === 'zoomblur' && e.intensidad > 0)),
  )
  const hayImpactoZoom = useEditorStore((s) => s.impactos.some((i) => i.tipo === 'zoomblur'))
  return { hayCapas, hayCensura, hayContorno, hayManchas, hayAnimado, hayZoomBlur, hayImpactoZoom }
}
