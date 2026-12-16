import { vi } from 'vitest'
import { useEditorStore } from '../../src/store/useEditorStore'
import type { Clip } from '../../src/types/timeline'
import type { MediaAsset } from '../../src/types/media'
import type { ClipAudio, RegionAudio } from '../../src/types/audio'
import { tonoNeutro } from '../../src/lib/color/tono'

// foto del estado recién creado del store, para devolverlo a cero entre pruebas
const estadoInicial = useEditorStore.getState()

// el historial agrupa las ediciones según el reloj (menos de 500 ms es el mismo
// gesto), así que las pruebas lo controlan a mano en lugar de depender del tiempo real
let ahora = 1000
vi.spyOn(performance, 'now').mockImplementation(() => ahora)

// salta al siguiente gesto: pasa tiempo de sobra para que la próxima edición abra un paso nuevo
export const nuevoGesto = () => {
  ahora += 1000
}

// avanza un poco, sin llegar a la ventana de 500 ms, como entre dos fotogramas de un arrastre
export const mismoGesto = () => {
  ahora += 20
}

export const S = () => useEditorStore.getState()

// vuelve a dejar el store como recién arrancado y sin gestos a medias
export function reiniciarStore() {
  useEditorStore.setState(estadoInicial, true)
  S().finGesto()
  nuevoGesto()
}

export function crearAsset(sobre: Partial<MediaAsset> = {}): MediaAsset {
  return {
    id: crypto.randomUUID(),
    clase: 'video',
    file: {} as File,
    nombre: 'medio',
    tamano: 1,
    tipo: 'video/mp4',
    duracion: 10,
    ancho: 1920,
    alto: 1080,
    url: 'blob:medio',
    miniatura: '',
    ...sobre,
  }
}

// clip con valores de partida neutros, listo para sembrar el estado sin pasar por el asset
export function crearClip(id: string, inicio: number, duracion: number, pista = 0, sobre: Partial<Clip> = {}): Clip {
  return {
    id,
    assetId: 'a-' + id,
    inicio,
    pista,
    duracion,
    recorteInicio: 0,
    duracionFuente: duracion,
    velocidad: 1,
    tono: { ...tonoNeutro },
    efectos: [],
    transicion: { tipo: 'ninguna', duracion: 0.5 },
    ...sobre,
  }
}

export function crearAudio(id: string, inicio: number, duracion: number, nivel = 0, sobre: Partial<ClipAudio> = {}): ClipAudio {
  return { id, assetId: 'au-' + id, inicio, duracion, nivel, recorteInicio: 0, duracionFuente: duracion, volumen: 1, ...sobre }
}

export function crearRegion(id: string, inicio: number, duracion: number, nivel = 0): RegionAudio {
  return { id, inicio, duracion, ganancia: 1, nivel }
}

// siembra clips directamente en la pista base, sin tocar el historial ni los niveles
export function sembrarClips(clips: Clip[], extra: Record<string, unknown> = {}) {
  const numPistas = Math.max(1, ...clips.map((c) => c.pista + 1))
  const base = S()
  const metas = Array.from({ length: numPistas }, (_, i) => base.pistasMeta[i] ?? base.pistasMeta[0])
  useEditorStore.setState({
    pista: { ...base.pista, clips },
    numPistas,
    altosPista: Array.from({ length: numPistas }, () => 64),
    pistasMeta: metas.map((m, i) => ({ ...m, id: 'm' + i, nombre: 'Video ' + (i + 1) })),
    ...extra,
  })
}
