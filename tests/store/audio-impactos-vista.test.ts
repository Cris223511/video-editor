import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../src/store/useEditorStore'
import { S, crearAsset, crearAudio, crearClip, nuevoGesto, reiniciarStore, sembrarClips } from './utils'

beforeEach(reiniciarStore)

describe('audio', () => {
  it('el volumen general se acota entre 0 y 2 y el de la vista previa entre 0 y 1', () => {
    S().setVolumenGlobal(5)
    expect(S().volumenGlobal).toBe(2)
    S().setVolumenPreview(5)
    expect(S().volumenPreview).toBe(1)
    S().setVolumenPreview(-1)
    expect(S().volumenPreview).toBe(0)
  })

  it('una franja de ganancia nace con el volumen general y se selecciona abriendo audio', () => {
    S().setVolumenGlobal(1.5)
    nuevoGesto()
    useEditorStore.setState({ playhead: 3 })
    const id = S().agregarRegionAudio({ nivel: 1 })
    expect(S().audioRegiones[0]).toMatchObject({ id, inicio: 3, duracion: 2, ganancia: 1.5, nivel: 1 })
    expect(S().regionSeleccionada).toBe(id)
    expect(S().herramienta).toBe('audio')
  })

  it('recortar una franja respeta la duración mínima', () => {
    const id = S().agregarRegionAudio()
    S().recortarRegionAudio(id, 'fin', -10)
    expect(S().audioRegiones[0].duracion).toBeCloseTo(0.2)
    S().recortarRegionAudio(id, 'inicio', 5)
    expect(S().audioRegiones[0].inicio).toBe(0)
  })

  it('duplicar una franja conserva sus valores con otro id', () => {
    const id = S().agregarRegionAudio()
    S().actualizarRegionAudio(id, { ganancia: 0.4 })
    const copia = S().duplicarRegionAudio(id)!
    expect(S().audioRegiones.find((r) => r.id === copia)).toMatchObject({ ganancia: 0.4, duracion: 2 })
    expect(S().duplicarRegionAudio('nada')).toBeNull()
  })

  it('un audio no se solapa con otro de su fila al moverlo', () => {
    useEditorStore.setState({ audios: [crearAudio('a', 0, 4), crearAudio('b', 10, 4)] })
    S().moverAudio('a', 8)
    expect(S().audios.find((a) => a.id === 'a')!.inicio).toBe(6)
  })

  it('recortar el inicio de un audio avanza su punto de entrada en la fuente', () => {
    useEditorStore.setState({ audios: [crearAudio('a', 5, 10, 0, { duracionFuente: 10 })] })
    S().recortarAudio('a', 'inicio', 2)
    expect(S().audios[0]).toMatchObject({ inicio: 7, duracion: 8, recorteInicio: 2 })
  })

  it('el fin de un audio no pasa de lo que queda de fuente', () => {
    useEditorStore.setState({ audios: [crearAudio('a', 0, 4, 0, { duracionFuente: 6 })] })
    S().recortarAudio('a', 'fin', 100)
    expect(S().audios[0].duracion).toBe(6)
  })

  it('duplicar un audio suelta el vínculo con el video', () => {
    useEditorStore.setState({ audios: [crearAudio('a', 0, 4, 0, { vinculadoA: 'v' })] })
    const id = S().duplicarAudio('a')!
    const copia = S().audios.find((a) => a.id === id)!
    expect(copia.vinculadoA).toBeUndefined()
    expect(S().regionSeleccionada).toBe(id)
  })

  it('quitar un audio cierra la fila que quedó vacía', () => {
    useEditorStore.setState({
      nivelesAudio: 2,
      audios: [crearAudio('a', 0, 4, 0), crearAudio('b', 0, 4, 1)],
      regionSeleccionada: 'a',
    })
    S().quitarAudio('a')
    expect(S().audios.map((a) => [a.id, a.nivel])).toEqual([['b', 0]])
    expect(S().nivelesAudio).toBe(1)
    expect(S().regionSeleccionada).toBeNull()
  })

  it('el volumen y el fundido de un audio importado se acotan', () => {
    useEditorStore.setState({ audios: [crearAudio('a', 0, 6)] })
    S().setVolumenAudio('a', 9)
    expect(S().audios[0].volumen).toBe(2)
    S().setFundido('a', 'salida', 10)
    expect(S().audios[0].fundidoSalida).toBe(3)
    S().setFundidoAudio('a', { fundidoEntrada: 1 })
    expect(S().audios[0].fundidoEntrada).toBe(1)
  })

  it('quitar los usos de un medio borra clips, audios e imágenes y reinicia las pistas si no queda video', () => {
    const asset = crearAsset({ id: 'm1' })
    sembrarClips([crearClip('a', 0, 4, 0, { assetId: 'm1' }), crearClip('b', 0, 4, 1, { assetId: 'm1' })], {
      audios: [crearAudio('x', 0, 4, 0, { assetId: 'm1' }), crearAudio('y', 0, 4, 0, { assetId: 'otro' })],
      clipSeleccionado: 'a',
      playhead: 9,
    })
    S().agregarImagen('blob:foto', 10, 10)
    S().quitarUsosDeAsset(asset.id, 'blob:foto')
    const s = S()
    expect(s.pista.clips).toHaveLength(0)
    expect(s.audios.map((a) => a.id)).toEqual(['y'])
    expect(s.capas).toHaveLength(0)
    expect(s.clipSeleccionado).toBeNull()
    expect(s.playhead).toBe(0)
    expect(s.numPistas).toBe(1)
    expect(s.altosPista).toEqual([64])
  })
})

describe('impactos', () => {
  it('agregar un impacto lo selecciona y suelta cualquier otra selección', () => {
    useEditorStore.setState({ clipSeleccionado: 'a' })
    S().agregarImpacto(-3, 'zoom')
    const s = S()
    expect(s.impactos[0]).toMatchObject({ tipo: 'zoom', t: 0 })
    expect(s.impactoSeleccionado).toBe(s.impactos[0].id)
    expect(s.clipSeleccionado).toBeNull()
  })

  it('mover, recortar y actualizar un impacto respeta sus mínimos', () => {
    S().agregarImpacto(2)
    const id = S().impactos[0].id
    S().moverImpacto(id, -1)
    expect(S().impactos[0].t).toBe(0)
    S().recortarImpacto(id, 0.01)
    expect(S().impactos[0].duracion).toBe(0.1)
    S().actualizarImpacto(id, { intensidad: 70 })
    expect(S().impactos[0].intensidad).toBe(70)
  })

  it('duplicar un impacto lo clona en otro instante y lo selecciona', () => {
    S().agregarImpacto(1, 'sacudida')
    const id = S().impactos[0].id
    const copia = S().duplicarImpacto(id, 5)!
    expect(S().impactos.find((i) => i.id === copia)).toMatchObject({ t: 5, tipo: 'sacudida' })
    expect(S().impactoSeleccionado).toBe(copia)
    expect(S().duplicarImpacto('nada', 1)).toBeNull()
  })

  it('quitar un impacto deja seleccionado el clip que había debajo con su lista abierta', () => {
    sembrarClips([crearClip('a', 0, 10)])
    S().agregarImpacto(3)
    nuevoGesto()
    S().quitarImpacto(S().impactos[0].id)
    const s = S()
    expect(s.impactos).toHaveLength(0)
    expect(s.impactoSeleccionado).toBeNull()
    expect(s.clipSeleccionado).toBe('a')
    expect(s.categoriaClip).toBe('impactos')
  })

  it('seleccionar un impacto suelta la multiselección', () => {
    useEditorStore.setState({ bloquesSeleccionados: ['a', 'b'], clipSeleccionado: 'a' })
    S().seleccionarImpacto('i1')
    expect(S().bloquesSeleccionados).toEqual([])
    expect(S().clipSeleccionado).toBeNull()
    expect(S().impactoSeleccionado).toBe('i1')
  })
})

describe('vista, lienzo y reproducción', () => {
  it('el cabezal no baja de cero pero sí puede pasar del final', () => {
    S().irA(-4)
    expect(S().playhead).toBe(0)
    S().irA(500)
    expect(S().playhead).toBe(500)
  })

  it('reproducir sin nada que mostrar no arranca, y desde el final vuelve al inicio', () => {
    S().reproducir()
    expect(S().reproduciendo).toBe(false)
    sembrarClips([crearClip('a', 0, 10)])
    useEditorStore.setState({ playhead: 10 })
    S().reproducir()
    expect(S().reproduciendo).toBe(true)
    expect(S().playhead).toBe(0)
    S().alternarReproduccion()
    expect(S().reproduciendo).toBe(false)
  })

  it('el zoom se acota entre 2 y 400 píxeles por segundo', () => {
    S().aplicarZoom(1000)
    expect(S().pxPorSegundo).toBe(400)
    S().aplicarZoom(0.0001)
    expect(S().pxPorSegundo).toBe(2)
  })

  it('ajustar el zoom al ancho encuadra todo el proyecto', () => {
    sembrarClips([crearClip('a', 0, 20)])
    useEditorStore.setState({ anchoTimeline: 840 })
    S().ajustarZoomAlAncho()
    expect(S().pxPorSegundo).toBe(40)
    useEditorStore.setState({ anchoTimeline: 0, pxPorSegundo: 77 })
    S().ajustarZoomAlAncho()
    expect(S().pxPorSegundo).toBe(77)
  })

  it('el desenfoque y el giro del fondo se normalizan', () => {
    S().setDesenfoqueFondo(500)
    expect(S().desenfoqueFondo).toBe(100)
    S().setFondoGiro(-90)
    expect(S().fondoGiro).toBe(270)
    S().setFondoGiro(450)
    expect(S().fondoGiro).toBe(90)
  })

  it('el marco mezcla cambios parciales con el actual', () => {
    S().setMarco({ tipo: 'solido' as never, grosor: 12 })
    expect(S().marco).toMatchObject({ tipo: 'solido', grosor: 12, color: '#ffffff', radio: 40 })
  })

  it('el ancho de las cabeceras se acota entre 120 y 360 y no entra al historial', () => {
    S().setAnchoCabeceras(10)
    expect(S().anchoCabeceras).toBe(120)
    S().setAnchoCabeceras(999)
    expect(S().anchoCabeceras).toBe(360)
    expect(S().pasado).toHaveLength(0)
  })

  it('el menú contextual y la confirmación se abren y se cierran', () => {
    S().abrirMenuContextual({ x: 1, y: 2, tipo: 'clip', id: 'a' })
    expect(S().menuContextual).toEqual({ x: 1, y: 2, tipo: 'clip', id: 'a' })
    S().cerrarMenuContextual()
    expect(S().menuContextual).toBeNull()
    S().pedirConfirmacion({ titulo: 't', mensaje: 'm', onAceptar: () => {} })
    expect(S().confirmacion?.titulo).toBe('t')
    S().cerrarConfirmacion()
    expect(S().confirmacion).toBeNull()
  })

  it('abrir una herramienta cierra el recorte rápido y la máscara fuera de censura', () => {
    useEditorStore.setState({ recorteRapido: true, dibujandoMascara: true })
    S().setHerramienta('texto')
    expect(S().recorteRapido).toBe(false)
    expect(S().dibujandoMascara).toBe(false)
    useEditorStore.setState({ dibujandoMascara: true })
    S().setHerramienta('censura')
    expect(S().dibujandoMascara).toBe(true)
  })

  it('el ajuste de dibujo y el grosor del borrador se acotan', () => {
    S().setBorradorGrosor(1)
    expect(S().borradorGrosor).toBe(4)
    S().setBorradorGrosor(999)
    expect(S().borradorGrosor).toBe(200)
    S().setAjustesDibujo({ grosor: 20 })
    expect(S().ajustesDibujo).toEqual({ color: '#ff3b30', grosor: 20, opacidad: 100 })
  })

  it('la cuenta regresiva se limita a entre 1 y 10 segundos', () => {
    S().setSegundosCuenta(99)
    expect(S().segundosCuenta).toBe(10)
    S().setSegundosCuenta(0)
    expect(S().segundosCuenta).toBe(1)
  })
})
