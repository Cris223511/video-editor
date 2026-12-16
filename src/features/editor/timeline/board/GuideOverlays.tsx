// guías que se pintan por encima de las filas mientras dura un gesto: la línea celeste de pista nueva,
// la rosa del imantado y el recuadro de selección múltiple. son solo señales sin comportamiento,
// y viven juntas porque comparten el mismo contenedor absoluto y su orden de apilado
import { RefObject } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'
import { yInsercion } from './insertionY'

interface Props {
  filasRef: RefObject<HTMLDivElement | null>
  anchoContenido: number
  marquee: { x: number; y: number; w: number; h: number } | null
}

export default function GuideOverlays({ filasRef, anchoContenido, marquee }: Props) {
  const numPistas = useEditorStore((s) => s.numPistas)
  const altosPista = useEditorStore((s) => s.altosPista)
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)
  // separación entre dos niveles marcada mientras se arrastra un clip: si no es
  // null, ahí se dibuja la guía celeste que promete crear una pista al soltar
  const insercionPista = useEditorStore((s) => s.insercionPista)
  // instante donde pintar la línea guía del imantado mientras se mueve o recorta
  // un bloque; null cuando ningún borde está enganchado a un anclaje
  const guiaImantado = useEditorStore((s) => s.guiaImantado)

  return (
    <>
      {/* guía de inserción: la línea celeste que cruza la pista mientras se
          arrastra un clip sobre la separación entre dos niveles. anuncia que
          soltar ahí abre una fila nueva justo en ese punto. lleva un rótulo a
          la izquierda para que se entienda la promesa sin adivinar */}
      {insercionPista !== null && (
        <div
          className="pointer-events-none absolute z-30 flex items-center"
          style={{ top: yInsercion(insercionPista, filasRef, numPistas, altosPista) - 1, left: 0, width: anchoContenido }}
        >
          {/* la línea late despacio mientras espera el soltado: quieta pasaba
              desapercibida entre tanto bloque */}
          <span
            className="h-0.5 w-full animate-pulse rounded-full"
            style={{ background: '#38bdf8', boxShadow: '0 0 8px rgba(56,189,248,0.95)' }}
          />
          <span
            className="absolute left-2 -translate-y-px rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
            style={{ background: '#38bdf8' }}
          >
            Nueva pista aquí
          </span>
        </div>
      )}

      {/* línea guía del imantado: una vertical fina y de color propio que
          aparece justo donde un borde se enganchó a un anclaje (el cero, el
          cabezal o el borde de otro bloque) mientras se mueve o recorta. sus
          extremos van redondeados y lleva un leve resplandor para que se lea
          limpia, y se esfuma sola al soltar porque el estado vuelve a null */}
      {guiaImantado !== null && (
        <div
          className="pointer-events-none absolute bottom-0 top-0 z-30 w-0.5 -translate-x-px rounded-full"
          style={{
            left: guiaImantado * pxPorSegundo,
            background: '#f472b6',
            boxShadow: '0 0 6px rgba(244,114,182,0.8)',
          }}
        />
      )}

      {/* recuadro azul de selección múltiple, el mismo gesto que en el visor */}
      {marquee && marquee.w > 2 && marquee.h > 2 && (
        <div
          className="pointer-events-none absolute z-40 rounded-[2px] border border-brand"
          style={{
            left: marquee.x,
            top: marquee.y,
            width: marquee.w,
            height: marquee.h,
            background: 'rgb(24 97 255 / 0.14)',
          }}
        />
      )}
    </>
  )
}
