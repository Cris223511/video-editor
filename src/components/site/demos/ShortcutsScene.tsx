// escena de características que enseña los atajos de teclado. va aparte para
// que las teclas y la lista de acciones se lean juntas, sin el resto de escenas
// entre medias.

import { ACCION } from './sceneTiming'
import { PANEL } from './sceneStyles'
import { enRuta, type Punto } from './sceneMath'
import { Cursor } from './SceneCursor'
import { Barra, Marco, Pie } from './SceneParts'
import { ATAJOS, ORDEN } from './shortcutsSceneData'

// el cursor va pulsando teclas y la acción se enciende en la lista. la sexta
// pulsación repite la primera, con lo que el ciclo termina donde empezó
export function EscenaAtajos({ t }: { t: number }) {
  const paso = ACCION / ORDEN.length
  const slot = Math.min(ORDEN.length - 1, Math.floor(t / paso))
  const local = t - slot * paso
  const i = ORDEN[slot]
  const pulsando = local > paso * 0.42 && local < paso * 0.72

  const ruta: Punto[] = [
    { t: 0, x: ATAJOS[ORDEN[0]].x + 4, y: ATAJOS[ORDEN[0]].y + 5 },
    ...ORDEN.map((idx, k) => ({
      t: k * paso + paso * 0.42,
      x: ATAJOS[idx].x + 4,
      y: ATAJOS[idx].y + 5,
    })),
    { t: ACCION, x: ATAJOS[0].x + 4, y: ATAJOS[0].y + 5 },
  ]
  const cursor = enRuta(t, ruta)

  return (
    <Marco>
      <Barra titulo="Atajos de teclado" acciones={['Editar']} />

      {/* teclado a la izquierda, lista de acciones a la derecha. entre las dos
          mitades no queda hueco muerto */}
      <div className="absolute bottom-[12%] left-[3%] top-[20%] w-[48%] rounded-lg" style={{ background: PANEL }} />
      {ATAJOS.map((a, k) => {
        const activa = k === i
        return (
          <span
            key={a.tecla}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-lg px-3 py-2 font-mono text-[11px] font-bold transition-all duration-150"
            style={{
              left: `${a.x}%`,
              top: `${a.y}%`,
              background: activa ? 'rgb(var(--accent-boton))' : 'rgb(var(--surface))',
              color: activa ? '#fff' : 'var(--muted)',
              border: '1px solid rgb(var(--border) / 0.14)',
              boxShadow: activa && pulsando ? 'none' : '0 2px 0 rgb(var(--border) / 0.18)',
              transform: `translate(-50%, -50%) translateY(${activa && pulsando ? 2 : 0}px)`,
            }}
          >
            {a.tecla}
          </span>
        )
      })}

      <div className="absolute bottom-[12%] right-[3%] top-[20%] flex w-[42%] flex-col justify-center gap-[3%] rounded-lg p-[4%]" style={{ background: PANEL }}>
        {ATAJOS.map((a, k) => {
          const activa = k === i
          return (
            <span
              key={a.accion}
              className="rounded-md px-2 py-1.5 text-[10px] font-semibold transition-colors duration-200"
              style={{
                background: activa ? 'rgb(var(--accent) / 0.16)' : 'transparent',
                color: activa ? 'var(--text)' : 'var(--muted)',
              }}
            >
              {a.accion}
            </span>
          )
        })}
      </div>

      <Cursor t={t} {...cursor} pulsando={pulsando} />
      <Pie>cada tecla dispara la acción que tiene al lado</Pie>
    </Marco>
  )
}
