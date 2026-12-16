// herramientas y guion del cursor de la escena de texto y figuras. se guardan
// aparte para que el componente solo calcule el estado de cada instante.

import { Circle, Image as IconoImagen, Square, Type } from 'lucide-react'
import { ACCION } from './sceneTiming'
import type { Punto } from './sceneMath'

export const HERRAMIENTAS_TEXTO = [Type, Square, Circle, IconoImagen]

// los cuatro botones del panel, medidos sobre la escena ya montada. antes las
// coordenadas iban a ojo y el puntero pasaba de largo por debajo del último,
// de modo que la herramienta de imagen se encendía sin que nadie la tocara
export const BOTON = [28.9, 37, 45.1, 53.2]

// el guion del cursor. por cada elemento va al botón que le toca, se queda un
// momento encima (ese alto es lo que se lee como clic) y solo entonces baja al
// lienzo a soltar lo que ha cogido. los cuatro botones se visitan de verdad.
//
// los sitios donde caen los elementos están elegidos por cercanía al panel, no
// por estética. midiendo el recorrido, los viajes de un extremo a otro salían
// a más del doble de velocidad que el resto y eran los que hacían que la
// escena pareciera atropellada. con las paradas más juntas, cada tramo cabe en
// su tiempo sin correr. el puntero además arranca donde acabará, así que no
// hay viaje de vuelta que disimular
export const RUTA_TEXTO: Punto[] = [
  { t: 0, x: 26, y: 32 },
  { t: 0.25, x: 26, y: 32 },
  { t: 0.57, x: 8, y: BOTON[0] },
  { t: 0.92, x: 8, y: BOTON[0] },
  { t: 1.58, x: 40, y: 50 },
  { t: 1.88, x: 40, y: 50 },
  { t: 2.48, x: 8, y: BOTON[1] },
  { t: 2.83, x: 8, y: BOTON[1] },
  { t: 3.51, x: 46, y: 26 },
  { t: 4.36, x: 66, y: 42 },
  { t: 4.61, x: 66, y: 42 },
  { t: 5.61, x: 8, y: BOTON[2] },
  { t: 5.96, x: 8, y: BOTON[2] },
  { t: 6.85, x: 56, y: 64 },
  { t: 7.15, x: 56, y: 64 },
  { t: 8.0, x: 8, y: BOTON[3] },
  { t: 8.35, x: 8, y: BOTON[3] },
  { t: 8.83, x: 26, y: 32 },
  { t: ACCION, x: 26, y: 32 },
]
