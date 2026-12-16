// alturas donde se pinta la guía de inserción de un nivel nuevo en cada carril. son cuentas
// puramente geométricas sobre los altos de las filas, por eso viven fuera del componente que las
// usa y reciben todo lo que necesitan como argumentos
import { RefObject } from 'react'
import { HUECO_PISTA } from '../ClipBlock'
import { ALTO_REGLA, GAP_FILAS } from './constants'

// altura, dentro del contenido de la pista, de la separación donde nacería el
// nivel nuevo. el índice va de 0 (una fila al ras del suelo) a numPistas (una
// por encima de todo). las filas se dibujan de la pista mayor a la menor, así
// que el borde inferior de la fila k, más medio hueco, cae justo en su ranura
export function yInsercion(
  k: number,
  filasRef: RefObject<HTMLDivElement | null>,
  numPistas: number,
  altosPista: number[],
): number {
  const base = filasRef.current?.offsetTop ?? ALTO_REGLA + 8
  if (k >= numPistas) return base - HUECO_PISTA / 2
  let arriba = 0
  for (let u = numPistas - 1; u > k; u--) arriba += altosPista[u] + HUECO_PISTA
  return base + arriba + altosPista[k] + HUECO_PISTA / 2
}

// altura de la guía de inserción de audio, relativa al contenedor de sus filas.
// el nivel 0 (que llega al arrastrar por debajo del carril) cae al pie de todo; el
// resto se sitúa en el hueco encima de la fila de ese nivel. las filas se dibujan
// del nivel mayor al menor, igual que en video
export function yInsercionAudio(k: number, altoFilaAudio: number, nivelesAudio: number): number {
  const paso = altoFilaAudio + GAP_FILAS
  if (k <= 0) return nivelesAudio * paso - GAP_FILAS / 2
  // separacionBajoCursor devuelve el nivel de arriba de la juntura (el mayor de
  // los dos). ese nivel se dibuja en la fila de índice nivelesAudio-1-k, y la
  // línea va en su borde inferior, o sea una fila más abajo de su borde superior
  return (nivelesAudio - k) * paso - GAP_FILAS / 2
}

// lo mismo para el carril de texto
export function yInsercionTexto(k: number, altoFilaTexto: number, nivelesTexto: number): number {
  const paso = altoFilaTexto + GAP_FILAS
  if (k <= 0) return nivelesTexto * paso - GAP_FILAS / 2
  return (nivelesTexto - k) * paso - GAP_FILAS / 2
}
