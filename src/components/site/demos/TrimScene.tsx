// escena de características que enseña a dividir un clip en la línea de tiempo.
// vive aparte para que el archivo de la demostración solo reparta escenas y no
// cargue con el dibujo de cada una.

import { ACCION } from './sceneTiming'
import { AZUL, PISTA } from './sceneStyles'
import { enRuta, suave } from './sceneMath'
import { Cursor } from './SceneCursor'
import { Barra, Fotogramas, Marco, Pie } from './SceneParts'
import { CORTE, ORIGEN, RUTA_RECORTE } from './trimSceneData'

// el cursor lleva el cabezal hasta el punto de corte, divide el clip, aparta el
// trozo de la derecha y lo devuelve a su sitio. el último fotograma reconstruye
// el primero, así que la vuelta cierra sin ayuda
export function EscenaRecorte({ t }: { t: number }) {
  const yendo = t < 1.6
  const volviendo = t > 6.8

  const cabezal = yendo
    ? ORIGEN + (CORTE - ORIGEN) * suave(t / 1.6)
    : volviendo
      ? CORTE + (ORIGEN - CORTE) * suave((t - 6.8) / (ACCION - 6.8))
      : CORTE

  const dividido = t >= 2.7 && t <= 6.3
  const hueco = !dividido
    ? 0
    : t < 4.2
      ? 9 * suave((t - 2.7) / 1.5)
      : t < 4.8
        ? 9
        : 9 * (1 - suave((t - 4.8) / 1.5))

  const cursor = enRuta(t, RUTA_RECORTE)
  const pulsando = t < 1.6 || (t > 2.6 && t < 6.35)
  const etiqueta = t > 2.55 && t < 3.15 ? 'Dividir' : undefined
  // mientras se aparta el trozo, el puntero se ata al desplazamiento de verdad en
  // lugar de seguir su propia interpolación. antes el cursor recorría doce y el
  // clip nueve, así que se despegaba del borde justo en el gesto que lo explica
  const arrastrando = t >= 2.7 && t <= 6.3
  const cursorX = arrastrando ? CORTE + hueco : cursor.x

  return (
    <Marco>
      <Barra
        titulo="Línea de tiempo"
        acciones={['Dividir', 'Recortar', 'Cerrar hueco']}
        activa={t > 2.6 && t < 3.4 ? 0 : t > 4.8 && t < 6.3 ? 2 : undefined}
      />

      {/* regla con las marcas de segundo, que da escala a las pistas */}
      <div className="absolute inset-x-[3%] top-[20%] flex h-[5%] items-end gap-[1%]">
        {Array.from({ length: 24 }, (_, k) => (
          <span
            key={k}
            className="flex-1 rounded-t-sm"
            style={{
              height: k % 4 === 0 ? '100%' : '45%',
              background: 'rgb(var(--border) / 0.2)',
            }}
          />
        ))}
      </div>

      {[
        { top: 29, alto: 15 },
        { top: 48, alto: 13 },
        { top: 65, alto: 11 },
      ].map((p) => (
        <div
          key={p.top}
          className="absolute inset-x-[3%] rounded-md"
          style={{ top: `${p.top}%`, height: `${p.alto}%`, background: PISTA }}
        />
      ))}

      {/* pista de video, con el clip que se parte y se vuelve a juntar */}
      {dividido ? (
        <>
          <span
            className="absolute overflow-hidden rounded-md"
            style={{ left: '6%', width: `${CORTE - 6}%`, top: '29%', height: '15%', background: AZUL }}
          >
            <Fotogramas n={5} />
          </span>
          <span
            className="absolute overflow-hidden rounded-md"
            style={{
              left: `${CORTE + hueco}%`,
              width: `${88 - CORTE - hueco}%`,
              top: '29%',
              height: '15%',
              background: AZUL,
              outline: hueco > 1 ? '2px solid rgb(var(--accent))' : 'none',
            }}
          >
            <Fotogramas n={4} />
          </span>
        </>
      ) : (
        <span
          className="absolute overflow-hidden rounded-md"
          style={{ left: '6%', width: '82%', top: '29%', height: '15%', background: AZUL }}
        >
          <Fotogramas n={9} />
        </span>
      )}

      {/* pista de rótulos y pista de audio, quietas, porque el corte solo afecta a una */}
      <span
        className="absolute rounded-md"
        style={{ left: '20%', width: '34%', top: '48%', height: '13%', background: 'rgb(var(--accent) / 0.38)' }}
      />
      <span
        className="absolute flex items-end gap-[2px] overflow-hidden rounded-md px-1"
        style={{ left: '10%', width: '62%', top: '65%', height: '11%', background: 'rgb(var(--accent) / 0.2)' }}
      >
        {Array.from({ length: 30 }, (_, k) => (
          <span
            key={k}
            className="flex-1 rounded-sm"
            style={{
              height: `${25 + Math.abs(Math.sin(k * 0.9)) * 60}%`,
              background: 'rgb(var(--accent) / 0.55)',
            }}
          />
        ))}
      </span>

      <span
        className="absolute top-[24%] h-[56%] w-[2px] rounded-full bg-brand"
        style={{ left: `${cabezal}%` }}
      >
        <span className="absolute left-[-5px] -top-1 h-2.5 w-3 rounded-sm bg-brand" />
      </span>

      <Cursor t={t} x={cursorX} y={cursor.y} pulsando={pulsando} etiqueta={etiqueta} />
      <Pie>{dividido ? 'apartas el trozo y el hueco se cierra solo' : 'llevas el cabezal al punto de corte'}</Pie>
    </Marco>
  )
}
