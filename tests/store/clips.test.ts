import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../src/store/useEditorStore'
import { S, crearAsset, crearAudio, crearClip, nuevoGesto, reiniciarStore, sembrarClips } from './utils'

beforeEach(reiniciarStore)

const clipDe = (id: string) => S().pista.clips.find((c) => c.id === id)!

describe('añadir medios', () => {
  it('el primer video queda al inicio, se selecciona y fija la resolución automática', () => {
    const asset = crearAsset({ duracion: 8, ancho: 1280, alto: 720 })
    S().agregarDesdeAsset(asset)
    const s = S()
    expect(s.pista.clips).toHaveLength(1)
    expect(s.pista.clips[0]).toMatchObject({ assetId: asset.id, inicio: 0, pista: 0, duracion: 8, velocidad: 1 })
    expect(s.clipSeleccionado).toBe(s.pista.clips[0].id)
    expect(s.resolucionAuto).toEqual({ ancho: 1280, alto: 720 })
    expect(s.resolucion).toEqual({ ancho: 1280, alto: 720 })
  })

  it('el segundo video aterriza al final del anterior y no cambia la resolución', () => {
    S().agregarDesdeAsset(crearAsset({ duracion: 8, ancho: 1280, alto: 720 }))
    nuevoGesto()
    S().agregarDesdeAsset(crearAsset({ duracion: 5, ancho: 640, alto: 360 }))
    const [a, b] = S().pista.clips
    expect(b.inicio).toBe(a.inicio + a.duracion)
    expect(S().resolucion).toEqual({ ancho: 1280, alto: 720 })
  })

  it('con el lienzo en manual el primer clip no toca la resolución elegida', () => {
    S().setLienzo(1080, 1920)
    nuevoGesto()
    S().agregarDesdeAsset(crearAsset({ ancho: 1280, alto: 720 }))
    expect(S().resolucion).toEqual({ ancho: 1080, alto: 1920 })
    expect(S().resolucionAuto).toEqual({ ancho: 1280, alto: 720 })
  })

  it('solo el primer clip encuadra el zoom al ancho medido', () => {
    useEditorStore.setState({ anchoTimeline: 1040 })
    S().agregarDesdeAsset(crearAsset({ duracion: 10 }))
    // (1040 - 40) / 10 segundos
    expect(S().pxPorSegundo).toBe(100)
    S().aplicarZoom(0.5)
    nuevoGesto()
    S().agregarDesdeAsset(crearAsset({ duracion: 10 }))
    expect(S().pxPorSegundo).toBe(50)
  })

  it('un audio va a la pista de sonido, uno detrás de otro en la misma fila', () => {
    S().agregarDesdeAsset(crearAsset({ clase: 'audio', duracion: 4, ancho: 0, alto: 0 }))
    nuevoGesto()
    S().agregarDesdeAsset(crearAsset({ clase: 'audio', duracion: 6, ancho: 0, alto: 0 }))
    const s = S()
    expect(s.pista.clips).toHaveLength(0)
    expect(s.audios.map((a) => [a.inicio, a.duracion, a.nivel])).toEqual([[0, 4, 0], [4, 6, 0]])
  })

  it('soltar un video en una separación abre una pista nueva entre las existentes', () => {
    sembrarClips([crearClip('c0', 0, 5, 0), crearClip('c1', 0, 5, 1)])
    S().agregarDesdeAsset(crearAsset({ duracion: 3 }), { insertarEn: 1 })
    const s = S()
    expect(s.numPistas).toBe(3)
    expect(s.altosPista).toHaveLength(3)
    expect(s.pistasMeta).toHaveLength(3)
    expect(s.pista.clips.find((c) => c.id === 'c0')!.pista).toBe(0)
    expect(s.pista.clips.find((c) => c.id === 'c1')!.pista).toBe(2)
    expect(s.pista.clips.find((c) => c.assetId !== 'a-c0' && c.assetId !== 'a-c1')!.pista).toBe(1)
  })

  it('una imagen entra como capa en la pista de destino y no como clip', () => {
    S().agregarDesdeAsset(crearAsset({ clase: 'imagen', duracion: 0, ancho: 800, alto: 600, url: 'blob:img' }))
    const s = S()
    expect(s.pista.clips).toHaveLength(0)
    expect(s.capas).toHaveLength(1)
    expect(s.capas[0]).toMatchObject({ tipo: 'imagen', src: 'blob:img', nivel: 0, duracion: 5 })
    expect(s.capaSeleccionada).toBe(s.capas[0].id)
  })
})

describe('dividir, mover y recortar', () => {
  it('dividir en el cabezal parte el clip y selecciona la segunda mitad', () => {
    sembrarClips([crearClip('a', 0, 10, 0, { velocidad: 2, duracionFuente: 20 })])
    useEditorStore.setState({ playhead: 4 })
    S().dividirEnCabezal()
    const clips = S().pista.clips
    expect(clips).toHaveLength(2)
    expect(clips[0]).toMatchObject({ id: 'a', inicio: 0, duracion: 4 })
    expect(clips[1]).toMatchObject({ inicio: 4, duracion: 6, recorteInicio: 8 })
    expect(S().clipSeleccionado).toBe(clips[1].id)
  })

  it('dividir cerca del borde no hace nada', () => {
    sembrarClips([crearClip('a', 0, 10)])
    useEditorStore.setState({ playhead: 0.05 })
    S().dividirEnCabezal()
    expect(S().pista.clips).toHaveLength(1)
  })

  it('dividir deja un corte seco entre las dos mitades y reparte las transiciones', () => {
    sembrarClips([
      crearClip('a', 0, 10, 0, {
        transicion: { tipo: 'fundido', duracion: 1 },
        transicionSalida: { tipo: 'fundido', duracion: 1 },
      }),
    ])
    useEditorStore.setState({ playhead: 5 })
    S().dividirEnCabezal()
    const [primera, segunda] = S().pista.clips
    expect(primera.transicion.tipo).toBe('fundido')
    expect(primera.transicionSalida).toBeUndefined()
    expect(segunda.transicion).toEqual({ tipo: 'ninguna', duracion: 1 })
    expect(segunda.transicionSalida).toEqual({ tipo: 'fundido', duracion: 1 })
  })

  it('mover a un hueco libre lo coloca donde se pidió', () => {
    sembrarClips([crearClip('a', 0, 4), crearClip('b', 10, 4)])
    S().moverClip('a', 6)
    expect(clipDe('a').inicio).toBe(6)
  })

  it('mover encima de un vecino lo pega a su borde por el lado desde el que llega', () => {
    sembrarClips([crearClip('a', 0, 4), crearClip('b', 10, 4)])
    // llega desde la izquierda y choca con b: se queda justo antes
    S().moverClip('a', 8)
    expect(clipDe('a').inicio).toBe(6)
  })

  it('mover nunca baja de cero y arrastra el audio vinculado', () => {
    sembrarClips([crearClip('a', 3, 4)], { audios: [crearAudio('x', 3, 4, 0, { vinculadoA: 'a' })] })
    S().moverClip('a', -5)
    expect(clipDe('a').inicio).toBe(0)
    expect(S().audios[0].inicio).toBe(0)
  })

  it('pegar un clip a otro convierte la salida del izquierdo en el cruce del derecho', () => {
    sembrarClips([
      crearClip('a', 0, 10, 0, { transicionSalida: { tipo: 'fundido', duracion: 1 } }),
      crearClip('b', 20, 5),
    ])
    S().moverClip('b', 10)
    expect(clipDe('b').inicio).toBe(10)
    expect(clipDe('b').transicion).toEqual({ tipo: 'fundido', duracion: 1 })
    expect(clipDe('a').transicionSalida).toBeUndefined()
  })

  it('separar un clip de su vecino pegado borra el cruce que había entre los dos', () => {
    sembrarClips([
      crearClip('a', 0, 10),
      crearClip('b', 10, 5, 0, { transicion: { tipo: 'fundido', duracion: 1 } }),
    ])
    S().moverClip('b', 30)
    expect(clipDe('b').transicion.tipo).toBe('ninguna')
  })

  it('cerrar un hueco adelanta lo que viene después en esa pista', () => {
    sembrarClips([crearClip('a', 0, 4), crearClip('b', 10, 4), crearClip('c', 20, 4), crearClip('o', 12, 4, 1)])
    S().cerrarHueco(4, 0)
    expect(clipDe('b').inicio).toBe(4)
    expect(clipDe('c').inicio).toBe(14)
    expect(clipDe('o').inicio).toBe(12)
  })

  it('recortar el borde izquierdo avanza el punto de entrada respetando la velocidad', () => {
    sembrarClips([crearClip('a', 2, 10, 0, { duracionFuente: 20, velocidad: 2 })])
    S().recortarClip('a', 'inicio', 3)
    expect(clipDe('a')).toMatchObject({ inicio: 5, duracion: 7, recorteInicio: 6 })
  })

  it('recortar con base ignora lo ya recortado y mide desde el arranque del gesto', () => {
    sembrarClips([crearClip('a', 0, 10, 0, { duracionFuente: 10 })])
    const base = { inicio: 0, duracion: 10, recorteInicio: 0, velocidad: 1, duracionFuente: 10 }
    S().recortarClip('a', 'fin', -4, base)
    expect(clipDe('a').duracion).toBe(6)
    S().recortarClip('a', 'fin', -2, base)
    expect(clipDe('a').duracion).toBe(8)
  })

  it('el borde derecho no pasa del final de la fuente ni baja de la duración mínima', () => {
    sembrarClips([crearClip('a', 0, 5, 0, { duracionFuente: 8 })])
    S().recortarClip('a', 'fin', 100)
    expect(clipDe('a').duracion).toBe(8)
    S().recortarClip('a', 'fin', -100)
    expect(clipDe('a').duracion).toBeCloseTo(0.1)
  })

  it('al recortar, las transiciones se achican a la mitad de lo que dura el clip', () => {
    sembrarClips([
      crearClip('a', 0, 10, 0, {
        transicion: { tipo: 'fundido', duracion: 4 },
        transicionSalida: { tipo: 'fundido', duracion: 4 },
      }),
    ])
    S().recortarClip('a', 'fin', -4)
    expect(clipDe('a').duracion).toBe(6)
    expect(clipDe('a').transicion.duracion).toBe(3)
    expect(clipDe('a').transicionSalida!.duracion).toBe(3)
  })

  it('un clip con transiciones no encoge por debajo de lo que necesitan las dos', () => {
    sembrarClips([crearClip('a', 0, 5, 0, { transicion: { tipo: 'fundido', duracion: 0.5 } })])
    S().recortarClip('a', 'fin', -100)
    expect(clipDe('a').duracion).toBeCloseTo(0.2)
  })

  it('estirar la velocidad reparte el mismo trozo de fuente en más tiempo', () => {
    sembrarClips([crearClip('a', 0, 10)])
    S().estirarVelocidad('a', 'fin', 10)
    expect(clipDe('a')).toMatchObject({ duracion: 20, velocidad: 0.5 })
  })

  it('la velocidad se limita a entre 0,25x y 4x', () => {
    sembrarClips([crearClip('a', 0, 8)])
    S().estirarVelocidad('a', 'fin', 1000)
    expect(clipDe('a').velocidad).toBeCloseTo(0.25)
    S().setVelocidadClip('a', 100)
    expect(clipDe('a').velocidad).toBe(4)
    expect(clipDe('a').duracion).toBeCloseTo(2)
  })
})

describe('transiciones, tono y efectos', () => {
  it('la transición de salida nace como fundido de medio segundo al tocarla', () => {
    sembrarClips([crearClip('a', 0, 5)])
    S().setTransicionSalida('a', { duracion: 1.5 })
    expect(clipDe('a').transicionSalida).toEqual({ tipo: 'fundido', duracion: 1.5 })
  })

  it('setTransicion mezcla los cambios con la entrada actual y el efecto en cero se apaga', () => {
    sembrarClips([crearClip('a', 0, 5)])
    S().setTransicion('a', { tipo: 'fundido' })
    expect(clipDe('a').transicion).toEqual({ tipo: 'fundido', duracion: 0.5 })
    S().setTransicionEfecto('a', 1)
    expect(clipDe('a').transicionEfecto).toBe(1)
    S().setTransicionEfecto('a', 0)
    expect(clipDe('a').transicionEfecto).toBeUndefined()
  })

  it('un cambio de tono cae sobre todo el conjunto si el clip editado forma parte de él', () => {
    sembrarClips([crearClip('a', 0, 5), crearClip('b', 5, 5), crearClip('c', 10, 5)])
    useEditorStore.setState({ bloquesSeleccionados: ['a', 'b'] })
    S().setTono('a', { exposicion: 30 })
    expect(clipDe('a').tono.exposicion).toBe(30)
    expect(clipDe('b').tono.exposicion).toBe(30)
    expect(clipDe('c').tono.exposicion).toBe(0)
    // un clip fuera del conjunto se edita solo
    S().setTono('c', { contraste: 10 })
    expect(clipDe('c').tono.contraste).toBe(10)
    expect(clipDe('a').tono.contraste).toBe(0)
  })

  it('agregar un efecto no repite el mismo tipo en el clip', () => {
    sembrarClips([crearClip('a', 0, 5)])
    const efecto = { id: 'e1', tipo: 'filtro' as const, filtro: 'blur', intensidad: 50 }
    S().agregarEfecto('a', efecto)
    S().agregarEfecto('a', { ...efecto, id: 'e2' })
    expect(clipDe('a').efectos).toHaveLength(1)
    expect(clipDe('a').efectos[0].id).toBe('e1')
  })

  it('el efecto se puede ajustar, reordenar y quitar por su id', () => {
    sembrarClips([
      crearClip('a', 0, 5, 0, {
        efectos: [
          { id: 'e1', tipo: 'filtro', filtro: 'blur', intensidad: 10 },
          { id: 'e2', tipo: 'filtro', filtro: 'sepia', intensidad: 20 },
        ],
      }),
    ])
    S().actualizarEfecto('a', 'e2', { intensidad: 90 })
    expect(clipDe('a').efectos[1]).toMatchObject({ id: 'e2', intensidad: 90 })
    S().reordenarEfecto('a', 'e2', -1)
    expect(clipDe('a').efectos.map((e) => e.id)).toEqual(['e2', 'e1'])
    S().quitarEfecto('a', 'e1')
    expect(clipDe('a').efectos.map((e) => e.id)).toEqual(['e2'])
  })

  it('el volumen a cero silencia y subirlo desde cero devuelve el sonido', () => {
    sembrarClips([crearClip('a', 0, 5)])
    S().setVolumenClip('a', 0)
    expect(clipDe('a')).toMatchObject({ volumen: 0, silenciado: true })
    S().setVolumenClip('a', 5)
    expect(clipDe('a')).toMatchObject({ volumen: 2, silenciado: false })
  })

  it('el fundido de un clip nunca pasa de la mitad de su duración', () => {
    sembrarClips([crearClip('a', 0, 6)])
    S().setFundido('a', 'entrada', 10)
    expect(clipDe('a').fundidoEntrada).toBe(3)
    S().setFundido('a', 'salida', -2)
    expect(clipDe('a').fundidoSalida).toBe(0)
  })
})

describe('duplicar, quitar y cambiar de pista', () => {
  it('duplicar deja la copia a la derecha cuando el sitio está libre', () => {
    sembrarClips([crearClip('a', 0, 4, 0, { efectos: [{ id: 'e1', tipo: 'filtro', filtro: 'blur', intensidad: 5 }] })])
    const id = S().duplicarClip('a')!
    const copia = clipDe(id)
    expect(copia.inicio).toBe(4)
    expect(copia.pista).toBe(0)
    expect(copia.efectos[0].id).not.toBe('e1')
    expect(S().clipSeleccionado).toBe(id)
  })

  it('duplicar con la derecha ocupada abre una pista nueva encima, en el mismo segundo', () => {
    sembrarClips([crearClip('a', 0, 4), crearClip('b', 4, 4)])
    const id = S().duplicarClip('a')!
    const s = S()
    expect(s.numPistas).toBe(2)
    expect(clipDe(id)).toMatchObject({ pista: 1, inicio: 0 })
  })

  it('duplicar un clip que no existe devuelve null', () => {
    expect(S().duplicarClip('nada')).toBeNull()
  })

  it('duplicarClipEn solo copia si el tramo está libre', () => {
    sembrarClips([crearClip('a', 0, 4), crearClip('b', 10, 4)])
    expect(S().duplicarClipEn('a', 11, 0)).toBeNull()
    const id = S().duplicarClipEn('a', 5, 0)!
    expect(clipDe(id).inicio).toBe(5)
    expect(S().pista.clips).toHaveLength(3)
  })

  it('quitar un clip se lleva su audio vinculado y cierra la pista que quedó vacía', () => {
    sembrarClips([crearClip('a', 0, 4, 0), crearClip('b', 0, 4, 1)], {
      audios: [crearAudio('x', 0, 4, 0, { vinculadoA: 'b' })],
    })
    S().quitarClip('b')
    const s = S()
    expect(s.pista.clips.map((c) => c.id)).toEqual(['a'])
    expect(s.audios).toHaveLength(0)
    expect(s.numPistas).toBe(1)
    expect(s.altosPista).toHaveLength(1)
  })

  it('mover a otra pista desliza el clip al hueco libre más cercano', () => {
    sembrarClips([crearClip('a', 3, 4, 0), crearClip('b', 2, 4, 1)])
    S().moverClipAPista('a', 1)
    // b ocupa 2 a 6: a (de 3 a 7) cabe pegado a su derecha, en 6
    expect(clipDe('a')).toMatchObject({ pista: 1, inicio: 6 })
  })

  it('mover empujando corre en cadena los clips que estorban en la pista destino', () => {
    sembrarClips([crearClip('a', 3, 4, 0), crearClip('b', 3, 4, 1), crearClip('c', 7, 2, 1)])
    S().moverClipAPistaEmpujando('a', 1)
    expect(clipDe('a')).toMatchObject({ pista: 1, inicio: 3 })
    expect(clipDe('b').inicio).toBe(7)
    expect(clipDe('c').inicio).toBe(11)
  })

  it('separar el audio deja el clip mudo y suma un audio vinculado en una fila libre', () => {
    sembrarClips([crearClip('a', 0, 4)], { audios: [crearAudio('x', 0, 4, 0)] })
    S().separarAudio('a', crearAudio('nuevo', 0, 4, 0, { vinculadoA: 'a' }))
    const s = S()
    expect(clipDe('a').mudo).toBe(true)
    expect(s.audios.find((a) => a.id === 'nuevo')!.nivel).toBe(1)
    expect(s.nivelesAudio).toBe(2)
  })
})
