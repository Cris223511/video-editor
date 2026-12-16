// funciones puras de tiempo y movimiento que usan las escenas de características.
// están fuera de los componentes para que ninguna escena dependa de otra y para
// poder probarlas sin montar nada en pantalla.

import { ACCION, REGRESO, RETIRO } from './sceneTiming'

// interpolación suave de ida y vuelta, la que usan varias escenas para moverse
// sin que se note el salto al cerrar el bucle
export function vaiven(t: number, periodo = ACCION) {
  return 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / periodo)
}

// aceleración y frenada, el perfil con el que se mueve todo lo que arrastra el
// cursor. sin esto los desplazamientos salen mecánicos
export function suave(f: number) {
  const x = Math.min(1, Math.max(0, f))
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

export type Punto = { t: number; x: number; y: number }

// dado el instante, dice en qué parte de su recorrido va el cursor. las rutas
// empiezan y acaban en el mismo sitio, condición para que la vuelta enlace
export function enRuta(t: number, ruta: Punto[]) {
  for (let i = 0; i < ruta.length - 1; i++) {
    const a = ruta[i]
    const b = ruta[i + 1]
    if (t >= a.t && t <= b.t) {
      const f = suave((t - a.t) / (b.t - a.t || 1))
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
    }
  }
  const fin = ruta[ruta.length - 1]
  return { x: fin.x, y: fin.y }
}

// opacidad del puntero a lo largo de la vuelta. se enciende al empezar y se
// apaga antes del final, que es lo que esconde el regreso al punto de partida
export function opacidadCursor(t: number) {
  if (t >= RETIRO) return Math.max(0, 1 - (t - RETIRO) / 0.45)
  if (t < REGRESO) return t / REGRESO
  return 1
}
