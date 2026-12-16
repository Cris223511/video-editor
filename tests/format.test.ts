import { describe, expect, it } from 'vitest'
import { formatearBytes } from '../src/lib/format/bytes'
import { formatearDuracion } from '../src/lib/format/duracion'
import { sinExtensionMedia } from '../src/lib/proyecto/nombre'

describe('formatearBytes', () => {
  it('escoge la unidad adecuada', () => {
    expect(formatearBytes(512)).toBe('512 B')
    expect(formatearBytes(1536)).toBe('1.5 KB')
    expect(formatearBytes(5 * 1024 * 1024)).toBe('5.0 MB')
    expect(formatearBytes(3 * 1024 ** 3)).toBe('3.00 GB')
  })
})

describe('formatearDuracion', () => {
  it('usa m:ss por debajo de la hora y h:mm:ss desde ella', () => {
    expect(formatearDuracion(0)).toBe('0:00')
    expect(formatearDuracion(65)).toBe('1:05')
    expect(formatearDuracion(3600)).toBe('1:00:00')
    expect(formatearDuracion(3725)).toBe('1:02:05')
  })

  it('trata lo inválido como cero', () => {
    expect(formatearDuracion(-5)).toBe('0:00')
    expect(formatearDuracion(Number.NaN)).toBe('0:00')
    expect(formatearDuracion(Infinity)).toBe('0:00')
  })
})

describe('sinExtensionMedia', () => {
  it('quita la extensión solo si el nombre termina en ella', () => {
    expect(sinExtensionMedia('Entrevista.mp4')).toBe('Entrevista')
    expect(sinExtensionMedia('Toma 3.MOV')).toBe('Toma 3')
    expect(sinExtensionMedia('Toma.mp4 final')).toBe('Toma.mp4 final')
  })

  it('no deja el nombre vacío', () => {
    expect(sinExtensionMedia('.mp4')).toBe('.mp4')
  })
})
