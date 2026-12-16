import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../src/store/useEditorStore'
import { S, crearAudio, crearClip, crearRegion, nuevoGesto, reiniciarStore, sembrarClips } from './utils'

beforeEach(reiniciarStore)

describe('pistas de video', () => {
  it('agregar una pista suma altura y metadatos, con tope de seis', () => {
    for (let i = 0; i < 8; i++) {
      S().agregarPista()
      nuevoGesto()
    }
    const s = S()
    expect(s.numPistas).toBe(6)
    expect(s.altosPista).toHaveLength(6)
    expect(s.pistasMeta).toHaveLength(6)
    expect(s.pistasMeta[5].nombre).toBe('Video 6')
  })

  it('insertar una pista en medio sube lo de encima y mueve el clip pedido al nivel nuevo', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1), crearClip('c', 10, 4, 0)])
    S().insertarPistaEn(1, 'c')
    const clips = S().pista.clips
    expect(clips.find((c) => c.id === 'a')!.pista).toBe(0)
    expect(clips.find((c) => c.id === 'c')!.pista).toBe(1)
    expect(clips.find((c) => c.id === 'b')!.pista).toBe(2)
    expect(S().numPistas).toBe(3)
    expect(S().clipSeleccionado).toBe('c')
  })

  it('insertarPistasGrupo abre tantas pistas como filas abarca el grupo', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1)])
    S().insertarPistasGrupo(2, ['a', 'b'])
    const clips = S().pista.clips
    expect(S().numPistas).toBe(4)
    expect(clips.find((c) => c.id === 'a')!.pista).toBe(2)
    expect(clips.find((c) => c.id === 'b')!.pista).toBe(3)
  })

  it('quitar una pista se lleva sus clips y baja las de arriba', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1), crearClip('c', 0, 4, 2)])
    useEditorStore.setState({ clipSeleccionado: 'b' })
    S().quitarPista(1)
    const s = S()
    expect(s.pista.clips.map((c) => [c.id, c.pista])).toEqual([['a', 0], ['c', 1]])
    expect(s.numPistas).toBe(2)
    expect(s.clipSeleccionado).toBeNull()
  })

  it('nunca se quita la última pista', () => {
    S().quitarPista(0)
    expect(S().numPistas).toBe(1)
  })

  it('duplicar una pista copia sus clips encima con ids nuevos y rótulo de copia', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1)])
    S().duplicarPista(0)
    const s = S()
    expect(s.numPistas).toBe(3)
    expect(s.pistasMeta[1].nombre).toBe('Video 1 (copia)')
    const enUno = s.pista.clips.filter((c) => c.pista === 1)
    expect(enUno).toHaveLength(1)
    expect(enUno[0].id).not.toBe('a')
    expect(s.pista.clips.find((c) => c.id === 'b')!.pista).toBe(2)
  })

  it('reordenar una pista la intercambia con su vecina junto con alto y metadatos', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1)])
    S().setAltoPista(0, 100)
    const idMeta0 = S().pistasMeta[0].id
    S().reordenarPista(0, 'arriba')
    const s = S()
    expect(s.pista.clips.find((c) => c.id === 'a')!.pista).toBe(1)
    expect(s.pista.clips.find((c) => c.id === 'b')!.pista).toBe(0)
    expect(s.altosPista).toEqual([64, 100])
    expect(s.pistasMeta[1].id).toBe(idMeta0)
    // hacia abajo desde la pista 0 no hay a dónde ir
    nuevoGesto()
    S().reordenarPista(0, 'abajo')
    expect(S().pista.clips.find((c) => c.id === 'b')!.pista).toBe(0)
  })

  it('el alto de una pista se limita entre 40 y 160 y el nombre a 40 caracteres', () => {
    S().setAltoPista(0, 5)
    expect(S().altosPista[0]).toBe(40)
    S().setAltoPista(0, 999)
    expect(S().altosPista[0]).toBe(160)
    S().renombrarPista(0, 'x'.repeat(80))
    expect(S().pistasMeta[0].nombre).toHaveLength(40)
  })

  it('silenciar, ocultar y bloquear alternan solo la pista pedida', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1)])
    S().alternarSilencioPista(1)
    S().alternarOcultarPista(1)
    S().alternarBloquearPista(0)
    const m = S().pistasMeta
    expect([m[0].silenciada, m[0].oculta, m[0].bloqueada]).toEqual([false, false, true])
    expect([m[1].silenciada, m[1].oculta, m[1].bloqueada]).toEqual([true, true, false])
  })
})

describe('poda de niveles vacíos', () => {
  it('podarPistasVacias cierra las pistas sin contenido y recoloca clips y capas', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('c', 0, 4, 3)], { numPistas: 4, altosPista: [64, 70, 80, 90] })
    useEditorStore.setState({
      pistasMeta: S().pistasMeta.concat([1, 2].map((i) => ({ ...S().pistasMeta[0], id: 'extra' + i }))),
    })
    S().agregarFigura()
    // la figura nace en la pista 3, así que quedan ocupadas 0 y 3
    S().podarPistasVacias()
    const s = S()
    expect(s.numPistas).toBe(2)
    expect(s.altosPista).toEqual([64, 90])
    expect(s.pistasMeta).toHaveLength(2)
    expect(s.pista.clips.map((c) => c.pista)).toEqual([0, 1])
    expect((s.capas[0] as unknown as { nivel: number }).nivel).toBe(1)
  })

  it('podarPistasVacias no hace nada si todas las pistas tienen contenido', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1)])
    const antes = S().pista
    S().podarPistasVacias()
    expect(S().pista).toBe(antes)
  })

  it('podarNivelesAudioVacios deja filas contiguas y reasigna el nivel', () => {
    useEditorStore.setState({
      nivelesAudio: 4,
      audios: [crearAudio('x', 0, 3, 1)],
      audioRegiones: [crearRegion('r', 0, 2, 3)],
    })
    S().podarNivelesAudioVacios()
    const s = S()
    expect(s.nivelesAudio).toBe(2)
    expect(s.audios[0].nivel).toBe(0)
    expect(s.audioRegiones[0].nivel).toBe(1)
  })

  it('podarNivelesTextoVacios solo cuenta texto, dibujo y censura', () => {
    S().agregarTexto()
    useEditorStore.setState({ nivelesTexto: 3 })
    const id = S().capas[0].id
    S().moverCapaNivel(id, 2)
    expect(S().nivelesTexto).toBe(3)
    nuevoGesto()
    S().podarNivelesTextoVacios()
    expect(S().nivelesTexto).toBe(1)
    expect((S().capas[0] as unknown as { nivel: number }).nivel).toBe(0)
  })

  it('con una sola fila no hay nada que podar', () => {
    S().podarNivelesAudioVacios()
    S().podarNivelesTextoVacios()
    expect(S().nivelesAudio).toBe(1)
    expect(S().nivelesTexto).toBe(1)
  })
})

describe('carriles de texto y audio', () => {
  it('agregar filas tiene tope de seis', () => {
    for (let i = 0; i < 8; i++) {
      S().agregarNivelTexto()
      S().agregarNivelAudio()
      nuevoGesto()
    }
    expect(S().nivelesTexto).toBe(6)
    expect(S().nivelesAudio).toBe(6)
  })

  it('quitar una fila de audio borra su contenido y baja las de arriba', () => {
    useEditorStore.setState({
      nivelesAudio: 3,
      audios: [crearAudio('a0', 0, 2, 0), crearAudio('a1', 0, 2, 1), crearAudio('a2', 0, 2, 2)],
    })
    S().quitarNivelAudio(1)
    const s = S()
    expect(s.nivelesAudio).toBe(2)
    expect(s.audios.map((a) => [a.id, a.nivel])).toEqual([['a0', 0], ['a2', 1]])
  })

  it('intercambiar dos filas de audio permuta su contenido', () => {
    useEditorStore.setState({
      nivelesAudio: 2,
      audios: [crearAudio('a0', 0, 2, 0)],
      audioRegiones: [crearRegion('r1', 0, 2, 1)],
    })
    S().intercambiarNivelAudio(0, 1)
    expect(S().audios[0].nivel).toBe(1)
    expect(S().audioRegiones[0].nivel).toBe(0)
  })

  it('insertar un nivel de texto muda ahí la capa y sube las de encima', () => {
    S().agregarTexto()
    nuevoGesto()
    S().agregarTexto()
    const [a, b] = S().capas.map((c) => c.id)
    S().insertarNivelTexto(0, b)
    const s = S()
    expect(s.nivelesTexto).toBe(2)
    expect(s.capas.find((c) => c.id === b)).toMatchObject({ nivel: 0 })
    expect(s.capas.find((c) => c.id === a)).toMatchObject({ nivel: 1 })
  })

  it('mover un audio a una fila ocupada lo encaja en el hueco más cercano', () => {
    useEditorStore.setState({
      nivelesAudio: 2,
      audios: [crearAudio('a', 2, 4, 0), crearAudio('b', 0, 4, 1)],
    })
    S().moverAudioNivel('a', 1)
    expect(S().audios.find((a) => a.id === 'a')).toMatchObject({ nivel: 1, inicio: 4 })
  })

  it('mover una capa de texto a una fila alta hace crecer el carril', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().moverCapaNivel(id, 3)
    expect(S().nivelesTexto).toBe(4)
  })

  it('mover una figura la lleva a una pista de video dentro del rango existente', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1)])
    S().agregarFigura()
    const id = S().capas[0].id
    S().moverCapaNivel(id, 9)
    expect((S().capas[0] as unknown as { nivel: number }).nivel).toBe(1)
  })

  it('mover un carril intercambia su sitio con el vecino y respeta los extremos', () => {
    S().moverCarril('texto', -1)
    expect(S().ordenCarriles).toEqual(['video', 'texto', 'audio'])
    S().moverCarril('video', -1)
    expect(S().ordenCarriles).toEqual(['video', 'texto', 'audio'])
  })

  it('el alto de cada carril no baja de su valor de fábrica ni pasa de 120', () => {
    S().setAltoCarril('audio', 10)
    S().setAltoCarril('texto', 500)
    expect(S().altoFilaAudio).toBe(32)
    expect(S().altoFilaTexto).toBe(120)
    S().renombrarCarril('texto', 'y'.repeat(60))
    expect(S().nombreCarrilTexto).toHaveLength(40)
  })
})
