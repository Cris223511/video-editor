// scrubber de previsualización y cabezal con su manija y su etiqueta de tiempo. se separa porque son
// las dos únicas capas de la zona de filas que siguen al cursor o a la reproducción, y el gesto de
// arrastre lo maneja usePlayheadDrag, no este dibujo
import { PointerEvent as ReactPointerEvent } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'
import { formatearDuracion } from '../../../../lib/format/duracion'

interface Props {
  hoverSeg: number | null
  cabezalActivo: boolean
  arrastrarCabezal: (e: ReactPointerEvent) => void
}

export default function PlayheadOverlay({ hoverSeg, cabezalActivo, arrastrarCabezal }: Props) {
  const playhead = useEditorStore((s) => s.playhead)
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)

  return (
    <>
      {/* scrubber: línea fina de previsualización que sigue al cursor, más
          delgada y tenue que el cabezal, con la etiqueta del segundo sobre la
          regla. no intercepta el ratón para no estorbar a clips ni cabezal */}
      {hoverSeg !== null && (
        <div
          className="pointer-events-none absolute bottom-0 top-0 z-10"
          style={{ left: hoverSeg * pxPorSegundo }}
        >
          <span className="absolute bottom-0 top-0 w-px" style={{ background: 'rgb(24 97 255 / 0.5)' }} />
          <span
            className="absolute top-0 -translate-x-1/2 rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white shadow-sm"
            style={{ background: 'rgb(24 97 255 / 0.9)' }}
          >
            {formatearDuracion(hoverSeg)}
          </span>
        </div>
      )}

      <div
        className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 -translate-x-px bg-brand"
        style={{ left: playhead * pxPorSegundo }}
      >
        {/* etiqueta del tiempo del cabezal, visible mientras se arrastra para
            seguir el segundo exacto al que se mueve */}
        {cabezalActivo && (
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white shadow">
            {formatearDuracion(playhead)}
          </span>
        )}
        {/* manija superior: se puede agarrar y arrastrar a lo largo de la
            pista para mover el cabezal. es lo único con eventos activos de
            esta capa, el resto de la línea azul no intercepta el ratón */}
        <div
          onPointerDown={arrastrarCabezal}
          title="Arrastra para mover el cabezal"
          className="pointer-events-auto absolute -top-0.5 left-1/2 flex h-4 w-4 -translate-x-1/2 cursor-grab items-start justify-center active:cursor-grabbing"
        >
          <span className="h-3 w-3 rounded-sm bg-brand shadow-sm" />
          {/* puntita inferior que ancla la manija a la línea */}
          <span className="absolute top-2.5 h-1.5 w-1.5 rotate-45 bg-brand" />
        </div>
      </div>
    </>
  )
}
