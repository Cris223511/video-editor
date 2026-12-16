// controles flotantes del visor cuando hay acercamiento. incluye la capa que se queda con el arrastre
// para pasear el encuadre, el par de botones editar y mover, la lupa que vuelve al encaje y el recuadro
// azul de selección. salen del componente raíz para que este no cargue con todo el marcado del zoom

import { MouseEvent as ReactMouseEvent } from 'react'
import Icon from '../../../components/ui/Icon'

interface Props {
  marquee: { x: number; y: number; w: number; h: number } | null
  hayContenido: boolean
  zoomVisor: { z: number; x: number; y: number }
  modoVisor: 'editar' | 'mover'
  setModoVisor: (m: 'editar' | 'mover') => void
  setZoomVisor: (z: { z: number; x: number; y: number }) => void
  iniciarMarquee: (e: ReactMouseEvent) => void
}

export default function ViewerControls({
  marquee,
  hayContenido,
  zoomVisor,
  modoVisor,
  setModoVisor,
  setZoomVisor,
  iniciarMarquee,
}: Props) {
  return (
    <>
    {/* recuadro azul de selección múltiple */}
    {marquee && marquee.w > 2 && marquee.h > 2 && (
      <div
        className="pointer-events-none absolute z-50 rounded-[2px] border border-brand"
        style={{
          left: marquee.x,
          top: marquee.y,
          width: marquee.w,
          height: marquee.h,
          background: 'rgb(24 97 255 / 0.14)',
        }}
      />
    )}

    {/* con el visor acercado, esta capa se pone por encima de todo y se queda con el arrastre para
        PANEAR el encuadre (mover el zoom a donde se quiera), desactivando cualquier otra acción de
        arrastre (mover un texto, un recuadro de selección...). la rueda y el pellizco siguen
        funcionando porque burbujean al contenedor; la lupa va por encima de esta capa */}
    {hayContenido && zoomVisor.z > 1.01 && modoVisor === 'mover' && (
      <div
        className="absolute inset-0 z-40"
        style={{ cursor: 'grab' }}
        onMouseDown={iniciarMarquee}
        // doble clic sobre el visor acercado vuelve al tamaño que encaja, la misma salida que la lupa.
        // esta capa solo existe con zoom en modo mover, así que en modo editar los overlays reciben
        // los clics y se puede seleccionar y mover como sin zoom
        onDoubleClick={() => setZoomVisor({ z: 1, x: 0, y: 0 })}
      />
    )}

    {/* con el visor acercado, un par de botones arriba a la izquierda alternan entre mover el
        encuadre y editar los elementos. la tecla V hace lo mismo. en modo editar la capa de paneo
        de arriba no se monta, así que los overlays vuelven a recibir los clics */}
    {hayContenido && zoomVisor.z > 1.01 && (
      <div className="absolute left-3 top-3 z-50 flex overflow-hidden rounded-full bg-black/55 p-0.5 backdrop-blur">
        <button
          type="button"
          onClick={() => setModoVisor('editar')}
          title="Editar los elementos (tecla V)"
          className={[
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
            modoVisor === 'editar' ? 'bg-brand text-white' : 'text-white/80 hover:text-white',
          ].join(' ')}
        >
          <Icon name="transformar" size={12} /> Editar
        </button>
        <button
          type="button"
          onClick={() => setModoVisor('mover')}
          title="Mover el encuadre (tecla V)"
          className={[
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
            modoVisor === 'mover' ? 'bg-brand text-white' : 'text-white/80 hover:text-white',
          ].join(' ')}
        >
          <Icon name="transformar" size={12} /> Mover
        </button>
      </div>
    )}

    {/* lupa del visor: cuando hay acercamiento, muestra el nivel y, al pulsarla, vuelve al encaje
        (100%). así se sabe que se está con zoom y hay una salida a un clic. el acercar es con la
        rueda o el pellizco de dos dedos */}
    {hayContenido && zoomVisor.z > 1.01 && (
      <button
        type="button"
        onClick={() => setZoomVisor({ z: 1, x: 0, y: 0 })}
        title="Volver al tamaño que encaja"
        className="absolute right-3 top-3 z-50 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur transition-colors hover:bg-black/75"
      >
        <Icon name="zoomMas" size={13} /> {Math.round(zoomVisor.z * 100)}%
      </button>
    )}
    </>
  )
}
