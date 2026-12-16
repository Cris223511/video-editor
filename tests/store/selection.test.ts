import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../src/store/useEditorStore'
import { S, crearAudio, crearClip, crearRegion, nuevoGesto, reiniciarStore, sembrarClips } from './utils'

beforeEach(reiniciarStore)

describe('selección', () => {
  it('seleccionar un clip suelta el resto de selecciones y la multiselección', () => {
    useEditorStore.setState({
      capaSeleccionada: 'x',
      capasSeleccionadas: ['x'],
      regionSeleccionada: 'r',
      impactoSeleccionado: 'i',
      bloquesSeleccionados: ['a', 'b'],
    })
    S().seleccionar('a')
    const s = S()
    expect(s.clipSeleccionado).toBe('a')
    expect(s.capaSeleccionada).toBeNull()
    expect(s.capasSeleccionadas).toEqual([])
    expect(s.regionSeleccionada).toBeNull()
    expect(s.impactoSeleccionado).toBeNull()
    expect(s.bloquesSeleccionados).toEqual([])
  })

  it('seleccionar un clip sale del modo recorte y cierra el recorte rápido', () => {
    useEditorStore.setState({ herramienta: 'recortar', categoriaClip: 'recortar', recorteRapido: true })
    S().seleccionar('a')
    expect(S().herramienta).toBe('proyecto')
    expect(S().categoriaClip).toBeNull()
    expect(S().recorteRapido).toBe(false)
  })

  it('limpiarSeleccion deja sin selección todo tipo de elemento', () => {
    useEditorStore.setState({
      clipSeleccionado: 'a',
      capaSeleccionada: 'c',
      capasSeleccionadas: ['c'],
      regionSeleccionada: 'r',
      impactoSeleccionado: 'i',
      bloquesSeleccionados: ['a'],
    })
    S().limpiarSeleccion()
    const s = S()
    expect([s.clipSeleccionado, s.capaSeleccionada, s.regionSeleccionada, s.impactoSeleccionado]).toEqual([null, null, null, null])
    expect(s.capasSeleccionadas).toEqual([])
    expect(s.bloquesSeleccionados).toEqual([])
  })

  it('seleccionarCapa en modo aditivo suma y quita del conjunto sin cambiar de panel', () => {
    S().agregarTexto()
    nuevoGesto()
    S().agregarCensura()
    const [a, b] = S().capas.map((c) => c.id)
    S().setHerramienta('proyecto')
    S().seleccionarCapa(a)
    expect(S().herramienta).toBe('texto')
    S().seleccionarCapa(b, true)
    expect(S().capasSeleccionadas).toEqual([a, b])
    expect(S().capaSeleccionada).toBe(b)
    expect(S().herramienta).toBe('texto')
    S().seleccionarCapa(b, true)
    expect(S().capasSeleccionadas).toEqual([a])
  })

  it('seleccionarCapa de un dibujo abre Dibujar en modo selección', () => {
    const id = S().agregarTrazo()
    S().setHerramienta('proyecto')
    S().seleccionarCapa(id)
    expect(S().herramienta).toBe('dibujar')
    expect(S().modoDibujo).toBe('seleccion')
  })

  it('seleccionarRegion abre la herramienta de audio y deshace la multiselección', () => {
    useEditorStore.setState({ bloquesSeleccionados: ['a', 'b'] })
    S().seleccionarRegion('r1')
    expect(S().regionSeleccionada).toBe('r1')
    expect(S().herramienta).toBe('audio')
    expect(S().bloquesSeleccionados).toEqual([])
  })
})

describe('bloques y grupos', () => {
  it('marcar un solo bloque equivale a seleccionarlo con un clic', () => {
    sembrarClips([crearClip('a', 0, 4)])
    S().marcarBloques(['a'])
    expect(S().clipSeleccionado).toBe('a')
    expect(S().bloquesSeleccionados).toEqual([])
  })

  it('marcar varios reemplaza la selección suelta por el conjunto', () => {
    sembrarClips([crearClip('a', 0, 4), crearClip('b', 4, 4)])
    useEditorStore.setState({ clipSeleccionado: 'a' })
    S().marcarBloques(['a', 'b'])
    expect(S().clipSeleccionado).toBeNull()
    expect(S().bloquesSeleccionados).toEqual(['a', 'b'])
  })

  it('alternarBloque marca y desmarca, y limpiarBloques lo vacía', () => {
    S().alternarBloque('a')
    S().alternarBloque('b')
    S().alternarBloque('a')
    expect(S().bloquesSeleccionados).toEqual(['b'])
    S().limpiarBloques()
    expect(S().bloquesSeleccionados).toEqual([])
  })

  it('agrupar necesita al menos dos bloques y asigna el primer color libre', () => {
    useEditorStore.setState({ bloquesSeleccionados: ['a'] })
    S().agrupar()
    expect(S().grupos).toHaveLength(0)

    useEditorStore.setState({ bloquesSeleccionados: ['a', 'b'] })
    S().agrupar()
    useEditorStore.setState({ bloquesSeleccionados: ['c', 'd'] })
    S().agrupar()
    const g = S().grupos
    expect(g).toHaveLength(2)
    expect(g[0].miembros).toEqual(['a', 'b'])
    expect(g[0].color).not.toBe(g[1].color)
    expect(S().grupoDe('c')).toBe(g[1])
    expect(S().grupoDe('z')).toBeNull()
  })

  it('un bloque que pasa a otro grupo sale del anterior y el que queda con uno se disuelve', () => {
    useEditorStore.setState({ bloquesSeleccionados: ['a', 'b'] })
    S().agrupar()
    useEditorStore.setState({ bloquesSeleccionados: ['b', 'c'] })
    S().agrupar()
    expect(S().grupos).toHaveLength(1)
    expect(S().grupos[0].miembros).toEqual(['b', 'c'])
  })

  it('desagrupar y cambiar el color de un grupo', () => {
    useEditorStore.setState({ bloquesSeleccionados: ['a', 'b'] })
    S().agrupar()
    const id = S().grupos[0].id
    S().setColorGrupo(id, '#123456')
    expect(S().grupos[0].color).toBe('#123456')
    S().desagrupar(id)
    expect(S().grupos).toEqual([])
  })

  it('moverBloques desplaza el conjunto sin dejar que el de más a la izquierda baje de cero', () => {
    sembrarClips([crearClip('a', 2, 3), crearClip('b', 8, 3)])
    S().moverBloques(['a', 'b'], -5)
    expect(S().pista.clips.map((c) => c.inicio)).toEqual([0, 6])
    S().moverBloques(['a', 'b'], 4)
    expect(S().pista.clips.map((c) => c.inicio)).toEqual([4, 10])
  })

  it('moverBloquesDesde parte de los orígenes y no acumula entre fotogramas', () => {
    sembrarClips([crearClip('a', 2, 3), crearClip('b', 8, 3)])
    const origenes = { a: 2, b: 8 }
    S().moverBloquesDesde(['a', 'b'], 1, origenes)
    S().moverBloquesDesde(['a', 'b'], 1, origenes)
    expect(S().pista.clips.map((c) => c.inicio)).toEqual([3, 9])
  })

  it('moverBloquesDesde se frena contra un bloque ajeno del mismo carril', () => {
    sembrarClips([crearClip('a', 0, 3), crearClip('ajeno', 5, 3)])
    S().moverBloquesDesde(['a'], 10, { a: 0 })
    expect(S().pista.clips.find((c) => c.id === 'a')!.inicio).toBe(2)
  })

  it('quitarBloques borra de cualquier tipo, el audio vinculado y las filas vacías', () => {
    sembrarClips([crearClip('a', 0, 3, 0), crearClip('b', 0, 3, 1)], {
      audios: [crearAudio('x', 0, 3, 0, { vinculadoA: 'b' }), crearAudio('y', 0, 3, 1)],
      audioRegiones: [crearRegion('r', 0, 2, 0)],
      nivelesAudio: 2,
      bloquesSeleccionados: ['b', 'r'],
    })
    S().quitarBloques(['b', 'r'])
    const s = S()
    expect(s.pista.clips.map((c) => c.id)).toEqual(['a'])
    expect(s.audios.map((a) => a.id)).toEqual(['y'])
    expect(s.audioRegiones).toEqual([])
    expect(s.numPistas).toBe(1)
    expect(s.nivelesAudio).toBe(1)
    expect(s.audios[0].nivel).toBe(0)
    expect(s.bloquesSeleccionados).toEqual([])
  })
})

describe('portapapeles', () => {
  it('copiar y pegar un clip lo deja en el cabezal con ids nuevos para sus efectos', () => {
    sembrarClips([crearClip('a', 0, 4, 0, { efectos: [{ id: 'e1', tipo: 'filtro', filtro: 'blur', intensidad: 5 }] })])
    useEditorStore.setState({ clipSeleccionado: 'a', playhead: 7 })
    S().copiar()
    expect(S().portapapeles?.tipo).toBe('clip')
    S().pegar()
    const s = S()
    expect(s.pista.clips).toHaveLength(2)
    const copia = s.pista.clips[1]
    expect(copia.id).not.toBe('a')
    expect(copia.inicio).toBe(7)
    expect(copia.efectos[0].id).not.toBe('e1')
    expect(s.clipSeleccionado).toBe(copia.id)
  })

  it('pegar un impacto lo coloca pegado al final del copiado', () => {
    S().agregarImpacto(2, 'zoom')
    const id = S().impactos[0].id
    S().copiar()
    expect(S().portapapeles?.tipo).toBe('impacto')
    nuevoGesto()
    S().pegar()
    const [orig, nuevo] = S().impactos
    expect(orig.id).toBe(id)
    expect(nuevo.t).toBe(orig.t + orig.duracion)
    expect(S().impactoSeleccionado).toBe(nuevo.id)
  })

  it('pegar con el portapapeles vacío no cambia nada', () => {
    S().pegar()
    expect(S().pista.clips).toHaveLength(0)
    expect(S().portapapeles).toBeNull()
  })
})
