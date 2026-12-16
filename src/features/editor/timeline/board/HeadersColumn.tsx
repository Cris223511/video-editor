// columna de cabeceras anclada a la izquierda de la línea de tiempo (nombres de pistas y carriles,
// con sus controles). está aparte porque sigue el mismo orden que las filas de la derecha pero no
// comparte con ellas ningún bloque de pintura, solo las medidas de constants
import { PointerEvent as ReactPointerEvent } from 'react'
import { motion } from 'framer-motion'
import { useEditorStore } from '../../../../store/useEditorStore'
import PistaHeader from '../PistaHeader'
import CarrilHeader from '../CarrilHeader'
import AgregarNivelGuia from '../AgregarNivelGuia'
import GuiaEntreCarriles from '../GuiaEntreCarriles'
import { HUECO_PISTA } from '../ClipBlock'
import { ALTO_REGLA, DESLIZA, SEP_SECCION, altoCarril } from './constants'

interface Props {
  // niveles de video de arriba a abajo, ya ordenados por quien dibuja las filas
  filas: number[]
  estirarCabeceras: (e: ReactPointerEvent) => void
  estirarCarril: (carril: 'audio' | 'texto', altoActual: number) => (e: ReactPointerEvent) => void
}

export default function HeadersColumn({ filas, estirarCabeceras, estirarCarril }: Props) {
  const nivelesTexto = useEditorStore((s) => s.nivelesTexto)
  const nivelesAudio = useEditorStore((s) => s.nivelesAudio)
  const nombreCarrilTexto = useEditorStore((s) => s.nombreCarrilTexto)
  const nombreCarrilAudio = useEditorStore((s) => s.nombreCarrilAudio)
  const renombrarCarril = useEditorStore((s) => s.renombrarCarril)
  const altoFilaAudio = useEditorStore((s) => s.altoFilaAudio)
  const altoFilaTexto = useEditorStore((s) => s.altoFilaTexto)
  const anchoCabeceras = useEditorStore((s) => s.anchoCabeceras)
  const congelarLayout = useEditorStore((s) => s.congelarLayout)
  const agregarNivelTexto = useEditorStore((s) => s.agregarNivelTexto)
  const agregarNivelAudio = useEditorStore((s) => s.agregarNivelAudio)
  const ordenCarriles = useEditorStore((s) => s.ordenCarriles)
  const moverCarril = useEditorStore((s) => s.moverCarril)
  const reproduciendo = useEditorStore((s) => s.reproduciendo)
  const numPistas = useEditorStore((s) => s.numPistas)
  const insertarPistaEn = useEditorStore((s) => s.insertarPistaEn)
  const altosPista = useEditorStore((s) => s.altosPista)
  const pistasMeta = useEditorStore((s) => s.pistasMeta)

  // añade un nivel al carril indicado, usado por la guía que sale entre grupos
  const NOMBRE_CARRIL: Record<string, string> = {
    video: 'Video',
    audio: nombreCarrilAudio,
    texto: nombreCarrilTexto,
  }
  const agregarNivelDe = (carril: string) => {
    if (carril === 'audio') agregarNivelAudio()
    else if (carril === 'texto') agregarNivelTexto()
    else if (carril === 'video') insertarPistaEn(numPistas)
  }

  // columna de cabeceras anclada a la izquierda: sube y baja con las
  // filas al desplazar en vertical, pero se queda fija al desplazar en
  // horizontal. el fondo sólido tapa las filas que resbalan por debajo.
  // el grupo deja que las guías de «insertar nivel» asomen al pasar el
  // cursor por las separaciones
  return (
    <div
      className="group/cols sticky left-0 z-40 shrink-0"
      style={{
        width: anchoCabeceras,
        background: 'rgb(var(--surface))',
        // la columna va por encima de las capas del área de pistas (cabezal,
        // guías, scrubber) con un z alto, para que ninguna de esas líneas se
        // pinte sobre los rótulos cuando el contenido se desplaza por debajo.
        // el borde derecho, con el gap que ya la separa, marca dónde acaban
        // las cabeceras y empiezan las pistas
        borderRight: '1px solid rgb(var(--border) / 0.16)',
      }}
    >
      <div style={{ height: ALTO_REGLA }} />
      {/* las tres secciones se dibujan en el orden que diga ordenCarriles, y
          esta columna sigue exactamente el mismo para no descuadrarse de las
          filas de la derecha. las cabeceras se ven siempre, aunque el carril
          esté vacío, para que se entienda que ese espacio existe */}
      {ordenCarriles.map((carril, i) => (
        <motion.div
          key={carril}
          layout={congelarLayout || reproduciendo ? false : 'position'}
          transition={DESLIZA}
          className="relative"
          style={{ marginTop: i === 0 ? 8 : SEP_SECCION }}
        >
          {i > 0 && (
            <GuiaEntreCarriles
              etiqueta={NOMBRE_CARRIL[ordenCarriles[i - 1]] ?? ordenCarriles[i - 1]}
              onInsertar={() => agregarNivelDe(ordenCarriles[i - 1])}
            />
          )}
          {carril === 'video' && (
            <div className="relative flex flex-col" style={{ gap: HUECO_PISTA }}>
              {filas.map((p) => (
                <motion.div key={pistasMeta[p]?.id ?? p} layout={congelarLayout || reproduciendo ? false : 'position'} transition={DESLIZA}>
                  <PistaHeader indice={p} alto={altosPista[p]} />
                </motion.div>
              ))}
              <AgregarNivelGuia />
            </div>
          )}
          {carril === 'texto' && (
            <CarrilHeader
              icono="texto"
              titulo={nombreCarrilTexto}
              onRenombrar={(n) => renombrarCarril('texto', n)}
              onReordenar={(dir) => moverCarril('texto', dir)}
              acento="#f59e0b"
              alto={altoCarril(nivelesTexto, altoFilaTexto)}
              onEstirar={estirarCarril('texto', altoFilaTexto)}
              onAgregar={agregarNivelTexto}
              puedeAgregar={nivelesTexto < 6}
              onSubir={i > 0 ? () => moverCarril('texto', -1) : undefined}
              onBajar={i < ordenCarriles.length - 1 ? () => moverCarril('texto', 1) : undefined}
            />
          )}
          {carril === 'audio' && (
            <CarrilHeader
              icono="musica"
              titulo={nombreCarrilAudio}
              onRenombrar={(n) => renombrarCarril('audio', n)}
              acento="#10b981"
              alto={altoCarril(nivelesAudio, altoFilaAudio)}
              onEstirar={estirarCarril('audio', altoFilaAudio)}
              onAgregar={agregarNivelAudio}
              puedeAgregar={nivelesAudio < 6}
              onSubir={i > 0 ? () => moverCarril('audio', -1) : undefined}
              onBajar={i < ordenCarriles.length - 1 ? () => moverCarril('audio', 1) : undefined}
            />
          )}
        </motion.div>
      ))}

      {/* tirador del borde derecho: arrastrándolo se ensancha o estrecha la columna de
          cabeceras. es invisible a propósito (el dueño no quería ver la línea azul al pasar
          el cursor); solo se nota por el cursor de redimensionar y sigue funcionando igual */}
      <div
        onPointerDown={estirarCabeceras}
        title="Arrastra para cambiar el ancho"
        className="absolute inset-y-0 right-0 z-50 w-1.5 cursor-ew-resize"
      />
    </div>
  )
}
