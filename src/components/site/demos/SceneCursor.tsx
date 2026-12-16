// el puntero animado que protagoniza todas las escenas de características. va
// en su propio archivo porque lo comparten las seis escenas y lleva una
// geometría delicada (la punta de la flecha) que conviene tener documentada.

import { MousePointer2 } from 'lucide-react'
import { opacidadCursor } from './sceneMath'

// la punta de la flecha no cae en la esquina del icono. en el trazado de
// MousePointer2 arranca sobre el 3 de un lienzo de 24, que a tamaño 17 son unos
// dos píxeles y medio. de ahí cuelgan el halo y el pivote del clic
const PUNTA = 2.5

// el puntero que hace el trabajo en todas las escenas. al pulsar se encoge y
// suelta un halo, que es lo que se lee como clic
export function Cursor({
  t,
  x,
  y,
  pulsando = false,
  etiqueta,
}: {
  t: number
  x: number
  y: number
  pulsando?: boolean
  etiqueta?: string
}) {
  return (
    <span
      className="pointer-events-none absolute z-30"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        opacity: opacidadCursor(t),
        transform: `scale(${pulsando ? 0.86 : 1})`,
        // el encogido del clic pivota sobre la punta. con el origen en el centro
        // de la caja, y esa caja creciendo cuando hay etiqueta, el puntero se
        // desplazaba al pulsar y parecía que apuntaba a otro sitio
        transformOrigin: `${PUNTA}px ${PUNTA}px`,
      }}
    >
      {pulsando && (
        <span
          className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: PUNTA, top: PUNTA, background: 'rgb(var(--accent) / 0.22)' }}
        />
      )}
      <MousePointer2
        size={17}
        className="relative drop-shadow"
        style={{ color: 'rgb(var(--accent))' }}
        fill="currentColor"
        strokeWidth={1}
      />
      {etiqueta && (
        <span
          className="absolute left-3 top-4 whitespace-nowrap rounded px-1.5 py-0.5 text-[9px] font-semibold text-white"
          style={{ background: 'rgb(var(--accent-boton))' }}
        >
          {etiqueta}
        </span>
      )}
    </span>
  )
}
