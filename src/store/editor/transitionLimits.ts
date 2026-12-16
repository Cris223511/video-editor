// duración mínima que le queda a una transición (o cero si no tiene ninguna puesta)
export const DURACION_MINIMA_TRANS = 0.1

function tieneTransicion(c: {
  transicion?: { tipo: string } | null
  transicionSalida?: { tipo: string } | null
}): boolean {
  return (
    (!!c.transicion && c.transicion.tipo !== 'ninguna') ||
    (!!c.transicionSalida && c.transicionSalida.tipo !== 'ninguna')
  )
}

// la duración mínima a la que puede encoger un clip o capa: la normal, salvo que
// tenga transiciones, en cuyo caso debe quedar sitio para que la de entrada y la de
// salida quepan sin pisarse (cada una como mínimo un cachito, y nunca más de la mitad)
export function duracionMinimaCon(
  c: { transicion?: { tipo: string } | null; transicionSalida?: { tipo: string } | null },
  minBase: number,
): number {
  return tieneTransicion(c) ? Math.max(minBase, 2 * DURACION_MINIMA_TRANS) : minBase
}

// achica las transiciones de entrada y salida para que quepan en la duración actual:
// cada una como mucho la mitad, así el inicio y el fin nunca se solapan en el medio.
// se usa al recortar, cuando el elemento queda más corto que su transición
export function limitarTransiciones<
  T extends {
    duracion: number
    transicion?: { tipo: string; duracion: number } | null
    transicionSalida?: { tipo: string; duracion: number } | null
  },
>(c: T): T {
  const max = c.duracion / 2
  let out = c
  if (c.transicion && c.transicion.tipo !== 'ninguna' && c.transicion.duracion > max) {
    out = { ...out, transicion: { ...c.transicion, duracion: Math.max(DURACION_MINIMA_TRANS, max) } }
  }
  if (c.transicionSalida && c.transicionSalida.tipo !== 'ninguna' && c.transicionSalida.duracion > max) {
    out = { ...out, transicionSalida: { ...c.transicionSalida, duracion: Math.max(DURACION_MINIMA_TRANS, max) } }
  }
  return out
}
