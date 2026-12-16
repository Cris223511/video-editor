// escena de características que enseña a colocar texto, figuras y marcas sobre
// el lienzo. va aparte porque lleva su propio panel de herramientas y varios
// elementos que aparecen y se desvanecen al cerrar el bucle.

import { Image as IconoImagen } from 'lucide-react'
import { enRuta } from './sceneMath'
import { Cursor } from './SceneCursor'
import { Barra, Marco, Nodos, Pie } from './SceneParts'
import { HERRAMIENTAS_TEXTO, RUTA_TEXTO } from './textSceneData'

// el cursor coge cada herramienta del panel, coloca el elemento sobre el lienzo
// y lo deja seleccionado con sus tiradores. al final todo se desvanece y el
// lienzo queda como estaba, que es lo que cierra el bucle sin corte
export function EscenaTexto({ t, salida }: { t: number; salida: number }) {
  const cursor = enRuta(t, RUTA_TEXTO)

  // el botón encendido cambia justo cuando el puntero llega, no antes
  const herramienta = t < 2.48 ? 0 : t < 5.61 ? 1 : t < 8.0 ? 2 : 3
  const pulsando =
    (t > 0.9 && t < 1.63) ||
    (t > 2.45 && t < 2.9) ||
    (t > 3.46 && t < 4.4) ||
    (t > 5.58 && t < 6.0) ||
    (t > 6.8 && t < 6.95) ||
    (t > 7.97 && t < 8.4) ||
    (t > 8.78 && t < 8.95)

  const rotulo = t > 1.58
  const figura = t > 3.51
  const circulo = t > 6.85
  const marca = t > 8.83
  const dibujando = t > 3.51 && t < 4.36
  const guias = t > 1.1 && t < 2.0

  // el rectángulo crece mientras el cursor tira de su esquina
  const anchoFigura = dibujando ? Math.max(2, cursor.x - 46) : 20
  const altoFigura = dibujando ? Math.max(2, cursor.y - 26) : 16

  return (
    <Marco>
      <Barra titulo="Texto, figuras y marcas" acciones={['Contorno', 'Sombra', 'Alinear']} activa={1} />

      <span
        className="absolute inset-x-[3%] top-[20%] h-[64%] overflow-hidden rounded-lg"
        style={{ background: 'linear-gradient(165deg, #10243c, #24506e)' }}
      >
        <span
          className="absolute bottom-0 left-[18%] h-0 w-0"
          style={{
            borderLeft: '42px solid transparent',
            borderRight: '42px solid transparent',
            borderBottom: '52px solid rgb(6 12 24 / 0.4)',
          }}
        />
        <span
          className="absolute right-[16%] top-[16%] h-6 w-6 rounded-full"
          style={{ background: 'rgb(255 255 255 / 0.6)' }}
        />
      </span>

      {/* panel de herramientas pegado al borde izquierdo del lienzo */}
      <div
        className="absolute left-[5%] top-[24%] flex w-[6%] flex-col items-center gap-[8px] rounded-lg py-2"
        style={{ background: 'rgb(6 12 24 / 0.55)' }}
      >
        {HERRAMIENTAS_TEXTO.map((Icono, k) => (
          <span
            key={k}
            className="grid aspect-square w-[70%] place-items-center rounded-md transition-colors duration-200"
            style={{
              background: k === herramienta ? 'rgb(var(--accent-boton))' : 'transparent',
              color: k === herramienta ? '#fff' : 'rgb(255 255 255 / 0.55)',
            }}
          >
            <Icono size={11} />
          </span>
        ))}
      </div>

      {guias && (
        <>
          <span
            className="absolute inset-y-[20%] left-[40%] w-px"
            style={{ background: 'rgb(var(--accent) / 0.8)', opacity: salida }}
          />
          <span
            className="absolute inset-x-[3%] top-[50%] h-px"
            style={{ background: 'rgb(var(--accent) / 0.8)', opacity: salida }}
          />
        </>
      )}

      {figura && (
        <span
          className="absolute rounded-md"
          style={{
            left: '46%',
            top: '26%',
            width: `${anchoFigura}%`,
            height: `${altoFigura}%`,
            border: '2px solid rgb(255 255 255 / 0.85)',
            background: 'rgb(255 255 255 / 0.08)',
            opacity: salida,
          }}
        >
          {dibujando && <Nodos />}
        </span>
      )}

      {rotulo && (
        <span
          className="absolute left-[40%] top-[50%] -translate-x-1/2 -translate-y-1/2 rounded px-3 py-1.5 font-display text-sm font-extrabold text-white"
          style={{
            background: 'rgb(6 12 24 / 0.55)',
            textShadow: '0 2px 6px rgb(0 0 0 / 0.6)',
            opacity: salida,
          }}
        >
          Amanecer en la sierra
          {t < 2.48 && <Nodos />}
        </span>
      )}

      {circulo && (
        <span
          className="absolute rounded-full"
          style={{
            left: '50%',
            top: '55%',
            width: '12%',
            height: '17%',
            border: '2px solid rgb(255 255 255 / 0.85)',
            background: 'rgb(255 255 255 / 0.08)',
            opacity: salida,
          }}
        >
          {t < 8.0 && <Nodos />}
        </span>
      )}

      {marca && (
        <span
          // la marca cae con su esquina justo donde está la punta del puntero, no
          // centrada en él. si el cursor queda dentro del recuadro azul se pierde
          className="absolute left-[26.5%] top-[32.5%] grid h-[13%] w-[9%] place-items-center rounded-md"
          style={{
            background: 'linear-gradient(140deg, #2f6bd6, #38bdf8)',
            opacity: salida,
          }}
        >
          <IconoImagen size={12} className="text-white" />
          <Nodos />
        </span>
      )}

      <Cursor t={t} {...cursor} pulsando={pulsando} etiqueta={dibujando ? 'Figura' : undefined} />
      <Pie>colocas el elemento y lo ajustas por sus nodos</Pie>
    </Marco>
  )
}
