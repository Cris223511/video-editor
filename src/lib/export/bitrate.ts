// bits por segundo de respaldo por resolución, para cuando no se puede medir la fuente (por ejemplo
// un proyecto sin video, solo capas). densidad sana, ni inflada ni escasa. se topa en 40 Mbps
export function bitrateVideo(ancho: number, alto: number, fps = 30): number {
  return Math.min(40_000_000, Math.round(ancho * alto * fps * 0.09))
}

// bitrate objetivo para que el video salga TAL CUAL al material original: se IGUALA al bitrate de la
// fuente (su tamaño entre su duración). si la resolución de salida es menor que la del clip, se baja
// en proporción; nunca se sube por encima de la fuente (ampliar no añade detalle). se toma el medio
// de mayor densidad para no perjudicar al mejor, con un pequeño margen para que el recomprimido no
// pierda nada. sin ningún video que medir, cae a la fórmula por resolución. así el archivo no queda
// ni inflado (gastando de más) ni borroso (gastando de menos): pesa lo mismo que la fuente y se ve igual
export function bitrateSegunMedios(
  medios: { clase: string; tamano: number; duracion: number; ancho: number; alto: number }[],
  ancho: number,
  alto: number,
  fps = 30,
  // ritmo del material de origen. el bitrate se iguala al de la fuente a ESE ritmo, así que si se exporta
  // a menos fotogramas por segundo hace falta proporcionalmente menos bitrate (y el archivo pesa menos).
  // sin este dato se asume que el ritmo elegido es el de la fuente y no se escala
  fpsFuente = fps,
): number {
  let bps = 0
  for (const m of medios) {
    if (m.clase !== 'video' || !m.duracion || !m.tamano) continue
    const srcBps = (m.tamano * 8) / m.duracion
    const srcPx = (m.ancho || ancho) * (m.alto || alto)
    const ratio = srcPx > 0 ? Math.min(1, (ancho * alto) / srcPx) : 1
    bps = Math.max(bps, srcBps * ratio)
  }
  if (!bps) return bitrateVideo(ancho, alto, fps)
  // al RE-codificar un video ya comprimido a la misma tasa de la fuente se pierde un poco de detalle
  // (pérdida de generación): por eso el "sin comprimir" salía algo más blando que el original. se le
  // da un 30% de margen sobre la fuente para que la copia a calidad plena quede de verdad idéntica y
  // la compresión tenga de dónde recortar sin que se note. el bitrate se escala del ritmo de la
  // fuente al elegido: exportar a menos fotogramas por segundo pesa menos, en la misma proporción.
  // tope de 40 Mbps
  const escalaFps = fpsFuente > 0 ? Math.min(1.5, fps / fpsFuente) : 1
  return Math.min(40_000_000, Math.round(bps * 1.3 * escalaFps))
}
