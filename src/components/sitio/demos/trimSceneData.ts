// puntos fijos y recorrido del cursor de la escena de recorte. separados del
// componente porque son datos que no cambian entre fotogramas.

import { ACCION } from './sceneTiming'
import type { Punto } from './sceneMath'

// posición del corte y del cabezal al empezar, en porcentaje de la línea de tiempo
export const CORTE = 52
export const ORIGEN = 16

// el recorrido se lee de arriba abajo. se lleva el cabezal, se posa, se baja a la
// pista, se aparta el trozo, se devuelve y se sale. entre gesto y gesto hay un
// alto porque sin esa espera el puntero parecía huir de lo que acababa de tocar
export const RUTA_RECORTE: Punto[] = [
  { t: 0, x: ORIGEN, y: 30 },
  { t: 1.6, x: CORTE, y: 30 },
  { t: 2.1, x: CORTE, y: 30 },
  { t: 2.7, x: CORTE, y: 44 },
  { t: 4.2, x: CORTE + 9, y: 44 },
  { t: 4.8, x: CORTE + 9, y: 44 },
  { t: 6.3, x: CORTE, y: 44 },
  { t: 6.8, x: CORTE, y: 30 },
  { t: 8.1, x: CORTE, y: 30 },
  { t: ACCION, x: ORIGEN, y: 30 },
]
