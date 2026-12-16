// escena de características que enseña la censura en movimiento sobre un
// paisaje. va aparte por ser la más larga, con su propio mosaico y recorrido
// grabado, y para que el paisaje y sus cálculos se queden en sus módulos.

import { ACCION } from './sceneTiming'
import { PISTA } from './sceneStyles'
import { enRuta } from './sceneMath'
import { Cursor } from './SceneCursor'
import { Barra, Marco, Pie } from './SceneParts'
import {
  CIELO_BASE,
  CIELO_TOP,
  CIMA_CERCA,
  CIMA_LEJOS,
  MONTE_CERCA,
  MONTE_LEJOS,
  SOL_POS,
} from './landscapeData'
import { colorFondo, siluetaPath } from './landscapeMath'

// el cursor arrastra el recuadro pixelado sobre la cara y el recorrido queda
// grabado como puntos. todo el movimiento es de ida y vuelta, con lo que el
// final del ciclo es exactamente el principio
export function EscenaCensura({ t }: { t: number }) {
  // la zona de video, en porcentaje de la escena. de aquí salen las conversiones
  // para saber qué hay debajo del recuadro en cada momento
  const VX = 3
  const VY = 20
  const VW = 94
  const VH = 58

  // el ciclo se reparte entre los tres modos. en cada tramo el cursor sube a su
  // pestaña, la pulsa, y luego baja a arrastrar el recuadro, que es la secuencia
  // que de verdad se sigue en el editor
  const TRAMO = ACCION / 3
  const modo = Math.min(2, Math.floor(t / TRAMO))
  const dentro = t - modo * TRAMO
  // el arrastre ocupa la parte final del tramo, tras elegir el modo
  const ELIGE = TRAMO * 0.34
  const arrastrando = dentro > ELIGE
  const avanceLocal = arrastrando ? (dentro - ELIGE) / (TRAMO - ELIGE) : 0

  // el recuadro y los puntos del trazo salen de la MISMA función. antes cada uno
  // tenía la suya (una con avance suavizado y otra con un seno distinto), así que
  // los puntos quedaban fuera del camino que el cursor acababa de recorrer
  const ruta = (p: number) => ({
    x: 20 + 48 * (0.5 - 0.5 * Math.cos(Math.PI * 2 * p)),
    y: 24 + 14 * Math.sin(Math.PI * 2 * p),
  })
  const { x, y } = ruta(avanceLocal)
  const grabados = Math.round(avanceLocal * 8)

  // posición de la pestaña que toca pulsar en este tramo, para llevar el cursor
  const xPestana = [72, 82, 91][modo]

  // el resalte de la pestaña espera a que el puntero llegue. antes cambiaba al
  // entrar en el tramo, con el cursor todavía de camino, y se leía al revés
  const modoVisible = dentro < ELIGE * 0.55 ? Math.max(0, modo - 1) : modo

  const cursor = arrastrando
    ? { x: x + 5, y: y + 9 }
    : enRuta(dentro, [
        { t: 0, x: xPestana, y: 30 },
        { t: ELIGE * 0.55, x: xPestana, y: 11 },
        { t: ELIGE, x: x + 5, y: y + 9 },
      ])

  // celdas del mosaico. con el modo tapar no hace falta muestrear nada
  const COLS = 5
  const FILAS = 4
  const celdas = Array.from({ length: COLS * FILAS }, (_, k) => {
    const cx = ((k % COLS) + 0.5) / COLS
    const cy = (Math.floor(k / COLS) + 0.5) / FILAS
    // del recuadro a coordenadas del video, para saber dónde cae esta celda sobre el fondo
    const u = (x + cx * 13 - VX) / VW
    const v = (y + cy * 22 - VY) / VH
    return colorFondo(Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)))
  })

  return (
    <Marco>
      <Barra
        titulo="Censura en movimiento"
        acciones={['Pixelar', 'Difuminar', 'Tapar']}
        activa={modoVisible}
      />

      <span
        className="absolute inset-x-[3%] top-[20%] h-[58%] overflow-hidden rounded-lg"
        style={{ background: `linear-gradient(180deg, rgb(${CIELO_TOP.join(' ')}), rgb(${CIELO_BASE.join(' ')}))` }}
      >
        {/* el sol y su resplandor, detrás de las montañas */}
        <span
          className="absolute rounded-full"
          style={{
            left: `${SOL_POS.x * 100}%`,
            top: `${SOL_POS.y * 100}%`,
            width: '30%',
            height: '48%',
            transform: 'translate(-50%, -50%)',
            background:
              'radial-gradient(circle, rgb(255 243 206) 0%, rgb(255 236 190 / 0.55) 34%, transparent 68%)',
          }}
        />
        {/* las dos cordilleras, calcadas de los mismos perfiles que muestrea el
            mosaico de la censura para que el pixelado tape justo lo que se ve.
            preserveAspectRatio none deja que el svg se estire a la caja igual que
            el muestreo trata u y v por separado */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d={siluetaPath(CIMA_LEJOS)} fill={`rgb(${MONTE_LEJOS.join(' ')})`} />
          <path d={siluetaPath(CIMA_CERCA)} fill={`rgb(${MONTE_CERCA.join(' ')})`} />
        </svg>
      </span>

      {/* puntos del recorrido que ya quedó grabado */}
      {Array.from({ length: 9 }, (_, k) => {
        const f = k / 8
        const q = ruta(f)
        return (
          <span
            key={k}
            className="absolute h-1.5 w-1.5 rounded-full transition-opacity duration-300"
            style={{
              // el punto marca el centro del recuadro en ese instante, de ahí el
              // desplazamiento de media caja
              left: `${q.x + 6.5}%`,
              top: `${q.y + 11}%`,
              background: 'rgb(255 255 255 / 0.5)',
              opacity: k <= grabados ? 1 : 0.18,
            }}
          />
        )
      })}

      {/* el recuadro censurado. pixelar deja ver el mosaico del fondo, difuminar
          usa esas mismas celdas emborronadas, y tapar las cubre con un bloque */}
      <span
        className="absolute overflow-hidden rounded"
        style={{ left: `${x}%`, top: `${y}%`, width: '13%', height: '22%', outline: '2px solid rgb(var(--accent))' }}
      >
        {modoVisible === 2 ? (
          <span className="absolute inset-0" style={{ background: 'rgb(9 14 26)' }} />
        ) : (
          <span
            className="absolute inset-0 grid"
            style={{
              gridTemplateColumns: `repeat(${COLS}, 1fr)`,
              gridTemplateRows: `repeat(${FILAS}, 1fr)`,
              filter: modoVisible === 1 ? 'blur(7px)' : undefined,
            }}
          >
            {celdas.map((c, k) => (
              <span key={k} style={{ background: c }} />
            ))}
          </span>
        )}
      </span>

      {/* pista de puntos clave, que se van encendiendo al ritmo del arrastre */}
      <div
        className="absolute inset-x-[3%] top-[81%] flex h-[9%] items-center gap-[1.5%] rounded-md px-[2%]"
        style={{ background: PISTA }}
      >
        <span className="mr-1 shrink-0 text-[9px] font-semibold" style={{ color: 'var(--muted)' }}>
          Trazo
        </span>
        {Array.from({ length: 9 }, (_, k) => (
          <span
            key={k}
            className="h-2 w-2 rotate-45 rounded-[1px] transition-colors duration-200"
            style={{
              background: k <= grabados ? 'rgb(var(--accent))' : 'rgb(var(--border) / 0.28)',
            }}
          />
        ))}
      </div>

      <Cursor
        t={t}
        x={cursor.x}
        y={cursor.y}
        pulsando
        etiqueta={arrastrando ? 'Grabando' : ['Pixelar', 'Difuminar', 'Tapar'][modo]}
      />
      <Pie>
        {arrastrando
          ? 'el recuadro va donde lo llevas y el trazo se guarda'
          : 'eliges cómo tapar: pixelado, desenfoque o bloque'}
      </Pie>
    </Marco>
  )
}
