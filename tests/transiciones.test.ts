import { describe, expect, it } from 'vitest'
import { CATALOGO, NOMBRES_GRUPO, POR_ID, buscarTransicion, filtrar, nombreTransicion } from '../src/lib/transiciones/catalogo'

describe('catálogo de transiciones', () => {
  it('tiene identificadores únicos y todos sus campos', () => {
    const ids = CATALOGO.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const t of CATALOGO) {
      expect(t.nombre.length).toBeGreaterThan(0)
      expect(t.descripcion.length).toBeGreaterThan(0)
      expect(NOMBRES_GRUPO[t.grupo]).toBeTruthy()
    }
  })

  it('busca por id y cae a la primera si el id no existe', () => {
    const primera = CATALOGO[0]
    expect(buscarTransicion(primera.id)).toBe(primera)
    expect(buscarTransicion('id-que-no-existe')).toBe(primera)
    expect(POR_ID.size).toBe(CATALOGO.length)
  })

  it('devuelve el id cuando no hay nombre', () => {
    expect(nombreTransicion('desconocida')).toBe('desconocida')
  })

  it('filtra sin distinguir mayúsculas ni acentos', () => {
    expect(filtrar('')).toBe(CATALOGO)
    const conAcento = filtrar('atenuación')
    const sinAcento = filtrar('ATENUACION')
    expect(conAcento.length).toBeGreaterThan(0)
    expect(sinAcento.map((t) => t.id)).toEqual(conAcento.map((t) => t.id))
  })
})
