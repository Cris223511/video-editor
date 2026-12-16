// barra superior de la línea de tiempo: ocultar medios, opciones del elemento seleccionado, dividir
// en el cabezal y los tres botones de zoom. se separa porque es pura botonera y no comparte estado
// con las filas, solo recibe lo que necesita mostrar
import { UnfoldHorizontal } from 'lucide-react'
import Icon from '../../../../components/ui/Icon'
import Tooltip from '../../../../components/ui/Tooltip'
import BarraGlobales from '../../BarraGlobales'
import { useEditorStore } from '../../../../store/useEditorStore'
import { formatearDuracion } from '../../../../lib/format/duracion'

interface Props {
  onOcultarMedios?: () => void
  mediosVisibles: boolean
  total: number
  puedeDividir: boolean
  congelarLayoutUnInstante: () => void
}

export default function TimelineToolbar({
  onOcultarMedios,
  mediosVisibles,
  total,
  puedeDividir,
  congelarLayoutUnInstante,
}: Props) {
  const aplicarZoom = useEditorStore((s) => s.aplicarZoom)
  const ajustarZoomAlAncho = useEditorStore((s) => s.ajustarZoomAlAncho)
  const dividirEnCabezal = useEditorStore((s) => s.dividirEnCabezal)

  return (
    <div
      className="flex items-center gap-1 px-3 py-2"
      style={{ borderBottom: '1px solid rgb(var(--border) / 0.1)' }}
    >
      {onOcultarMedios && (
        <Tooltip texto={mediosVisibles ? 'Ocultar medios' : 'Mostrar medios'} lado="abajo">
          <button
            onClick={onOcultarMedios}
            aria-label={mediosVisibles ? 'Ocultar medios' : 'Mostrar medios'}
            className="interactivo grid h-8 w-8 place-items-center rounded-lg text-(--muted)"
          >
            <Icon name="pelicula" size={16} />
          </button>
        </Tooltip>
      )}
      <span className="text-xs font-medium text-(--muted)">
        Línea de tiempo · {formatearDuracion(total)}
      </span>
      <div className="ml-auto flex items-center gap-1">
        {/* opciones de lo que esté seleccionado. van pegadas a las tijeras porque
            es donde se está mirando mientras se monta, y aparecen solas al elegir
            algo. cada clip conserva sus propios valores */}
        <BarraGlobales />
        <Tooltip texto="Dividir en el cabezal" atajo="S" lado="abajo">
          <button
            onClick={dividirEnCabezal}
            disabled={!puedeDividir}
            className="interactivo grid h-8 w-8 place-items-center rounded-lg text-(--muted) disabled:pointer-events-none disabled:opacity-40"
          >
            <Icon name="tijeras" size={17} />
          </button>
        </Tooltip>
        <span className="mx-1 h-5 w-px" style={{ background: 'rgb(var(--border) / 0.14)' }} />
        <Tooltip texto="Ajustar al ancho" lado="abajo">
          <button
            onClick={() => {
              congelarLayoutUnInstante()
              ajustarZoomAlAncho()
            }}
            className="interactivo grid h-8 w-8 place-items-center rounded-lg text-(--muted)"
          >
            <UnfoldHorizontal size={18} />
          </button>
        </Tooltip>
        <Tooltip texto="Alejar" lado="abajo">
          <button
            onClick={() => {
              congelarLayoutUnInstante()
              aplicarZoom(1 / 1.3)
            }}
            className="interactivo grid h-8 w-8 place-items-center rounded-lg text-(--muted)"
          >
            <Icon name="zoomMenos" size={18} />
          </button>
        </Tooltip>
        <Tooltip texto="Acercar" lado="abajo">
          <button
            onClick={() => {
              congelarLayoutUnInstante()
              aplicarZoom(1.3)
            }}
            className="interactivo grid h-8 w-8 place-items-center rounded-lg text-(--muted)"
          >
            <Icon name="zoomMas" size={18} />
          </button>
        </Tooltip>
      </div>
    </div>
  )
}
