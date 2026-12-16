import { beforeEach, describe, expect, it } from 'vitest'
import superficie from './superficie.json'
import accionesDocumento from './acciones-documento.json'
import { reiniciarStore, S, nuevoGesto } from './utils'
import { useEditorStore } from '../../src/store/useEditorStore'

// acciones de historial que no entran en la comprobación de "toca o no el documento"
const HISTORIAL = ['capturar', 'finGesto', 'abrirGesto', 'deshacer', 'rehacer', 'reiniciar']

beforeEach(reiniciarStore)

describe('superficie pública del store', () => {
  it('conserva exactamente los mismos campos y acciones, con el mismo tipo', () => {
    const actual: Record<string, string> = {}
    const estado = S() as unknown as Record<string, unknown>
    for (const k of Object.keys(estado).sort()) actual[k] = typeof estado[k]
    expect(actual).toEqual(superficie)
  })

  it('arranca con el documento vacío y los valores de fábrica', () => {
    const s = S()
    expect(s.pista).toEqual({ id: 'video-1', tipo: 'video', clips: [] })
    expect(s.numPistas).toBe(1)
    expect(s.altosPista).toEqual([64])
    expect(s.pistasMeta).toHaveLength(1)
    expect(s.pistasMeta[0].nombre).toBe('Video 1')
    expect(s.nivelesTexto).toBe(1)
    expect(s.nivelesAudio).toBe(1)
    expect(s.ordenCarriles).toEqual(['video', 'audio', 'texto'])
    expect(s.resolucion).toEqual({ ancho: 1920, alto: 1080 })
    expect(s.pxPorSegundo).toBe(60)
    expect(s.herramienta).toBe('proyecto')
    expect(s.pasado).toEqual([])
    expect(s.futuro).toEqual([])
    expect(s.volumenGlobal).toBe(1)
    expect(s.marco.tipo).toBe('ninguno')
  })
})

describe('envoltura de historial de las acciones del documento', () => {
  it('cada acción de la lista abre un paso de historial al llamarla', () => {
    expect(accionesDocumento.length).toBeGreaterThan(100)
    for (const nombre of accionesDocumento) {
      reiniciarStore()
      const accion = (S() as unknown as Record<string, () => unknown>)[nombre]
      expect(typeof accion, nombre).toBe('function')
      try {
        accion()
      } catch {
        // sin argumentos algunas fallan dentro; lo que importa es que el historial ya se abrió antes
      }
      expect(S().pasado.length, nombre).toBe(1)
    }
  })

  it('las demás acciones no tocan el historial', () => {
    const lista = new Set<string>([...accionesDocumento, ...HISTORIAL])
    const estado = S() as unknown as Record<string, unknown>
    const otras = Object.keys(estado).filter((k) => typeof estado[k] === 'function' && !lista.has(k))
    expect(otras.length).toBeGreaterThan(50)
    for (const nombre of otras) {
      reiniciarStore()
      const accion = (S() as unknown as Record<string, () => unknown>)[nombre]
      try {
        accion()
      } catch {
        // sin argumentos pueden fallar, no es lo que se comprueba aquí
      }
      expect(S().pasado.length, nombre).toBe(0)
    }
  })

  it('aplicarCombinacion queda fuera del historial tal como está hoy', () => {
    expect(accionesDocumento).not.toContain('aplicarCombinacion')
  })

  it('tocar el documento detiene la reproducción, salvo durante la grabación de movimiento', () => {
    useEditorStore.setState({ reproduciendo: true })
    S().setVolumenGlobal(0.5)
    expect(S().reproduciendo).toBe(false)

    nuevoGesto()
    useEditorStore.setState({ reproduciendo: true, grabandoMovimiento: true })
    S().setVolumenGlobal(0.7)
    expect(S().reproduciendo).toBe(true)

    nuevoGesto()
    useEditorStore.setState({ reproduciendo: true, grabandoMovimiento: false, grabacionActiva: true })
    S().setVolumenGlobal(0.9)
    expect(S().reproduciendo).toBe(true)
  })

  it('una acción que no es del documento no detiene la reproducción', () => {
    useEditorStore.setState({ reproduciendo: true })
    S().setHerramienta('texto')
    S().aplicarZoom(2)
    expect(S().reproduciendo).toBe(true)
  })
})
