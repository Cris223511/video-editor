// lienzos que se apilan sobre los videos: transición, censura, texturas animadas y los dos de
// impactos. cada uno lo dibuja su propio hook, aquí solo se montan en el orden que importa

import { RefObject } from 'react'

interface Props {
  conLienzo: boolean
  transRef: RefObject<HTMLCanvasElement | null>
  censuraCanvasRef: RefObject<HTMLCanvasElement | null>
  animCanvasRef: RefObject<HTMLCanvasElement | null>
  contornoCanvasRef: RefObject<HTMLCanvasElement | null>
  manchasCanvasRef: RefObject<HTMLCanvasElement | null>
}

export default function LayerCanvases({
  conLienzo,
  transRef,
  censuraCanvasRef,
  animCanvasRef,
  contornoCanvasRef,
  manchasCanvasRef,
}: Props) {
  return (
    <>
      {conLienzo && (
        <canvas
          ref={transRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}
      <canvas
        ref={censuraCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {/* texturas animadas del clip (grano, cine viejo, vhs, destellos), encima
          del video */}
      <canvas
        ref={animCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {/* líneas de neón del impacto de contorno, por encima de todo lo demás */}
      <canvas
        ref={contornoCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {/* manchas del impacto de inversión: el modo diferencia hace que sus blobs
          inviertan el color de todo lo que tienen debajo */}
      <canvas
        ref={manchasCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ mixBlendMode: 'difference' }}
      />
    </>
  )
}
