import { PistaMeta } from '../../types/timeline'
import { Capa } from '../../types/layers'
import { PX_MIN, PX_MAX } from './constants'

// escala en píxeles por segundo que hace caber toda la duración dentro del ancho
// útil de la pista, dejando un pequeño margen a la derecha para que el último
// clip no quede pegado al borde. devuelve null cuando aún no se conoce el ancho
// o no hay nada que encuadrar, y en ese caso el zoom se deja como estaba
export function zoomParaEncuadrar(total: number, anchoUtil: number): number | null {
  if (anchoUtil <= 0 || total <= 0) return null
  const px = (anchoUtil - 40) / total
  return Math.max(PX_MIN, Math.min(PX_MAX, px))
}

// a qué clips aplica un cambio de un clip. si hay VARIOS clips seleccionados en conjunto
// (bloquesSeleccionados) y el que se edita es uno de ellos, el cambio se aplica a TODO el
// conjunto, no solo al líder: así, con varios clips marcados, un efecto o una corrección de color
// caen sobre todos a la vez. si no hay conjunto de clips, o el editado no forma parte, es solo ese
export function clipsObjetivo(
  s: { pista: { clips: { id: string }[] }; bloquesSeleccionados: string[] },
  id: string,
): Set<string> {
  const enClips = new Set(s.pista.clips.map((c) => c.id))
  const conjunto = s.bloquesSeleccionados.filter((x) => enClips.has(x))
  if (conjunto.length > 1 && conjunto.includes(id)) return new Set(conjunto)
  return new Set([id])
}

// ancho y alto de una capa en fracción del lienzo, para poder alinearla por sus
// bordes. las de caja lo llevan directo; la imagen deduce su alto de la
// proporción si no se deformó a mano; el texto no guarda medidas, así que se le
// da una aproximación cómoda que basta para colocarlo
export function medidaCapa(c: Capa, aspecto: number): { w: number; h: number } {
  if (c.tipo === 'censura' || c.tipo === 'figura') return { w: c.anchoRel, h: c.altoRel }
  if (c.tipo === 'trazo') {
    // el dibujo no guarda medidas propias, así que se mide la caja que abarcan
    // sus trazos (relativos al centro) para poder alinearlo por sus bordes
    let min = Infinity
    let max = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const tr of c.trazos)
      for (const p of tr) {
        if (p.x < min) min = p.x
        if (p.x > max) max = p.x
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
      }
    if (min === Infinity) return { w: 0, h: 0 }
    return { w: max - min, h: maxY - minY }
  }
  if (c.tipo === 'imagen') {
    const w = c.anchoRel
    const h =
      c.altoRel ??
      (c.anchoNatural > 0 ? (c.anchoRel * aspecto * c.altoNatural) / c.anchoNatural : c.anchoRel)
    return { w, h }
  }
  return { w: 0.25, h: 0.12 }
}

export const entre01 = (v: number) => Math.max(0, Math.min(1, v))

// metadatos de partida para un nivel recién nacido: rótulo con su número y los
// tres interruptores en reposo
export const metaPista = (n: number): PistaMeta => ({
  id: crypto.randomUUID(),
  nombre: `Video ${n}`,
  silenciada: false,
  oculta: false,
  bloqueada: false,
})
