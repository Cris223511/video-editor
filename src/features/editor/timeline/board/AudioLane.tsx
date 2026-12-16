// carril de audio con sus filas, las franjas de ganancia, los audios importados y la guía de fila
// nueva. está aparte porque reúne dos tipos de bloque en la misma fila y su rótulo vacío lleva una
// onda de fondo, cosas que no se parecen en nada al resto de carriles
import { RefObject } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'
import { useProjectStore } from '../../../../store/useProjectStore'
import Icon from '../../../../components/ui/Icon'
import AudioBlock, { OndaAudio } from '../AudioBlock'
import AudioClipBlock from '../AudioClipBlock'
import { GAP_FILAS } from './constants'
import { yInsercionAudio } from './insertionY'

interface Props {
  filasAudioRef: RefObject<HTMLDivElement | null>
  puntos: number[]
  anchoContenido: number
  // fila de audio resaltada por un medio que se arrastra desde el panel
  audioResaltado: number | null
}

export default function AudioLane({ filasAudioRef, puntos, anchoContenido, audioResaltado }: Props) {
  const audioRegiones = useEditorStore((s) => s.audioRegiones)
  const audios = useEditorStore((s) => s.audios)
  const nivelesAudio = useEditorStore((s) => s.nivelesAudio)
  const altoFilaAudio = useEditorStore((s) => s.altoFilaAudio)
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)
  const abrirMenuContextual = useEditorStore((s) => s.abrirMenuContextual)
  const insercionAudio = useEditorStore((s) => s.insercionAudio)
  // fila que queda iluminada cuando el cursor pasa por encima al mover un bloque de audio, el mismo
  // aviso que da la pista de video con el clip. la setean los propios bloques durante el arrastre
  const filaAudioResaltada = useEditorStore((s) => s.filaAudioResaltada)
  const medios = useProjectStore((s) => s.medios)

  // carril de audio, con varias filas igual que el de texto. la fila 0,
  // cuando el carril entero está vacío, enseña el rótulo y una onda muy
  // tenue de fondo para que no se vea plano. cada fila lleva su
  // data-nivel-audio para recibir el bloque que se suelte encima
  return (
    <div ref={filasAudioRef} className="relative flex flex-col" style={{ gap: GAP_FILAS }}>
      {Array.from({ length: nivelesAudio }, (_, i) => nivelesAudio - 1 - i).map((n) => {
        const regionesFila = audioRegiones.filter((r) => (r.nivel ?? 0) === n)
        const audiosFila = audios.filter((a) => (a.nivel ?? 0) === n)
        // el nivel está vacío si no tiene ni franjas ni audios propios. así
        // cada fila añadida se ve igual que la primera y no queda una banda
        // muerta sin nada que la explique
        const filaVacia = regionesFila.length === 0 && audiosFila.length === 0
        // esta fila recibiría el audio que se arrastra ahora mismo, ya sea
        // uno traído del panel (audioResaltado, local) o un bloque que se
        // está moviendo por encima de ella (filaAudioResaltada, del store)
        const resaltada = audioResaltado === n || filaAudioResaltada === n
        return (
          <div
            key={`audio-${n}`}
            data-nivel-audio={n}
            onContextMenu={(e) => {
              e.preventDefault()
              abrirMenuContextual({ x: e.clientX, y: e.clientY, tipo: 'carril-audio', id: String(n) })
            }}
            className="group relative overflow-hidden rounded-lg transition-[background-color,box-shadow] duration-150"
            style={{
              height: altoFilaAudio,
              background: resaltada ? 'rgb(16 185 129 / 0.16)' : 'rgb(var(--border) / 0.05)',
              boxShadow: resaltada ? 'inset 0 0 0 1px rgb(16 185 129 / 0.4)' : undefined,
            }}
          >
            {filaVacia ? (
              <>
                {/* rótulo a la izquierda, limpio */}
                <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center gap-2 px-3 text-[11px] text-(--muted)">
                  <Icon name="musica" size={13} />
                  <span>Añadir audio</span>
                </div>
                {/* onda tenue de fondo, desde el mismo inicio de la fila, para
                    que la pista de audio vacía se lea como tal de punta a punta
                    y no arranque con un corte tras el rótulo. el rótulo va en una
                    capa por encima, así que se lee bien sobre la onda apagada.
                    cada fila lleva su propia semilla para que su dibujo no sea
                    idéntico al de al lado */}
                <div className="absolute inset-0">
                  <OndaAudio
                    semilla={`fondo-audio-${n}`}
                    color="rgb(var(--border) / 0.5)"
                    opacidad={0.35}
                    barras={Math.max(80, Math.floor(anchoContenido / 2))}
                  />
                </div>
              </>
            ) : (
              <>
                {/* franjas de ganancia (verdes) y audios importados (azules)
                    conviven en la misma fila, cada uno con su color */}
                {regionesFila.map((r) => (
                  <AudioBlock key={r.id} region={r} pxPorSegundo={pxPorSegundo} puntos={puntos} />
                ))}
                {audiosFila.map((a) => (
                  <AudioClipBlock
                    key={a.id}
                    audio={a}
                    asset={medios.find((m) => m.id === a.assetId)}
                    pxPorSegundo={pxPorSegundo}
                    puntos={puntos}
                  />
                ))}
              </>
            )}
          </div>
        )
      })}
      {/* guía de inserción de una fila de audio nueva, en verde como el
          carril, al arrastrar un audio desde el panel sobre una separación
          o por debajo del carril */}
      {insercionAudio !== null && (
        <div
          className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
          style={{ top: yInsercionAudio(insercionAudio, altoFilaAudio, nivelesAudio) }}
        >
          <span
            className="h-0.5 w-full animate-pulse rounded-full"
            style={{ background: '#10b981', boxShadow: '0 0 8px rgba(16,185,129,0.9)' }}
          />
          <span
            className="absolute left-2 -translate-y-px rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
            style={{ background: '#10b981' }}
          >
            Nueva fila aquí
          </span>
        </div>
      )}
    </div>
  )
}
