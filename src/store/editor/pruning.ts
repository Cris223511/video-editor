import { Clip, PistaMeta } from '../../types/timeline'
import { Capa } from '../../types/layers'
import { RegionAudio, ClipAudio } from '../../types/audio'

// poda pura de las pistas de video sin contenido: recibe las listas y sus metadatos
// y devuelve los campos ya recolocados, o null si no sobra ninguna fila. la comparten
// la acción de podar y las de borrar, para que quitar el último bloque de una fila la
// cierre igual que sacarlo de ella arrastrando
export function calcularPodaVideo(
  clips: Clip[],
  capas: Capa[],
  numPistas: number,
  altosPista: number[],
  pistasMeta: PistaMeta[],
): { numPistas: number; altosPista: number[]; pistasMeta: PistaMeta[]; clips: Clip[]; capas: Capa[] } | null {
  if (numPistas <= 1) return null
  const ocupadas = new Set<number>()
  clips.forEach((c) => ocupadas.add(c.pista))
  capas.forEach((c) => {
    if (c.tipo === 'figura' || c.tipo === 'imagen') ocupadas.add(c.nivel ?? 0)
  })
  const conservar = Array.from({ length: numPistas }, (_, i) => i).filter((i) => ocupadas.has(i))
  if (conservar.length === numPistas) return null
  if (conservar.length === 0) conservar.push(0)
  const mapa = new Map<number, number>()
  conservar.forEach((viejo, nuevo) => mapa.set(viejo, nuevo))
  return {
    numPistas: conservar.length,
    altosPista: conservar.map((i) => altosPista[i]),
    pistasMeta: conservar.map((i) => pistasMeta[i]),
    clips: clips.map((c) => ({ ...c, pista: mapa.get(c.pista) ?? 0 })),
    capas: capas.map((c) =>
      c.tipo === 'figura' || c.tipo === 'imagen' ? { ...c, nivel: mapa.get(c.nivel ?? 0) ?? 0 } : c,
    ),
  }
}

// poda pura de las filas de audio vacías (audios importados y franjas de ganancia)
export function calcularPodaAudio(
  audios: ClipAudio[],
  audioRegiones: RegionAudio[],
  nivelesAudio: number,
): { nivelesAudio: number; audios: ClipAudio[]; audioRegiones: RegionAudio[] } | null {
  if (nivelesAudio <= 1) return null
  const ocupados = new Set<number>()
  audios.forEach((a) => ocupados.add(a.nivel ?? 0))
  audioRegiones.forEach((r) => ocupados.add(r.nivel ?? 0))
  const conservar = Array.from({ length: nivelesAudio }, (_, i) => i).filter((i) => ocupados.has(i))
  if (conservar.length === nivelesAudio) return null
  if (conservar.length === 0) conservar.push(0)
  const mapa = new Map<number, number>()
  conservar.forEach((viejo, nuevo) => mapa.set(viejo, nuevo))
  const recolocar = <T extends { nivel?: number }>(x: T): T => ({ ...x, nivel: mapa.get(x.nivel ?? 0) ?? 0 })
  return { nivelesAudio: conservar.length, audios: audios.map(recolocar), audioRegiones: audioRegiones.map(recolocar) }
}

// poda pura de las filas de texto vacías (solo cuentan texto, dibujo y censura; las
// figuras e imágenes viven en las pistas de video)
export function calcularPodaTexto(capas: Capa[], nivelesTexto: number): { nivelesTexto: number; capas: Capa[] } | null {
  if (nivelesTexto <= 1) return null
  const esTexto = (t: string) => t !== 'imagen' && t !== 'figura'
  const ocupados = new Set<number>()
  capas.forEach((c) => {
    if (esTexto(c.tipo)) ocupados.add(c.nivel ?? 0)
  })
  const conservar = Array.from({ length: nivelesTexto }, (_, i) => i).filter((i) => ocupados.has(i))
  if (conservar.length === nivelesTexto) return null
  if (conservar.length === 0) conservar.push(0)
  const mapa = new Map<number, number>()
  conservar.forEach((viejo, nuevo) => mapa.set(viejo, nuevo))
  return {
    nivelesTexto: conservar.length,
    capas: capas.map((c) => (esTexto(c.tipo) ? { ...c, nivel: mapa.get(c.nivel ?? 0) ?? 0 } : c)),
  }
}
