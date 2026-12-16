import { clipEnTiempo } from '../timeline/clips'
import { anterior, posterior, cruceCentradoEn } from '../transitions/paint'
import { Clip } from '../../types/timeline'

// con cuánta antelación se abre el decodificador del clip vecino de una transición, para que ya esté
// colocado en su cuadro cuando el cruce empieza
const ANTELACION_VECINO = 0.5

const hayTransicion = (tipo: string) => tipo !== 'ninguna' && tipo !== 'corte'

// los clips cuyos cuadros hacen falta para componer el instante `t`. es el que se ve y, solo mientras
// dura una transición, el vecino contra el que se mezcla. abrir un decodificador por cada vecino en todo
// momento gastaba decodificadores de sobra, y varios equipos solo dejan abrir uno o dos a la vez
export function clipsNecesarios(clips: Clip[], t: number, ocultas: Set<number>): Clip[] {
  const lista = new Map<string, Clip>()
  const activo = clipEnTiempo(clips, t, ocultas)
  if (activo) {
    lista.set(activo.id, activo)
    const ent = activo.transicion
    if (ent && hayTransicion(ent.tipo) && t < activo.inicio + ent.duracion + ANTELACION_VECINO) {
      const a = anterior(activo, clips)
      if (a) lista.set(a.id, a)
    }
    const sal = activo.transicionSalida
    if (sal && hayTransicion(sal.tipo) && t > activo.inicio + activo.duracion - sal.duracion - ANTELACION_VECINO) {
      const p = posterior(activo, clips)
      if (p) lista.set(p.id, p)
    }
  }
  // las disoluciones centradas en el corte mezclan los dos clips desde antes de que el segundo empiece
  for (const dt of [0, ANTELACION_VECINO]) {
    const cruce = cruceCentradoEn(clips, t + dt, hayTransicion)
    if (cruce) {
      lista.set(cruce.entra.id, cruce.entra)
      lista.set(cruce.sale.id, cruce.sale)
    }
  }
  return [...lista.values()]
}
