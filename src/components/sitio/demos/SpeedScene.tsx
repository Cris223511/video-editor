// escena de características que enseña a cambiar la velocidad de un clip. es la
// más corta y se separó para que cada escena pueda leerse sin saltar por el
// resto.

import { AZUL, PANEL, PISTA } from './sceneStyles'
import { vaiven } from './sceneMath'
import { Cursor } from './SceneCursor'
import { Barra, Fotogramas, Marco, Pie } from './SceneParts'

// el cursor tira del mando de velocidad y el clip se encoge o se estira con él.
// el recorrido es de ida y vuelta, así que acaba en el mismo 0,5x del principio
export function EscenaVelocidad({ t }: { t: number }) {
  const f = vaiven(t)
  const ritmo = 0.5 + 1.5 * f
  const ancho = 42 / ritmo
  const mando = 12 + 76 * f
  const segundos = 12 / ritmo

  return (
    <Marco>
      <Barra titulo="Velocidad del clip" acciones={['0,5x', '1x', '2x']} activa={ritmo < 0.9 ? 0 : ritmo < 1.6 ? 1 : 2} />

      <div className="absolute inset-x-[3%] top-[21%] h-[16%] rounded-md" style={{ background: PISTA }} />
      <span
        className="absolute overflow-hidden rounded-md"
        style={{ left: '4%', width: `${ancho}%`, top: '21%', height: '16%', background: AZUL }}
      >
        <Fotogramas n={Math.max(3, Math.round(ancho / 8))} />
      </span>

      {/* la duración resultante, que es lo que de verdad cambia al mover el mando */}
      <div className="absolute inset-x-[3%] top-[41%] flex h-[22%] items-center justify-between rounded-lg px-[4%]" style={{ background: PANEL }}>
        <span>
          <span className="block text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Duración
          </span>
          <span className="font-mono text-sm font-bold" style={{ color: 'var(--text)' }}>
            00:{String(Math.floor(segundos)).padStart(2, '0')}:
            {String(Math.floor((segundos % 1) * 100)).padStart(2, '0')}
          </span>
        </span>
        <span className="font-display text-2xl font-extrabold text-brand">
          {ritmo.toFixed(2).replace(/0$/, '')}x
        </span>
      </div>

      {/* el mando, que el cursor lleva de un extremo a otro */}
      <div className="absolute inset-x-[12%] top-[70%] h-1.5 overflow-hidden rounded-full" style={{ background: 'rgb(var(--border) / 0.16)' }}>
        <span className="absolute inset-y-0 left-0 rounded-full bg-brand" style={{ width: `${f * 100}%` }} />
      </div>
      <span
        className="absolute top-[70%] h-3.5 w-3.5 -translate-x-1/2 translate-y-[-25%] rounded-full border-2 border-white bg-brand shadow"
        style={{ left: `${mando}%` }}
      />
      <div className="absolute inset-x-[12%] top-[76%] flex justify-between text-[9px] font-medium" style={{ color: 'var(--muted)' }}>
        {['0,5x', '1x', '1,5x', '2x'].map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>

      <Cursor t={t} x={mando} y={71} pulsando etiqueta={`${ritmo.toFixed(1).replace('.', ',')}x`} />
      <Pie>la duración se recalcula mientras arrastras</Pie>
    </Marco>
  )
}
