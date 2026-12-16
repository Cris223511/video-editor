// piezas visuales pequeñas que se repiten en las escenas de características
// (marco, tiradores, tira de fotogramas, barra de título y pie). se sacaron del
// archivo de la demostración para que cada escena solo cuente su propia historia.

import { ReactNode } from 'react'
import { PANEL } from './sceneStyles'

export function Marco({ children }: { children: ReactNode }) {
  return <div className="absolute inset-0 overflow-hidden rounded-xl">{children}</div>
}

// los ocho tiradores de una selección, repartidos por las esquinas y los lados
export function Nodos() {
  const P = [
    [0, 0],
    [50, 0],
    [100, 0],
    [0, 50],
    [100, 50],
    [0, 100],
    [50, 100],
    [100, 100],
  ]
  return (
    <span
      className="absolute inset-[-6px]"
      style={{ outline: '1px solid rgb(var(--accent))', outlineOffset: '-1px' }}
    >
      {P.map(([px, py]) => (
        <span
          key={`${px}-${py}`}
          className="absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-[1px] bg-white"
          style={{
            left: `${px}%`,
            top: `${py}%`,
            border: '1px solid rgb(var(--accent))',
          }}
        />
      ))}
    </span>
  )
}

// tira de fotogramas que llevan dentro los clips, para que un rectángulo de
// color se lea como un trozo de video
export function Fotogramas({ n = 6 }: { n?: number }) {
  return (
    <span className="absolute inset-0 flex">
      {Array.from({ length: n }, (_, k) => (
        <span
          key={k}
          className="h-full flex-1"
          style={{ background: k % 2 ? 'rgb(255 255 255 / 0.13)' : 'transparent' }}
        />
      ))}
    </span>
  )
}

// barra de acciones con la que se encabezan casi todas las escenas. da contexto
// y de paso llena la franja de arriba, que antes quedaba vacía
export function Barra({ titulo, acciones, activa }: { titulo: string; acciones: string[]; activa?: number }) {
  return (
    <div
      className="absolute inset-x-[3%] top-[3%] flex h-[12%] items-center gap-[1.5%] rounded-lg px-[2%]"
      style={{ background: PANEL }}
    >
      <span
        className="mr-auto truncate text-[10px] font-bold uppercase tracking-wider"
        style={{ color: 'var(--muted)' }}
      >
        {titulo}
      </span>
      {acciones.map((a, k) => (
        <span
          key={a}
          className="shrink-0 rounded px-2 py-1 text-[9px] font-semibold transition-colors duration-200"
          style={{
            background: k === activa ? 'rgb(var(--accent-boton))' : 'rgb(var(--surface))',
            color: k === activa ? '#fff' : 'var(--muted)',
            border: '1px solid rgb(var(--border) / 0.14)',
          }}
        >
          {a}
        </span>
      ))}
    </div>
  )
}

export function Pie({ children, claro = false }: { children: ReactNode; claro?: boolean }) {
  return (
    <p
      className="absolute inset-x-0 bottom-[3%] text-center text-[11px] font-medium"
      style={{ color: claro ? 'rgb(255 255 255 / 0.72)' : 'var(--muted)' }}
    >
      {children}
    </p>
  )
}
