// opacidad de cada video del visor según las transiciones. es una función pura del estado del cabezal,
// así se puede razonar aparte del resto del render

import { Clip } from '../../../types/timeline'
import { anterior, CruceCentrado } from '../../../lib/transiciones/pintar'
import { buscarTransicion } from '../../../lib/transiciones/catalogo'
import { esDisolucion } from './transitionKinds'

  // opacidad de cada video teniendo en cuenta las transiciones: el clip activo
  // entra con su transición (fundido a negro o desvanecido con el anterior), y
  // el clip anterior se mantiene visible mientras dura un desvanecido
export function opacidadDe(
  clip: Clip,
  {
    cruce,
    idMostrado,
    activo,
    clipsOrdenados,
    phVista,
  }: {
    cruce: CruceCentrado | null
    idMostrado: string | null
    activo: Clip | null
    clipsOrdenados: Clip[]
    phVista: number
  },
): number {
  // en un cruce centrado, el que entra se funde por encima (0 a 1) y el que sale se
  // mantiene entero por debajo; así el resultado es p·entra + (1−p)·sale, sin bajón
  if (cruce) {
    if (clip.id === cruce.entra.id) return cruce.p
    if (clip.id === cruce.sale.id) return 1
  }
  // el video del clip nuevo aún no tiene cuadro: se mantiene opaco el anterior retenido y el
  // activo se deja invisible hasta que confirme, para que el corte no pase por un negro
  if (idMostrado && activo && idMostrado !== activo.id) {
    if (clip.id === idMostrado) return 1
    if (clip.id === activo.id) return 0
  }
  if (activo && clip.id === activo.id) {
    let op = 1
    const t = clip.transicion
    // una disolución entre dos clips ya la resuelve el cruce centrado de arriba dentro de
    // su ventana; fuera de ella el clip va entero, así que aquí no se le vuelve a aplicar
    // el fundido de entrada (si no, se sumaba un segundo fundido y quedaba a medias)
    const esCruceCentrado = esDisolucion(t.tipo) && !!anterior(clip, clipsOrdenados)
    // solo el fundido por opacidad rebaja el propio video; las transiciones que se
    // pintan encima de toda la composición (negro, desenfoque, flash...) dejan el
    // video como está y su velo o desenfoque se aplica aparte, sobre todo el lienzo
    if (t.tipo !== 'ninguna' && buscarTransicion(t.tipo).tecnica === 'opacidad' && !esCruceCentrado) {
      const entrado = phVista - clip.inicio
      if (entrado < t.duracion) op = Math.min(op, Math.max(0, entrado / t.duracion))
    }
    // NOTA: se quitó un resto viejo que, cuando el clip SIGUIENTE tenía un fundido a negro,
    // bajaba la opacidad de este clip (el que sale) desde corte − duración. eso oscurecía el
    // plano ANTES de que empezara la ventana centrada del cruce (el canvas aún no está, así que
    // el video semitransparente dejaba ver el negro de fondo), y luego, al entrar la ventana, el
    // canvas lo volvía a pintar opaco y se "aclaraba". ahora el fundido a negro entre dos clips
    // lo lleva ENTERO el cruce centrado, así que aquí el video del que sale se queda opaco
    return op
  }
  // el fundido del plano anterior también lo maneja ya el cruce centrado (lo deja entero
  // dentro de la ventana y en cero fuera), así que este camino viejo solo queda para un
  // 'desvanecer' que abra contra el fondo, sin plano anterior pegado
  if (activo && activo.transicion.tipo === 'desvanecer' && !anterior(activo, clipsOrdenados)) {
    const idxAct = clipsOrdenados.findIndex((c) => c.id === activo.id)
    const anterior = idxAct > 0 ? clipsOrdenados[idxAct - 1] : null
    if (anterior && anterior.id === clip.id) {
      const entrado = phVista - activo.inicio
      if (entrado < activo.transicion.duracion) {
        return Math.max(0, 1 - entrado / activo.transicion.duracion)
      }
    }
  }
  return 0
}
