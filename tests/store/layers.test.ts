import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../src/store/useEditorStore'
import { S, crearClip, nuevoGesto, reiniciarStore, sembrarClips } from './utils'

beforeEach(reiniciarStore)

const capa = (id: string) => S().capas.find((c) => c.id === id)!

describe('crear capas', () => {
  it('un texto nace en el cabezal, en la fila 0, y abre su herramienta', () => {
    useEditorStore.setState({ playhead: 3 })
    S().agregarTexto()
    const s = S()
    expect(s.capas).toHaveLength(1)
    expect(s.capas[0]).toMatchObject({ tipo: 'texto', inicio: 3, nivel: 0 })
    expect(s.capaSeleccionada).toBe(s.capas[0].id)
    expect(s.capasSeleccionadas).toEqual([s.capas[0].id])
    expect(s.herramienta).toBe('texto')
  })

  it('una figura vive en la pista de video de más arriba', () => {
    sembrarClips([crearClip('a', 0, 5, 0), crearClip('b', 0, 5, 2)])
    S().agregarFigura('rectangulo', 0.3, 0.7)
    const f = S().capas[0]
    expect(f).toMatchObject({ tipo: 'figura', nivel: 2, x: 0.3, y: 0.7 })
    expect(S().herramienta).toBe('figura')
  })

  it('una imagen dura como mucho cinco segundos y se ajusta si el montaje termina antes', () => {
    sembrarClips([crearClip('a', 0, 3, 0)])
    S().agregarImagen('blob:x', 100, 50)
    expect(S().capas[0]).toMatchObject({ tipo: 'imagen', nivel: 0 })
    // hay 3 segundos de montaje, pero la duración mínima de una imagen es 1
    expect(S().capas[0].duracion).toBe(3)
    expect(S().herramienta).toBe('transformar')
  })

  it('un dibujo nuevo toma los ajustes del panel y devuelve su id', () => {
    S().setAjustesDibujo({ color: '#00ff00', grosor: 12, opacidad: 40 })
    const id = S().agregarTrazo()
    expect(capa(id)).toMatchObject({ tipo: 'trazo', opacidad: 40 })
    expect(S().capaSeleccionada).toBe(id)
    expect(S().herramienta).toBe('dibujar')
  })

  it('una censura recibe la forma y la posición pedidas', () => {
    S().agregarCensura('circulo', 0.2, 0.8)
    expect(S().capas[0]).toMatchObject({ tipo: 'censura', forma: 'circulo', x: 0.2, y: 0.8 })
    expect(S().herramienta).toBe('censura')
  })
})

describe('editar capas', () => {
  it('mover por el lienzo acota la posición entre 0 y 1', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().moverCapaLienzo(id, 1.4, -0.3)
    expect(capa(id)).toMatchObject({ x: 1, y: 0 })
  })

  it('mover en el tiempo no baja de cero y recortar respeta la duración mínima', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().moverCapaTiempo(id, -4)
    expect(capa(id).inicio).toBe(0)
    S().recortarCapaTiempo(id, 'fin', -100)
    expect(capa(id).duracion).toBeCloseTo(0.2)
    S().recortarCapaTiempo(id, 'fin', 10)
    expect(capa(id).duracion).toBeCloseTo(10.2)
  })

  it('recortar el borde izquierdo mueve el inicio y deja fijo el final', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().recortarCapaTiempo(id, 'inicio', 1)
    expect(capa(id)).toMatchObject({ inicio: 1, duracion: 3 })
  })

  it('traer al frente y enviar atrás cambian el orden de apilado', () => {
    S().agregarTexto()
    nuevoGesto()
    S().agregarCensura()
    nuevoGesto()
    S().agregarFigura()
    const [a, b, c] = S().capas.map((x) => x.id)
    S().traerAlFrente(a)
    expect(S().capas.map((x) => x.id)).toEqual([b, c, a])
    S().enviarAtras(c)
    expect(S().capas.map((x) => x.id)).toEqual([c, b, a])
  })

  it('duplicar una capa copia todo sin compartir el recorrido y la selecciona', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().registrarPunto(id, 1, 0.2, 0.3)
    const copia = S().duplicarCapa(id)!
    expect(copia).not.toBe(id)
    expect(capa(copia).keyframes).toEqual(capa(id).keyframes)
    expect(capa(copia).keyframes).not.toBe(capa(id).keyframes)
    expect(S().capaSeleccionada).toBe(copia)
  })

  it('alinear por la izquierda y por el centro usa la medida de cada capa', () => {
    S().agregarCensura('rectangulo', 0.5, 0.5)
    nuevoGesto()
    S().agregarFigura('rectangulo', 0.6, 0.4)
    const ids = S().capas.map((c) => c.id)
    useEditorStore.setState({ capasSeleccionadas: ids })
    S().alinearCapas('izquierda')
    for (const id of ids) {
      const c = capa(id) as unknown as { x: number; anchoRel: number }
      expect(c.x).toBeCloseTo(c.anchoRel / 2)
    }
    S().alinearCapas('centro-v')
    for (const id of ids) expect(capa(id).y).toBe(0.5)
  })

  it('distribuir reparte por igual las capas de en medio y deja fijos los extremos', () => {
    for (let i = 0; i < 3; i++) {
      S().agregarFigura('rectangulo', 0.1, 0.5)
      nuevoGesto()
    }
    const ids = S().capas.map((c) => c.id)
    S().moverCapaLienzo(ids[1], 0.2, 0.5)
    S().moverCapaLienzo(ids[2], 0.9, 0.5)
    useEditorStore.setState({ capasSeleccionadas: ids })
    S().distribuirCapas('horizontal')
    expect(capa(ids[0]).x).toBeCloseTo(0.1)
    expect(capa(ids[1]).x).toBeCloseTo(0.5)
    expect(capa(ids[2]).x).toBeCloseTo(0.9)
  })

  it('el borrador quita solo los trazos que roza y borra la capa si queda sin ninguno', () => {
    const id = S().agregarTrazo()
    S().anadirTrazoDibujo(id, [{ x: 0, y: 0 }, { x: 0.01, y: 0 }])
    S().anadirTrazoDibujo(id, [{ x: 0.3, y: 0.3 }])
    const c = capa(id) as unknown as { x: number; y: number; trazos: unknown[][] }
    expect(c.trazos).toHaveLength(2)
    S().borrarEn(c.x, c.y, 0.05)
    expect((capa(id) as unknown as { trazos: unknown[][] }).trazos).toHaveLength(1)
    S().borrarEn(c.x + 0.3, c.y + 0.3, 0.05)
    expect(S().capas).toHaveLength(0)
  })

  it('el dibujo permite deshacer el último trazo y limpiar todo', () => {
    const id = S().agregarTrazo()
    S().anadirTrazoDibujo(id, [{ x: 0, y: 0 }])
    S().anadirTrazoDibujo(id, [{ x: 1, y: 1 }])
    S().deshacerTrazoDibujo(id)
    expect((capa(id) as unknown as { trazos: unknown[] }).trazos).toHaveLength(1)
    S().limpiarDibujo(id)
    expect((capa(id) as unknown as { trazos: unknown[] }).trazos).toHaveLength(0)
  })

  it('escalar un dibujo respeta el centro y tiene un mínimo de 0,05', () => {
    const id = S().agregarTrazo()
    S().anadirTrazoDibujo(id, [{ x: -0.1, y: 0 }, { x: 0.1, y: 0 }])
    S().escalarTrazo(id, 2)
    const t = (capa(id) as unknown as { trazos: { x: number }[][] }).trazos[0]
    expect(t[0].x).toBeCloseTo(-0.2)
    expect(t[1].x).toBeCloseTo(0.2)
  })

  it('quitar una capa suelta su selección y cierra la fila de texto que dejó vacía', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    useEditorStore.setState({ nivelesTexto: 3 })
    S().quitarCapa(id)
    const s = S()
    expect(s.capas).toHaveLength(0)
    expect(s.capaSeleccionada).toBeNull()
    expect(s.nivelesTexto).toBe(1)
  })
})

describe('lienzo, movimiento y grabación', () => {
  it('cambiar la proporción reescala figuras y conserva sus píxeles', () => {
    S().agregarFigura('rectangulo')
    const antes = S().capas[0] as unknown as { anchoRel: number; altoRel: number }
    nuevoGesto()
    S().setLienzo(1080, 1920)
    const despues = S().capas[0] as unknown as { anchoRel: number; altoRel: number }
    expect(despues.anchoRel).toBeCloseTo(antes.anchoRel * (1920 / 1080))
    expect(despues.altoRel).toBeCloseTo(antes.altoRel * (1080 / 1920))
    expect(S().resolucion).toEqual({ ancho: 1080, alto: 1920 })
    expect(S().lienzoManual).toBe(true)
  })

  it('con un solo clip, cambiar la proporción lo recentra pero conserva su giro', () => {
    sembrarClips([crearClip('a', 0, 4, 0, { encuadre: { x: 0.1, y: 0.2, escala: 2, rotacion: 90 } })])
    S().setLienzo(1000, 1000)
    expect(S().pista.clips[0].encuadre).toEqual({
      x: 0.5, y: 0.5, escala: 1, rotacion: 90, espejoH: undefined, espejoV: undefined,
    })
  })

  it('ajustar el lienzo al primer video vuelve a la resolución automática', () => {
    useEditorStore.setState({ resolucionAuto: { ancho: 1280, alto: 720 } })
    S().setLienzo(500, 500)
    S().setLienzoAuto()
    expect(S().resolucion).toEqual({ ancho: 1280, alto: 720 })
    expect(S().lienzoManual).toBe(false)
  })

  it('girar un clip un cuarto intercambia el ancho y el alto del lienzo', () => {
    useEditorStore.setState({ resolucionAuto: { ancho: 1920, alto: 1080 } })
    sembrarClips([crearClip('a', 0, 4)])
    S().girarClip('a', 90)
    expect(S().pista.clips[0].encuadre).toMatchObject({ rotacion: 90, escala: 1 })
    expect(S().resolucion).toEqual({ ancho: 1080, alto: 1920 })
  })

  it('registrar puntos ordena el recorrido y estira la capa hasta el último', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().registrarPunto(id, 2, 0.1, 0.1)
    S().registrarPunto(id, 1, 0.5, 0.5)
    S().registrarPunto(id, 9, 2, -1)
    const c = capa(id)
    expect(c.keyframes.map((k) => k.t)).toEqual([1, 2, 9])
    expect(c.keyframes[2]).toMatchObject({ x: 1, y: 0 })
    expect(c.duracion).toBe(9)
  })

  it('desplazar una capa mueve su posición y todo su recorrido', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().registrarPunto(id, 1, 0.4, 0.4)
    S().desplazarCapa(id, 0.1, -0.1)
    expect(capa(id).x).toBeCloseTo(0.6)
    expect(capa(id).keyframes[0].x).toBeCloseTo(0.5)
    expect(capa(id).keyframes[0].y).toBeCloseTo(0.3)
  })

  it('cancelar una toma devuelve la capa a como estaba antes de grabar', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    S().registrarPunto(id, 1, 0.4, 0.4)
    nuevoGesto()
    S().iniciarGrabacion(id)
    expect(S().grabacionActiva).toBe(true)
    expect(S().respaldoGrabacion).toMatchObject({ id, duracion: 4 })
    S().registrarPunto(id, 2, 0.9, 0.9)
    S().cancelarGrabacion()
    const s = S()
    expect(s.grabacionActiva).toBe(false)
    expect(s.respaldoGrabacion).toBeNull()
    expect(s.capas[0].keyframes).toHaveLength(1)
  })

  it('guardar una toma la cierra y simplifica el recorrido', () => {
    S().agregarTexto()
    const id = S().capas[0].id
    for (let i = 0; i < 20; i++) S().registrarPunto(id, i * 0.1, 0.1 + i * 0.02, 0.5)
    nuevoGesto()
    S().iniciarGrabacion(id)
    S().guardarGrabacion()
    expect(S().grabacionActiva).toBe(false)
    expect(S().capaGrabando).toBeNull()
    expect(capa(id).keyframes.length).toBeLessThan(20)
    expect(capa(id).keyframes.length).toBeGreaterThanOrEqual(2)
  })

  it('al cambiar de herramienta se corta la grabación de movimiento', () => {
    S().setGrabandoMovimiento(true)
    expect(S().grabandoMovimiento).toBe(true)
    S().setHerramienta('texto')
    expect(S().grabandoMovimiento).toBe(false)
  })
})
