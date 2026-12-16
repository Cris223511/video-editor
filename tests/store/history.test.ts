import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../src/store/useEditorStore'
import { S, crearClip, mismoGesto, nuevoGesto, reiniciarStore, sembrarClips } from './utils'

beforeEach(reiniciarStore)

describe('deshacer y rehacer', () => {
  it('deshacer devuelve el documento a como estaba antes de la edición y rehacer lo repone', () => {
    S().setVolumenGlobal(0.4)
    expect(S().volumenGlobal).toBe(0.4)
    S().deshacer()
    expect(S().volumenGlobal).toBe(1)
    expect(S().pasado).toHaveLength(0)
    expect(S().futuro).toHaveLength(1)
    S().rehacer()
    expect(S().volumenGlobal).toBe(0.4)
    expect(S().futuro).toHaveLength(0)
    expect(S().pasado).toHaveLength(1)
  })

  it('sin pasado o sin futuro, deshacer y rehacer no cambian nada', () => {
    const antes = S().volumenGlobal
    S().deshacer()
    S().rehacer()
    expect(S().volumenGlobal).toBe(antes)
    expect(S().pasado).toHaveLength(0)
    expect(S().futuro).toHaveLength(0)
  })

  it('una edición nueva tras deshacer borra el futuro', () => {
    S().setVolumenGlobal(0.4)
    nuevoGesto()
    S().setVolumenGlobal(0.8)
    S().deshacer()
    expect(S().futuro).toHaveLength(1)
    nuevoGesto()
    S().setColorFondo('#ff0000')
    expect(S().futuro).toHaveLength(0)
    expect(S().pasado).toHaveLength(2)
  })

  it('el historial recorre varios pasos hacia atrás y hacia adelante en orden', () => {
    S().setVolumenGlobal(0.2)
    nuevoGesto()
    S().setVolumenGlobal(0.6)
    nuevoGesto()
    S().setVolumenGlobal(1.5)
    S().deshacer()
    expect(S().volumenGlobal).toBe(0.6)
    S().deshacer()
    expect(S().volumenGlobal).toBe(0.2)
    S().deshacer()
    expect(S().volumenGlobal).toBe(1)
    S().rehacer()
    S().rehacer()
    expect(S().volumenGlobal).toBe(0.6)
  })

  it('el historial solo guarda el documento: el cabezal y la herramienta se conservan', () => {
    S().setVolumenGlobal(0.3)
    S().irA(12)
    S().setHerramienta('texto')
    S().deshacer()
    expect(S().playhead).toBe(12)
    expect(S().herramienta).toBe('texto')
  })

  it('si lo seleccionado desaparece al deshacer, la selección se limpia', () => {
    sembrarClips([])
    S().agregarTexto()
    const id = S().capas[0].id
    expect(S().capaSeleccionada).toBe(id)
    nuevoGesto()
    S().deshacer()
    expect(S().capas).toHaveLength(0)
    expect(S().capaSeleccionada).toBeNull()
  })

  it('si lo seleccionado sigue existiendo, la selección se respeta', () => {
    sembrarClips([crearClip('a', 0, 5)])
    useEditorStore.setState({ clipSeleccionado: 'a' })
    S().setVolumenGlobal(0.3)
    S().deshacer()
    expect(S().clipSeleccionado).toBe('a')
  })
})

describe('gestos agrupados', () => {
  it('varias ediciones seguidas del mismo arrastre cuentan como un solo paso', () => {
    sembrarClips([crearClip('a', 0, 4)])
    S().moverClip('a', 1)
    mismoGesto()
    S().moverClip('a', 2)
    mismoGesto()
    S().moverClip('a', 3)
    expect(S().pasado).toHaveLength(1)
    expect(S().pista.clips[0].inicio).toBe(3)
    S().deshacer()
    expect(S().pista.clips[0].inicio).toBe(0)
  })

  it('pasada la ventana de 500 ms se abre un paso nuevo', () => {
    sembrarClips([crearClip('a', 0, 4)])
    S().moverClip('a', 1)
    nuevoGesto()
    S().moverClip('a', 2)
    expect(S().pasado).toHaveLength(2)
  })

  it('finGesto cierra el gesto aunque la siguiente edición llegue enseguida', () => {
    sembrarClips([crearClip('a', 0, 4)])
    S().moverClip('a', 1)
    S().finGesto()
    mismoGesto()
    S().moverClip('a', 2)
    expect(S().pasado).toHaveLength(2)
  })

  it('abrirGesto agrupa toda la edición continua aunque haya pausas largas', () => {
    S().abrirGesto()
    S().setColorFondo('#111111')
    nuevoGesto()
    S().setColorFondo('#222222')
    nuevoGesto()
    S().setColorFondo('#333333')
    expect(S().pasado).toHaveLength(1)
    S().finGesto()
    nuevoGesto()
    S().setColorFondo('#444444')
    expect(S().pasado).toHaveLength(2)
    S().deshacer()
    expect(S().colorFondo).toBe('#333333')
    S().deshacer()
    expect(S().colorFondo).toBe('#000000')
  })

  it('capturar equivale a abrir un paso a mano y respeta la misma ventana', () => {
    S().capturar()
    S().capturar()
    expect(S().pasado).toHaveLength(1)
    nuevoGesto()
    S().capturar()
    expect(S().pasado).toHaveLength(2)
  })

  it('deshacer cierra el gesto en curso, así la siguiente edición abre un paso propio', () => {
    S().setVolumenGlobal(0.5)
    S().deshacer()
    mismoGesto()
    S().setVolumenGlobal(0.9)
    expect(S().pasado).toHaveLength(1)
    expect(S().futuro).toHaveLength(0)
  })

  it('reiniciar vacía el documento y borra el historial', () => {
    S().agregarTexto()
    nuevoGesto()
    S().setVolumenGlobal(0.5)
    S().reiniciar()
    const s = S()
    expect(s.capas).toHaveLength(0)
    expect(s.pasado).toEqual([])
    expect(s.futuro).toEqual([])
    expect(s.volumenGlobal).toBe(1)
    expect(s.pista.clips).toHaveLength(0)
    expect(s.playhead).toBe(0)
  })
})
