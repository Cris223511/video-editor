// criterios que clasifican una transición según cómo se pinta. los comparten el visor, la opacidad de
// los clips y los lienzos de dibujo, así que viven en un módulo propio en vez de repetirse

import { buscarTransicion } from '../../../lib/transiciones/catalogo'

// una disolución (técnica de opacidad) se centra en el corte y se pinta con la opacidad de
// los propios elementos del DOM. las demás transiciones entre dos clips, tanto las geométricas
// (barridos, puertas, empujes, escalas) como las de velo global (negro, flash, desenfoque),
// también se centran, pero se pintan en el canvas con el motor compartido. y cualquier
// transición real (no el corte) hace que corran los dos clips a la vez durante el cruce
export const esDisolucion = (tipo: string) => buscarTransicion(tipo).tecnica === 'opacidad'
export const esGeometrica = (tipo: string) => {
  const t = buscarTransicion(tipo).tecnica
  return t !== 'corte' && t !== 'opacidad'
}
export const esTransicionReal = (tipo: string) => tipo !== 'ninguna' && tipo !== 'corte'
