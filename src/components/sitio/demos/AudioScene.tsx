// escena de características que enseña a ajustar el volumen sobre la onda. va
// aparte porque dibuja la onda barra a barra y lleva su propio cabezal que se
// apaga antes del final del ciclo.

import { ACCION } from './sceneTiming'
import { PANEL, PISTA } from './sceneStyles'
import { opacidadCursor, vaiven } from './sceneMath'
import { Cursor } from './SceneCursor'
import { Barra, Marco, Pie } from './SceneParts'

// el cursor baja y sube el volumen mientras el cabezal recorre la onda. el mando
// va de ida y vuelta, y el barrido del cabezal lo tapa el fundido de cierre
export function EscenaAudio({ t }: { t: number }) {
  const avance = t / ACCION
  const BARRAS = 40
  const volumen = 0.5 + 0.36 * vaiven(t)
  const mando = 16 + 74 * volumen

  return (
    <Marco>
      <Barra titulo="Audio de la pista 1" acciones={['Normalizar', 'Silenciar']} />

      <div className="absolute inset-x-[3%] top-[21%] flex h-[36%] items-center gap-[2px] rounded-lg px-[2%]" style={{ background: PISTA }}>
        {Array.from({ length: BARRAS }, (_, k) => {
          const f = k / (BARRAS - 1)
          const alto =
            18 +
            Math.abs(Math.sin(k * 0.7)) * 40 +
            Math.abs(Math.sin(k * 0.23 + (2 * Math.PI * t) / ACCION)) * 30
          // la curva de ganancia baja al final del clip, y el mando la escala entera
          const ganancia = (f < 0.7 ? 1 : 1 - (f - 0.7) / 0.45) * volumen
          return (
            <span
              key={k}
              className="flex-1 rounded-sm"
              style={{
                height: `${alto * ganancia}%`,
                background: f <= avance ? 'rgb(var(--accent-boton))' : 'rgb(var(--border) / 0.3)',
              }}
            />
          )
        })}
      </div>

      {/* el cabezal se apaga antes de llegar al final y vuelve a encenderse ya
          situado al principio. barría de lado a lado sin apagarse, así que al
          empezar la vuelta reaparecía de golpe en el extremo contrario. medido
          entre fotogramas, ese salto era el mayor cambio de imagen de todo el
          ciclo. un cabezal que se apaga al terminar la pasada es además lo que
          hace cualquier reproductor */}
      <span
        className="absolute top-[19%] h-[40%] w-[2px] rounded-full bg-brand"
        style={{ left: `${3 + avance * 94}%`, opacity: opacidadCursor(t) }}
      >
        <span className="absolute left-[-5px] -top-1 h-2.5 w-3 rounded-sm bg-brand" />
      </span>

      {/* mando de volumen, que es lo que el cursor está moviendo */}
      <div className="absolute inset-x-[3%] top-[62%] flex h-[14%] items-center gap-3 rounded-lg px-[4%]" style={{ background: PANEL }}>
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
          Volumen
        </span>
        {/* la bolita vive dentro de la propia barra. colocándola sobre el
            contenedor entero se salía por la derecha, porque el rótulo y el
            porcentaje ocupan un trozo que el porcentaje del mando no descontaba */}
        <span className="relative h-1.5 flex-1 rounded-full" style={{ background: 'rgb(var(--border) / 0.16)' }}>
          <span className="absolute inset-y-0 left-0 rounded-full bg-brand" style={{ width: `${volumen * 100}%` }} />
          <span
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow"
            style={{ left: `${volumen * 100}%` }}
          />
        </span>
        <span className="w-9 shrink-0 text-right font-mono text-[11px] font-bold" style={{ color: 'var(--text)' }}>
          {Math.round(volumen * 100)}%
        </span>
      </div>
      {/* franjas con ganancia propia, la otra forma de tocar el sonido */}
      <div className="absolute inset-x-[3%] top-[79%] flex h-[10%] gap-[2%]">
        {[0.55, 0.9, 0.4].map((g, i) => (
          <span key={i} className="relative flex-1 overflow-hidden rounded-md" style={{ background: PISTA }}>
            <span className="absolute inset-x-0 bottom-0 bg-brand" style={{ height: `${g * volumen * 130}%`, opacity: 0.6 }} />
          </span>
        ))}
      </div>

      <Cursor t={t} x={mando} y={69} pulsando />
      <Pie>subes el volumen general o el de una franja suelta</Pie>
    </Marco>
  )
}
