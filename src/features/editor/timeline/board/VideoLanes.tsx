// filas de los niveles de video con sus clips, huecos, cruces de transición y capas de figura e
// imagen. es la parte más pesada del dibujo de la línea de tiempo, así que se aísla del resto de
// carriles. el contenedor lleva data-tracks porque el arrastre de clips mide sus filas en el dom
import { RefObject } from 'react'
import { motion } from 'framer-motion'
import Icon from '../../../../components/ui/Icon'
import { useEditorStore } from '../../../../store/useEditorStore'
import { useProjectStore } from '../../../../store/useProjectStore'
import { anterior } from '../../../../lib/transitions/paint'
import { Clip } from '../../../../types/timeline'
import ClipBlock, { HUECO_PISTA } from '../ClipBlock'
import CruceBlock from '../CrossfadeBlock'
import Hueco from '../Gap'
import CapaBlock from '../LayerBlock'
import { DESLIZA, calcularHuecos } from './constants'

interface Props {
  filasRef: RefObject<HTMLDivElement | null>
  // niveles de video de arriba a abajo
  filas: number[]
  porPista: Map<number, { clips: Clip[]; huecos: ReturnType<typeof calcularHuecos> }>
  desfase: Map<string, number>
  puntos: number[]
  pistaResaltada: number | null
  resalteJunta: { pista: number; corte: number } | null
  setResalteJunta: (v: { pista: number; corte: number } | null) => void
}

export default function VideoLanes({
  filasRef,
  filas,
  porPista,
  desfase,
  puntos,
  pistaResaltada,
  resalteJunta,
  setResalteJunta,
}: Props) {
  const capas = useEditorStore((s) => s.capas)
  const fantasmaDup = useEditorStore((s) => s.fantasmaDup)
  const congelarLayout = useEditorStore((s) => s.congelarLayout)
  const reproduciendo = useEditorStore((s) => s.reproduciendo)
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)
  const abrirMenuContextual = useEditorStore((s) => s.abrirMenuContextual)
  const altosPista = useEditorStore((s) => s.altosPista)
  const pistasMeta = useEditorStore((s) => s.pistasMeta)
  const medios = useProjectStore((s) => s.medios)

  // niveles de video, del más alto al más bajo
  return (
    <div ref={filasRef} data-tracks className="flex flex-col" style={{ gap: HUECO_PISTA }}>
      {filas.map((p) => {
        const fila = porPista.get(p)
        // las figuras e imágenes de esta pista de video: se dibujan como
        // bloques dentro de la fila, junto a los clips, aunque en el visor
        // siempre queden por encima del video
        const capasFila = capas.filter(
          (c) => (c.tipo === 'figura' || c.tipo === 'imagen') && (c.nivel ?? 0) === p,
        )
        const vacio = (!fila || fila.clips.length === 0) && capasFila.length === 0
        const oculta = pistasMeta[p]?.oculta
        // esta fila es la que recibiría el medio que se arrastra ahora mismo
        const resaltada = pistaResaltada === p
        // disoluciones entre dos clips pegados de esta fila: un cruce por cada
        // clip que entra con una transición de opacidad y un anterior adyacente
        const crucesFila = (fila?.clips ?? []).flatMap((B) => {
          if (B.transicion.tipo === 'ninguna' || B.transicion.tipo === 'corte') return []
          const A = anterior(B, fila?.clips ?? [])
          return A ? [{ entra: B, sale: A }] : []
        })
        return (
          <motion.div
            key={pistasMeta[p]?.id ?? p}
            layout={congelarLayout || reproduciendo ? false : 'position'}
            transition={DESLIZA}
            data-fila-pista={p}
            onContextMenu={(e) => {
              e.preventDefault()
              abrirMenuContextual({ x: e.clientX, y: e.clientY, tipo: 'pista', id: String(p) })
            }}
            className="relative rounded-lg transition-[opacity,box-shadow,background-color] duration-150"
            style={{
              height: altosPista[p],
              // el azul de marca va literal (rgb del #1861ff) porque el resto
              // del tema no expone --brand como variable; así el tinte de la
              // fila objetivo se ve de verdad en lugar de quedar transparente
              background: resaltada
                ? 'rgb(24 97 255 / 0.12)'
                : vacio
                  ? 'rgb(var(--border) / 0.05)'
                  : undefined,
              // el resalte se queda en un tinte suave. antes llevaba un aro
              // interior de dos píxeles que se leía como un borde permanente
              // alrededor de la fila entera, clip y hueco incluidos, y confundía
              boxShadow: resaltada ? 'inset 0 0 0 1px rgb(24 97 255 / 0.28)' : undefined,
              // un nivel oculto no se pinta en el visor; en la pista se
              // atenúa para recordarlo sin sacarlo de en medio
              opacity: oculta ? 0.4 : 1,
            }}
          >
            {vacio && (
              <div className="flex h-full items-center gap-2.5 px-6 text-xs text-(--muted)">
                <Icon name="subir" size={14} />
                <span className="leading-relaxed">
                  Arrastra un video desde el panel de medios hasta aquí.
                </span>
              </div>
            )}
            {fila?.huecos.map((h) => (
              <Hueco
                key={`hueco-${p}-${h.desde}`}
                desde={h.desde}
                hasta={h.hasta}
                pista={p}
                pxPorSegundo={pxPorSegundo}
              />
            ))}
            {fila?.clips.map((c) => {
              const asset = medios.find((m) => m.id === c.assetId)
              return (
                <ClipBlock
                  key={c.id}
                  clip={c}
                  desfase={desfase.get(c.id) ?? 0}
                  nombre={asset?.nombre ?? 'clip'}
                  // sin url el bloque muestra "no encontrado"; se fuerza cuando el
                  // archivo ya no está para no intentar sacarle fotogramas
                  url={asset?.faltante ? undefined : asset?.url}
                  altoPista={altosPista[p]}
                  pxPorSegundo={pxPorSegundo}
                  puntos={puntos}
                  // una disolución con un clip anterior pegado se dibuja como un
                  // bloque de cruce que monta sobre ambos, así que el clip oculta
                  // su cuña de entrada para no repetir la transición
                  sinCuñaEntrada={crucesFila.some((x) => x.entra.id === c.id)}
                  onResaltarJunta={(corte) =>
                    setResalteJunta(corte === null ? null : { pista: p, corte })
                  }
                />
              )
            })}
            {/* sombra de la junta mientras se arrastra una transición sobre el corte
                entre dos clips pegados: una banda centrada que monta sobre ambos,
                para que se vea que la transición cae al medio y no al borde de uno */}
            {resalteJunta && resalteJunta.pista === p && (
              <div
                data-junta-sombra
                className="pointer-events-none absolute top-0 z-30 h-full -translate-x-1/2 rounded-md ring-2 ring-inset ring-brand"
                style={{
                  left: resalteJunta.corte * pxPorSegundo,
                  width: Math.max(24, 0.5 * pxPorSegundo),
                  background:
                    'linear-gradient(90deg, transparent 0%, rgb(24 97 255 / 0.5) 45%, rgb(24 97 255 / 0.5) 55%, transparent 100%)',
                }}
              />
            )}
            {/* bloques de cruce (disoluciones entre dos clips): montan sobre el
                corte, enganchando a los dos, y se estiran simétricos */}
            {crucesFila.map((x) => (
              <CruceBlock
                key={`cruce-${x.entra.id}`}
                entra={x.entra}
                sale={x.sale}
                desfase={desfase.get(x.entra.id) ?? 0}
                altoPista={altosPista[p]}
                pxPorSegundo={pxPorSegundo}
              />
            ))}
            {/* silueta de la copia mientras se arrastra un clip con Alt: verde
                donde cabe, roja donde pisaría otro clip. no es un clip real
                hasta soltar en un hueco válido */}
            {fantasmaDup && fantasmaDup.pista === p && (
              <div
                className="pointer-events-none absolute top-0 z-30 h-full rounded-md border-2 border-dashed"
                style={{
                  left: fantasmaDup.inicio * pxPorSegundo,
                  width: Math.max(fantasmaDup.duracion * pxPorSegundo, 8),
                  borderColor: fantasmaDup.valido ? '#22c55e' : '#ef4444',
                  background: fantasmaDup.valido
                    ? 'rgb(34 197 94 / 0.18)'
                    : 'rgb(239 68 68 / 0.14)',
                }}
              />
            )}
            {/* figuras e imágenes de esta pista, encima de los clips */}
            {capasFila.map((c) => (
              <CapaBlock key={c.id} capa={c} pxPorSegundo={pxPorSegundo} puntos={puntos} />
            ))}
          </motion.div>
        )
      })}
    </div>
  )
}
