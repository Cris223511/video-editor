// tiradores laterales de recorte del clip. el gesto en sí lo maneja useClipTrim, aquí solo se
// dibujan y se avisa de qué borde se agarró
import { PointerEvent as ReactPointerEvent } from 'react'

interface Props {
  seleccionado: boolean
  iniciarRecorte: (e: ReactPointerEvent, lado: 'inicio' | 'fin') => void
}

export default function ClipTrimHandles({ seleccionado, iniciarRecorte }: Props) {
  return (
    <>
      <div
        onPointerDown={(e) => iniciarRecorte(e, 'inicio')}
        title="Recortar por el inicio (con Alt cambia la velocidad)"
        className={[
          'absolute left-0 top-0 h-full w-2 cursor-ew-resize bg-brand/80 transition-opacity',
          seleccionado ? 'opacity-100' : 'opacity-0 group-hover/bloque:opacity-100',
        ].join(' ')}
      />
      <div
        onPointerDown={(e) => iniciarRecorte(e, 'fin')}
        title="Recortar por el final (con Alt cambia la velocidad)"
        className={[
          'absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-brand/80 transition-opacity',
          seleccionado ? 'opacity-100' : 'opacity-0 group-hover/bloque:opacity-100',
        ].join(' ')}
      />
    </>
  )
}
