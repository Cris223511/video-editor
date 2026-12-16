// cálculos del paisaje de la escena de censura. separados del componente porque
// no dependen de ningún estado y así la escena queda solo con lo que dibuja.

import {
  CIELO_BASE,
  CIELO_TOP,
  CIMA_CERCA,
  CIMA_LEJOS,
  MONTE_CERCA,
  MONTE_LEJOS,
  SOL_POS,
} from './landscapeData'

// alto del perfil en la posición horizontal u (0 a 1), interpolando entre los
// vértices. debajo de esa altura (v mayor) empieza la montaña
export function alturaRidge(u: number, ridge: { x: number; y: number }[]) {
  for (let i = 0; i < ridge.length - 1; i++) {
    const a = ridge[i]
    const b = ridge[i + 1]
    if (u >= a.x && u <= b.x) return a.y + (b.y - a.y) * ((u - a.x) / (b.x - a.x || 1))
  }
  return ridge[ridge.length - 1].y
}

// convierte un perfil en la ruta de un polígono cerrado hasta el borde inferior,
// en coordenadas de 0 a 100 para un viewBox cómodo
export function siluetaPath(ridge: { x: number; y: number }[]) {
  const cima = ridge.map((p) => `L${(p.x * 100).toFixed(1)},${(p.y * 100).toFixed(1)}`).join(' ')
  return `M0,100 ${cima} L100,100 Z`
}

// color del fondo en un punto, en coordenadas propias del video (0 a 1). es la
// misma composición que se pinta detrás, con cielo, sol y las dos cordilleras. de
// aquí sale el mosaico, así que el pixelado tapa el paisaje de verdad en lugar
// de inventarse unos colores que no pegan con la escena
export const colorFondo = (u: number, v: number) => {
  // cielo con degradado vertical del azul hondo de arriba al azul claro del horizonte
  let r = CIELO_TOP[0] + (CIELO_BASE[0] - CIELO_TOP[0]) * v
  let g = CIELO_TOP[1] + (CIELO_BASE[1] - CIELO_TOP[1]) * v
  let b = CIELO_TOP[2] + (CIELO_BASE[2] - CIELO_TOP[2]) * v
  // el sol y su halo cálido, que se funde con el cielo. la v va algo comprimida
  // para que el resplandor no quede aplastado en una franja
  const dSol = Math.hypot(u - SOL_POS.x, (v - SOL_POS.y) * 1.2)
  if (dSol < 0.24) {
    const k = (1 - dSol / 0.24) ** 2
    r += (255 - r) * k * 0.92
    g += (243 - g) * k * 0.92
    b += (206 - b) * k * 0.92
  }
  // cordillera lejana, más clara por la bruma, que tapa el cielo donde asoma
  if (v >= alturaRidge(u, CIMA_LEJOS)) {
    r = MONTE_LEJOS[0]
    g = MONTE_LEJOS[1]
    b = MONTE_LEJOS[2]
  }
  // cordillera cercana, la silueta oscura de delante, con un leve oscurecido
  // hacia la base que le da algo de volumen a la ladera
  const baseCerca = alturaRidge(u, CIMA_CERCA)
  if (v >= baseCerca) {
    const s = 1 - Math.min(1, (v - baseCerca) * 0.8) * 0.3
    r = MONTE_CERCA[0] * s
    g = MONTE_CERCA[1] * s
    b = MONTE_CERCA[2] * s
  }
  return `rgb(${Math.round(Math.min(255, Math.max(0, r)))} ${Math.round(Math.min(255, Math.max(0, g)))} ${Math.round(Math.min(255, Math.max(0, b)))})`
}
