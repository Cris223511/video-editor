// dice si el tramo [ini, ini+dur) pisa a alguno de los otros bloques de la lista
// (que ya vienen filtrados a la misma fila). con esto se impide que dos clips o dos
// audios queden uno encima de otro en un mismo nivel; los overlays (texto, figuras,
// imágenes, dibujos) sí pueden solaparse y no pasan por aquí
export function pisaAlguno(otros: { inicio: number; duracion: number }[], ini: number, dur: number): boolean {
  return otros.some((o) => ini < o.inicio + o.duracion && ini + dur > o.inicio)
}

// recoloca un inicio para que su tramo no pise a los vecinos de su fila: si cae
// encima de uno, se pega a su borde por el lado desde el que llega, de modo que los
// bloques quedan juntos pero nunca superpuestos. si el hueco no da, devuelve null
export function inicioSinSolape(
  otros: { inicio: number; duracion: number }[],
  deseado: number,
  dur: number,
  inicioActual: number,
): number | null {
  let ini = Math.max(0, deseado)
  if (!pisaAlguno(otros, ini, dur)) return ini
  const haciaDerecha = deseado >= inicioActual
  const vecino = otros.find((o) => ini < o.inicio + o.duracion && ini + dur > o.inicio)
  if (vecino) ini = Math.max(0, haciaDerecha ? vecino.inicio - dur : vecino.inicio + vecino.duracion)
  return pisaAlguno(otros, ini, dur) ? null : ini
}

// busca el sitio libre más cercano a `deseado` donde un tramo de `dur` no pise a
// ninguno de `otros`. si el punto deseado ya está despejado se queda ahí; si no,
// prueba pegarse al borde de cada vecino (justo antes o justo después) y se queda
// con el hueco más próximo. como el carril no termina por la derecha siempre hay uno
// tras el último bloque, así que subir un bloque que asomaba por debajo de otro lo
// encaja al lado en lugar de dejarlo trabado
export function huecoMasCercano(otros: { inicio: number; duracion: number }[], deseado: number, dur: number): number {
  const d = Math.max(0, deseado)
  if (!pisaAlguno(otros, d, dur)) return d
  const candidatos = [0]
  for (const o of otros) {
    candidatos.push(o.inicio + o.duracion)
    candidatos.push(o.inicio - dur)
  }
  let mejor = d
  let mejorDist = Infinity
  for (const c of candidatos) {
    const x = Math.max(0, c)
    if (!pisaAlguno(otros, x, dur)) {
      const dist = Math.abs(x - deseado)
      if (dist < mejorDist) {
        mejorDist = dist
        mejor = x
      }
    }
  }
  return mejor
}
