import { describe, expect, it } from 'vitest'
import { clipsNecesarios } from '../src/lib/export/neededClips'
import type { Clip } from '../src/types/timeline'

// clip mínimo en la pista 0; solo importan la posición, el largo y las transiciones
function clip(id: string, inicio: number, duracion: number, extra: Partial<Clip> = {}): Clip {
  return {
    id,
    assetId: 'a-' + id,
    inicio,
    pista: 0,
    duracion,
    recorteInicio: 0,
    duracionFuente: duracion,
    velocidad: 1,
    transicion: { tipo: 'ninguna', duracion: 0 },
    ...extra,
  } as Clip
}

const ids = (cs: Clip[]) => cs.map((c) => c.id).sort()
const sinOcultas = new Set<number>()

describe('clips que hacen falta para cada cuadro', () => {
  it('con cortes secos solo hace falta el clip que se ve', () => {
    const clips = [clip('a', 0, 10), clip('b', 10, 10), clip('c', 20, 10)]
    expect(ids(clipsNecesarios(clips, 5, sinOcultas))).toEqual(['a'])
    expect(ids(clipsNecesarios(clips, 15, sinOcultas))).toEqual(['b'])
    expect(ids(clipsNecesarios(clips, 25, sinOcultas))).toEqual(['c'])
  })

  it('devuelve vacío cuando no hay clip a la vista', () => {
    expect(clipsNecesarios([clip('a', 5, 5)], 1, sinOcultas)).toEqual([])
  })

  it('el clip que entra con transición pide al anterior solo mientras dura la entrada', () => {
    const clips = [clip('a', 0, 10), clip('b', 10, 10, { transicion: { tipo: 'fundir', duracion: 1 } })]
    // dentro de la entrada (y su antelación) hacen falta los dos
    expect(ids(clipsNecesarios(clips, 10.5, sinOcultas))).toEqual(['a', 'b'])
    // ya bien pasada la entrada, el anterior sobra
    expect(ids(clipsNecesarios(clips, 15, sinOcultas))).toEqual(['b'])
  })

  it('el clip con transición de salida pide al siguiente solo hacia el final', () => {
    const clips = [clip('a', 0, 10, { transicionSalida: { tipo: 'fundir', duracion: 1 } }), clip('b', 10, 10)]
    expect(ids(clipsNecesarios(clips, 5, sinOcultas))).toEqual(['a'])
    expect(ids(clipsNecesarios(clips, 9.7, sinOcultas))).toEqual(['a', 'b'])
  })

  it('una transición de tipo corte no pide vecinos', () => {
    const clips = [clip('a', 0, 10), clip('b', 10, 10, { transicion: { tipo: 'corte', duracion: 1 } })]
    expect(ids(clipsNecesarios(clips, 10.2, sinOcultas))).toEqual(['b'])
  })

  it('los clips de un nivel oculto no cuentan', () => {
    const clips = [clip('a', 0, 10), clip('b', 0, 10, { pista: 1 })]
    expect(ids(clipsNecesarios(clips, 5, sinOcultas))).toEqual(['b'])
    expect(ids(clipsNecesarios(clips, 5, new Set([1])))).toEqual(['a'])
  })
})
