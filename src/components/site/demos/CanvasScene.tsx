// escena de características que enseña a cambiar la proporción del lienzo. va
// aparte porque calcula el encuadre a partir de la relación de cada formato y
// eso ocupa un bloque largo de maquetación.

import { ACCION } from './sceneTiming'
import { PANEL } from './sceneStyles'
import { enRuta, suave } from './sceneMath'
import { Cursor } from './SceneCursor'
import { Barra, Marco, Pie } from './SceneParts'
import { FORMAS, PARADAS } from './canvasSceneData'

// el cursor pulsa cada proporción y el lienzo se reajusta. la última que pulsa
// es la misma con la que empezó, así que el ciclo vuelve a su primer fotograma
export function EscenaLienzo({ t }: { t: number }) {
  let k = 0
  for (let i = 0; i < PARADAS.length; i++) if (t >= PARADAS[i].t) k = i
  const destino = FORMAS[PARADAS[k].i]
  const origen = FORMAS[PARADAS[Math.max(0, k - 1)].i]
  const p = suave((t - PARADAS[k].t) / 0.7)
  const alto = origen.alto + (destino.alto - origen.alto) * p
  const relacion = origen.r + (destino.r - origen.r) * p

  const cursor = enRuta(t, [
    { t: 0, x: FORMAS[0].x, y: 75 },
    { t: 0.55, x: FORMAS[0].x, y: 75 },
    { t: 2.0, x: FORMAS[1].x, y: 75 },
    { t: 2.75, x: FORMAS[1].x, y: 75 },
    { t: 4.4, x: FORMAS[2].x, y: 75 },
    { t: 5.15, x: FORMAS[2].x, y: 75 },
    { t: 6.8, x: FORMAS[0].x, y: 75 },
    { t: ACCION, x: FORMAS[0].x, y: 75 },
  ])
  const pulsando = PARADAS.some((q) => t > q.t - 0.1 && t < q.t + 0.4)

  return (
    <Marco>
      <Barra titulo="Proporción del proyecto" acciones={['Rellenar', 'Ajustar']} activa={0} />

      {/* el visor ocupa toda la franja central y el encuadre vive dentro */}
      <div className="absolute inset-x-[3%] top-[20%] h-[50%] overflow-hidden rounded-lg" style={{ background: '#0b1424' }}>
        {/* cuadrícula del fondo del visor, la referencia que suele haber debajo
            del encuadre para ver cuánto ocupa dentro del lienzo */}
        <span
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />
        <div className="grid h-full place-items-center">
          <span
            className="relative overflow-hidden rounded-md"
            style={{ height: `${alto}%`, aspectRatio: relacion, background: 'linear-gradient(165deg, #1d3557, #4a8fd6)' }}
          >
            {/* bandas, con el mismo plano ampliado y desenfocado detrás del encuadre */}
            <span
              className="absolute inset-0"
              style={{ background: 'linear-gradient(165deg, #4a8fd6, #1d3557)', filter: 'blur(9px)', transform: 'scale(1.6)' }}
            />
            <span
              className="absolute inset-x-0 top-1/2 h-[56%] -translate-y-1/2"
              style={{ background: 'linear-gradient(165deg, #123, #2f6bd6)' }}
            />
            {/* margen de seguridad, lo que conviene no rebasar con un rótulo si
                el video se va a ver en pantallas que recortan los bordes */}
            <span
              className="absolute inset-[9%]"
              style={{ border: '1px dashed rgb(255 255 255 / 0.35)' }}
            />
          </span>
        </div>

        {/* medidas del encuadre, dibujadas como en una regla */}
        <span className="absolute left-2 top-2 rounded bg-black/45 px-1.5 py-0.5 font-mono text-[9px] text-white/85">
          {destino.res}
        </span>
        <span className="absolute bottom-2 right-2 rounded bg-black/45 px-1.5 py-0.5 font-mono text-[9px] text-white/85">
          {destino.nombre}
        </span>
      </div>

      {/* los tres botones que el cursor va pulsando */}
      {FORMAS.map((forma, i) => {
        const activa = PARADAS[k].i === i
        return (
          <span
            key={forma.nombre}
            className="absolute top-[73%] -translate-x-1/2 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors duration-200"
            style={{
              left: `${forma.x}%`,
              background: activa ? 'rgb(var(--accent-boton))' : 'rgb(var(--surface))',
              color: activa ? '#fff' : 'var(--muted)',
              border: '1px solid rgb(var(--border) / 0.14)',
            }}
          >
            {forma.nombre}
          </span>
        )
      })}

      {/* franja de datos con el uso de la proporción elegida y con qué se
          rellenan los lados. debajo de los botones sobraba sitio y la tarjeta se
          veía a medio ocupar */}
      <div
        className="absolute inset-x-[3%] top-[81%] flex h-[10%] items-center gap-[3%] rounded-lg px-[3%]"
        style={{ background: PANEL }}
      >
        <span className="truncate text-[9px] font-semibold" style={{ color: 'var(--muted)' }}>
          {destino.uso}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-[4px]">
          {['Desenfocado', 'Color', 'Negro'].map((modo, i) => (
            <span
              key={modo}
              className="rounded px-1.5 py-[3px] text-[8px] font-semibold"
              style={{
                background: i === 0 ? 'rgb(var(--accent) / 0.18)' : 'rgb(var(--surface))',
                color: i === 0 ? 'rgb(var(--accent))' : 'var(--muted)',
                border: '1px solid rgb(var(--border) / 0.14)',
              }}
            >
              {modo}
            </span>
          ))}
        </span>
      </div>

      <Cursor t={t} {...cursor} pulsando={pulsando} />
      <Pie>cambias la proporción y las bandas se rellenan solas</Pie>
    </Marco>
  )
}
