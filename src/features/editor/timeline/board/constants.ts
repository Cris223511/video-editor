// medidas y utilidades compartidas por las piezas de la línea de tiempo. se juntan aquí para que la
// columna de cabeceras y las filas de la derecha lean los mismos números y no se descuadren
// entre archivos distintos

export const MIN = 0.1
// hueco entre la columna de cabeceras y las filas (gap-2), en píxeles. junto con
// el ancho de la columna (ajustable, vive en el store) se resta del ancho visible
// para saber cuánto espacio real les queda a las filas y llenarlo sin franjas muertas
export const HUECO_COLUMNAS = 12
// alto de la regla de tiempo, replicado en la columna de cabeceras para que las
// filas de ambas columnas queden a la misma altura
export const ALTO_REGLA = 29
// separación vertical entre secciones (el hueco que despega el carril de texto
// del bloque de video y el de audio del de texto). se aplica idéntica en la
// columna de cabeceras y en las filas del lado derecho para que no se
// desalineen. el hueco entre niveles de video vive en HUECO_PISTA
export const SEP_SECCION = 12
// alto de cada fila de los carriles de texto y de audio, y el hueco entre filas
// de un mismo carril. la cabecera de la columna izquierda se dibuja a la altura
// total de su bloque de filas para que ambas columnas cuadren
export const GAP_FILAS = 4

// alto total que ocupa un carril con varias filas: la suma de las filas más los
// huecos que quedan entre ellas
export function altoCarril(filas: number, altoFila: number): number {
  return filas * altoFila + Math.max(0, filas - 1) * GAP_FILAS
}

// transición del deslizamiento de las filas al reordenarlas: corta y con una
// curva de salida suave, para que una pista que cambia de sitio se vea resbalar
// hasta su nueva posición en vez de saltar de golpe
export const DESLIZA = { duration: 0.24, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] }

// espacios vacíos entre clips consecutivos de un mismo nivel, incluido el que
// pueda quedar antes del primero
export function calcularHuecos(clips: { inicio: number; duracion: number }[]) {
  const ordenados = [...clips].sort((a, b) => a.inicio - b.inicio)
  const resultado: { desde: number; hasta: number }[] = []
  let cursor = 0
  for (const c of ordenados) {
    if (c.inicio > cursor + 0.02) resultado.push({ desde: cursor, hasta: c.inicio })
    cursor = Math.max(cursor, c.inicio + c.duracion)
  }
  return resultado
}
