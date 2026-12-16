import { describe, expect, it } from 'vitest'
import { clipEnTiempo, duracionProyecto, duracionTotal, resolverSolapes } from '../src/lib/timeline/clips'
import type { Clip } from '../src/types/timeline'

// un clip mínimo para las pruebas. solo importan la posición, la pista, la duración y la transición
function clip(id: string, inicio: number, duracion: number, extra: Partial<Clip> = {}): Clip {
  return {
    id,
    assetId: 'a',
    inicio,
    pista: 0,
    duracion,
    recorteInicio: 0,
    duracionFuente: duracion,
    velocidad: 1,
    transicion: { tipo: 'ninguna', duracion: 0 },
    ...extra,
  } as unknown as Clip
}

const fundido = (duracion: number) => ({ tipo: 'fundido', duracion }) as unknown as Clip['transicion']

describe('resolverSolapes', () => {
  it('deja los clips como están cuando no hay transiciones', () => {
    const clips = [clip('a', 0, 5), clip('b', 5, 5)]
    expect(resolverSolapes(clips).map((c) => c.inicio)).toEqual([0, 5])
  })

  it('adelanta el clip que entra por la duración del cruce y arrastra a los siguientes', () => {
    const clips = [clip('a', 0, 5), clip('b', 5, 5, { transicion: fundido(1) }), clip('c', 10, 5)]
    expect(resolverSolapes(clips).map((c) => c.inicio)).toEqual([0, 4, 9])
  })

  it('no cuenta como cruce una transición con hueco delante', () => {
    const clips = [clip('a', 0, 5), clip('b', 7, 5, { transicion: fundido(1) })]
    expect(resolverSolapes(clips).map((c) => c.inicio)).toEqual([0, 7])
  })

  it('limita el cruce al 95 por ciento del clip más corto', () => {
    const clips = [clip('a', 0, 10), clip('b', 10, 1, { transicion: fundido(5) })]
    const [, b] = resolverSolapes(clips)
    expect(b.inicio).toBeCloseTo(10 - 0.95, 5)
  })

  it('ignora las transiciones de tipo corte y las de duración cero', () => {
    const clips = [
      clip('a', 0, 5),
      clip('b', 5, 5, { transicion: { tipo: 'corte', duracion: 1 } as unknown as Clip['transicion'] }),
      clip('c', 10, 5, { transicion: fundido(0) }),
    ]
    expect(resolverSolapes(clips).map((c) => c.inicio)).toEqual([0, 5, 10])
  })

  it('trata cada pista por separado', () => {
    const clips = [
      clip('a', 0, 5),
      clip('b', 5, 5, { transicion: fundido(1) }),
      clip('x', 0, 6, { pista: 1 }),
      clip('y', 6, 6, { pista: 1 }),
    ]
    const salida = resolverSolapes(clips)
    expect(salida.find((c) => c.id === 'b')!.inicio).toBe(4)
    expect(salida.find((c) => c.id === 'y')!.inicio).toBe(6)
  })

  it('no modifica los clips de entrada', () => {
    const clips = [clip('a', 0, 5), clip('b', 5, 5, { transicion: fundido(1) })]
    resolverSolapes(clips)
    expect(clips[1].inicio).toBe(5)
  })
})

describe('clipEnTiempo', () => {
  it('devuelve el clip que cubre el instante', () => {
    const clips = [clip('a', 0, 5), clip('b', 5, 5)]
    expect(clipEnTiempo(clips, 2)?.id).toBe('a')
    expect(clipEnTiempo(clips, 7)?.id).toBe('b')
  })

  it('en el corte exacto gana el clip que empieza', () => {
    const clips = [clip('a', 0, 5), clip('b', 5, 5)]
    expect(clipEnTiempo(clips, 5)?.id).toBe('b')
  })

  it('manda el nivel más alto cuando coinciden varios', () => {
    const clips = [clip('a', 0, 10), clip('b', 2, 4, { pista: 1 })]
    expect(clipEnTiempo(clips, 3)?.id).toBe('b')
    expect(clipEnTiempo(clips, 8)?.id).toBe('a')
  })

  it('salta los niveles ocultos y deja aflorar el de debajo', () => {
    const clips = [clip('a', 0, 10), clip('b', 2, 4, { pista: 1 })]
    expect(clipEnTiempo(clips, 3, new Set([1]))?.id).toBe('a')
  })

  it('devuelve null en un hueco y pasado el final', () => {
    const clips = [clip('a', 0, 2), clip('b', 4, 2)]
    expect(clipEnTiempo(clips, 3)).toBeNull()
    expect(clipEnTiempo(clips, 9)).toBeNull()
  })

  it('en el final exacto del último clip muestra su último fotograma', () => {
    expect(clipEnTiempo([clip('a', 0, 5)], 5)?.id).toBe('a')
  })
})

describe('duraciones', () => {
  it('la duración total es el final del clip que acaba más tarde', () => {
    expect(duracionTotal([clip('a', 0, 5), clip('b', 3, 10, { pista: 1 })])).toBe(13)
    expect(duracionTotal([])).toBe(0)
  })

  it('el proyecto cuenta también capas, audios y regiones de audio', () => {
    const clips = [clip('a', 0, 5)]
    expect(duracionProyecto(clips, [{ inicio: 4, duracion: 4 }])).toBe(8)
    expect(duracionProyecto(clips, [], [{ inicio: 2, duracion: 10 }])).toBe(12)
    expect(duracionProyecto(clips, [], [], [{ inicio: 20, duracion: 1 }])).toBe(21)
    expect(duracionProyecto([], [{ inicio: 0, duracion: 3 }])).toBe(3)
  })
})
