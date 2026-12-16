// carril de texto, dibujo y censura con sus filas y la guía de fila nueva. cada fila lleva su
// data-nivel-texto, que es lo que leen los bloques al soltarse para saber a cuál mudarse. va
// aparte del resto de carriles porque sus colores y su regla de qué capas admite son propios
import { useEditorStore } from '../../../../store/useEditorStore'
import Icon from '../../../../components/ui/Icon'
import CapaBlock from '../LayerBlock'
import { GAP_FILAS } from './constants'
import { yInsercionTexto } from './insertionY'

interface Props {
  puntos: number[]
}

export default function TextLane({ puntos }: Props) {
  const capas = useEditorStore((s) => s.capas)
  const nivelesTexto = useEditorStore((s) => s.nivelesTexto)
  const altoFilaTexto = useEditorStore((s) => s.altoFilaTexto)
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)
  const abrirMenuContextual = useEditorStore((s) => s.abrirMenuContextual)
  const insercionTexto = useEditorStore((s) => s.insercionTexto)
  // fila que queda iluminada cuando el cursor pasa por encima al mover un bloque de texto, el mismo
  // aviso que da la pista de video con el clip. la setean los propios bloques durante el arrastre
  const filaTextoResaltada = useEditorStore((s) => s.filaTextoResaltada)

  // carril de texto, dibujo y censura, con varias filas para separar
  // bloques que se solapan en el tiempo. cada fila lleva su
  // data-nivel-texto, que es lo que leen los bloques al soltarlos para
  // saber a qué fila mudarse. la fila más alta encabeza la pila. las
  // figuras y las imágenes ya no viven aquí: se fueron a las pistas de
  // video
  return (
    <div className="relative flex flex-col" style={{ gap: GAP_FILAS }}>
      {Array.from({ length: nivelesTexto }, (_, i) => nivelesTexto - 1 - i).map((n) => {
        const propias = capas.filter(
          (c) => c.tipo !== 'imagen' && c.tipo !== 'figura' && (c.nivel ?? 0) === n,
        )
        const filaVacia = propias.length === 0
        // se ilumina en ámbar mientras un bloque de texto se arrastra por
        // encima, como aviso de dónde va a caer
        const resaltada = filaTextoResaltada === n
        return (
          <div
            key={`texto-${n}`}
            data-nivel-texto={n}
            onContextMenu={(e) => {
              e.preventDefault()
              abrirMenuContextual({ x: e.clientX, y: e.clientY, tipo: 'carril-texto', id: String(n) })
            }}
            className="relative overflow-hidden rounded-lg transition-[background-color,box-shadow] duration-150"
            style={{
              height: altoFilaTexto,
              background: resaltada ? 'rgb(245 158 11 / 0.16)' : 'rgb(var(--border) / 0.05)',
              boxShadow: resaltada ? 'inset 0 0 0 1px rgb(245 158 11 / 0.4)' : undefined,
            }}
          >
            {filaVacia && (
              <div className="pointer-events-none flex h-full items-center gap-2 px-3 text-[11px] text-(--muted)">
                <Icon name="texto" size={13} />
                <span>Añadir texto</span>
              </div>
            )}
            {propias.map((c) => (
              <CapaBlock key={c.id} capa={c} pxPorSegundo={pxPorSegundo} puntos={puntos} />
            ))}
          </div>
        )
      })}
      {/* guía de inserción de una fila de texto nueva, en ámbar como el
          carril, al mover un texto, dibujo o censura sobre una separación */}
      {insercionTexto !== null && (
        <div
          className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
          style={{ top: yInsercionTexto(insercionTexto, altoFilaTexto, nivelesTexto) }}
        >
          <span
            className="h-0.5 w-full animate-pulse rounded-full"
            style={{ background: '#f59e0b', boxShadow: '0 0 8px rgba(245,158,11,0.9)' }}
          />
          <span
            className="absolute left-2 -translate-y-px rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
            style={{ background: '#f59e0b' }}
          >
            Nueva fila aquí
          </span>
        </div>
      )}
    </div>
  )
}
