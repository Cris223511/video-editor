import { sinExtensionMedia } from '../../../lib/project/name'

// canal de audio que se estima en la mezcla, en bits por segundo. no lo fija la
// grabadora, así que se toma un valor corriente de 128 kbps para que el peso
// mostrado no ignore la pista de sonido
export const BITRATE_AUDIO = 128_000


// pasos que recorre la exportación por dentro, en orden. el diálogo los muestra como una lista y va
// marcando cuál está en curso, para que el usuario entienda qué hace (leer, codificar, audio, cerrar)
export const PASOS_EXPORT = [
  { id: 'leer', etiqueta: 'Leyendo el video' },
  { id: 'codificar', etiqueta: 'Procesando el video y el audio' },
  { id: 'empaquetar', etiqueta: 'Empaquetando el archivo' },
] as const

// deduce en qué paso va la exportación a partir de la nota de avance en curso
export function pasoDeExport(detalle: string, progreso: number): number {
  if (progreso >= 1) return PASOS_EXPORT.length
  if (/empaquet/i.test(detalle)) return 2
  if (/codificando|audio/i.test(detalle)) return 1
  return 0 // leyendo / preparando
}

// escalera de resoluciones que se ofrecen, medidas por el lado menor. de estas solo se muestran
// las que el material de verdad da (nunca más de lo que trae la fuente) y con tope duro en 1080p
export const ESCALERA_RES = [144, 240, 360, 480, 720, 1080]

// nombre legible del nivel de compresión, para que el número por sí solo no diga nada. 100 = tal cual
// el original (sin perder calidad); por debajo, cada tramo pesa menos a cambio de algo de calidad
// nombre del nivel según cuánto se COMPRIME (0 = nada, 100 = al máximo). a más porcentaje, más
// apretado y más liviano el archivo, a cambio de algo de nitidez
export function nombreCompresion(p: number): string {
  if (p <= 0) return 'Sin comprimir'
  if (p >= 80) return 'Máxima'
  if (p >= 60) return 'Muy alta'
  if (p >= 40) return 'Alta'
  if (p >= 20) return 'Media'
  return 'Ligera'
}

// tasa de bits en un texto corto, en megabits por segundo, como la muestran los compresores conocidos
export function formatearTasa(bps: number): string {
  return `${(bps / 1_000_000).toFixed(2)} Mbit/s`
}

// nombre de archivo válido en cualquier sistema a partir del título del proyecto: se quitan
// las tildes y todo lo que no sea letra, número, espacio o guion, y los espacios pasan a guiones.
// si queda vacío se cae a un nombre por defecto para no descargar un archivo sin nombre
export function limpiarNombre(titulo: string): string {
  const base = sinExtensionMedia(titulo)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    // un título con espacio-guion-espacio dejaría varios guiones seguidos al pasar los espacios a
    // guiones; se colapsan los repetidos a uno solo y se quitan los que queden en los extremos
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
  return base || 'video-editor'
}
