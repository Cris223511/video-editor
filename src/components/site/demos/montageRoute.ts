// recorrido del cursor de la demostración de montaje y la función que dice dónde
// está en cada instante. se separó porque es lo más delicado del guion y conviene
// poder ajustar los tiempos sin tocar ningún panel.

import { ACCION } from './montageTiming'
import { HERRAMIENTA_TEXTO, MEDIOS } from './montageData'

// el recorrido del cursor. la gracia está en que cada archivo se recoge de su
// cajita. primero el puntero viaja hasta ella, se queda quieto un instante
// (ese reposo es el "clic") y solo después baja arrastrando hasta la pista.
// luego tira del borde de un clip y acaba volviendo al punto de partida, que es
// lo que permite encadenar el bucle sin que se note el corte
// el tiempo de cada tramo sale de lo que mide el tramo, no de repartir la vuelta
// a partes iguales. midiendo el recorrido se veía que los regresos al panel, que
// cruzan la escena entera, iban al doble de velocidad que el resto y eran los
// que daban la sensación de prisa. ahora los viajes largos duran más de un
// segundo y ninguno pasa de unos ciento veinte por ciento de escena por segundo
export const RUTA = [
  { t: 0, x: 50, y: 40 },
  { t: 0.56, x: MEDIOS[0].x, y: MEDIOS[0].y },
  { t: 0.96, x: MEDIOS[0].x, y: MEDIOS[0].y },
  { t: 1.86, x: 20, y: 74 },
  { t: 2.31, x: MEDIOS[1].x, y: MEDIOS[1].y },
  { t: 2.66, x: MEDIOS[1].x, y: MEDIOS[1].y },
  { t: 3.66, x: 63, y: 74 },
  { t: 4.48, x: MEDIOS[2].x, y: MEDIOS[2].y },
  { t: 4.83, x: MEDIOS[2].x, y: MEDIOS[2].y },
  { t: 5.68, x: 43, y: 84 },
  { t: 6.13, x: 36, y: 74 },
  { t: 7.03, x: 44, y: 74 },
  { t: 7.23, x: 44, y: 74 },
  { t: 8.33, x: HERRAMIENTA_TEXTO.x, y: HERRAMIENTA_TEXTO.y },
  { t: 8.73, x: HERRAMIENTA_TEXTO.x, y: HERRAMIENTA_TEXTO.y },
  { t: 9.88, x: 62, y: 46 },
  { t: ACCION, x: 46, y: 56 },
]

export function posicion(t: number) {
  for (let i = 0; i < RUTA.length - 1; i++) {
    const a = RUTA[i]
    const b = RUTA[i + 1]
    if (t >= a.t && t <= b.t) {
      const f = (t - a.t) / (b.t - a.t || 1)
      const s = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2
      return { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }
    }
  }
  return RUTA[RUTA.length - 1]
}
