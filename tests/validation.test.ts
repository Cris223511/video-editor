import { describe, expect, it } from 'vitest'
import { clasificarArchivo, validarMedio } from '../src/lib/validation/validateVideo'

const archivo = (nombre: string, tipo = '', bytes: number[] = [0]) => new File([new Uint8Array(bytes)], nombre, { type: tipo })

describe('clasificarArchivo', () => {
  it('se fía primero del tipo que declara el navegador', () => {
    expect(clasificarArchivo(archivo('x.bin', 'video/mp4'))).toBe('video')
    expect(clasificarArchivo(archivo('x.bin', 'audio/mpeg'))).toBe('audio')
    expect(clasificarArchivo(archivo('x.bin', 'image/png'))).toBe('imagen')
  })

  it('recurre a la extensión cuando el tipo viene vacío', () => {
    expect(clasificarArchivo(archivo('clip.MKV'))).toBe('video')
    expect(clasificarArchivo(archivo('musica.flac'))).toBe('audio')
    expect(clasificarArchivo(archivo('foto.heic'))).toBe('imagen')
  })

  it('rechaza lo que no es de ninguna familia', () => {
    expect(clasificarArchivo(archivo('notas.txt'))).toBeNull()
  })
})

describe('validarMedio', () => {
  it('rechaza un video cuya firma binaria no corresponde a ningún contenedor', async () => {
    const falso = archivo('falso.mp4', 'video/mp4', new Array(32).fill(7))
    const r = await validarMedio(falso)
    expect(r.ok).toBe(false)
  })

  it('acepta un mp4 con la firma ftyp en su sitio', async () => {
    const cabecera = [0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]
    const r = await validarMedio(archivo('bueno.mp4', 'video/mp4', cabecera))
    expect(r.ok).toBe(true)
  })

  it('rechaza un tipo desconocido', async () => {
    const r = await validarMedio(archivo('notas.txt'))
    expect(r.ok).toBe(false)
  })
})
