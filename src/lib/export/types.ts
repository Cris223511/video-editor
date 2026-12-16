import { Clip, PistaMeta } from '../../types/timeline'
import { Capa } from '../../types/layers'
import { Impacto } from '../../types/impacto'
import { Marco } from '../../types/marco'
import { RegionAudio, ClipAudio } from '../../types/audio'
import { FiltrosExport } from './exportFilters'

export interface DatosExport {
  ancho: number
  alto: number
  fps: number // imágenes por segundo del archivo final
  // bitrate objetivo del video, en bits por segundo. se calcula igualando el del material original
  // para que salga tal cual. si no viene, cada motor cae a una fórmula por resolución
  bitrateObjetivo?: number
  colorFondo: string
  fondo?: 'color' | 'desenfoque'
  desenfoqueFondo?: number
  fondoGiro?: number
  clips: Clip[]
  capas: Capa[]
  impactos: Impacto[]
  marco: Marco
  audioRegiones: RegionAudio[]
  // audios importados sueltos en la pista de sonido, con su propio material
  audios: ClipAudio[]
  volumenGlobal: number
  // metadatos por nivel: se usan para saltar los ocultos al elegir el clip
  // visible y para callar los silenciados en la mezcla
  pistasMeta: PistaMeta[]
  urlDeAsset: (assetId: string) => string | undefined
  // el archivo real (File) de cada medio. la exportación lo usa DIRECTO, sin pasar por la
  // object URL: esa URL puede quedar revocada mientras la app sigue viva (el <video> del visor
  // guarda su propia referencia y sigue reproduciendo, pero un fetch de la URL da
  // ERR_FILE_NOT_FOUND y colgaba la exportación en "leyendo el video"). el File nunca caduca
  fileDeAsset: (assetId: string) => Blob | undefined
  // contenedor y códec de salida elegidos en lo avanzado. si no vienen se escribe mp4 con h264
  formato?: 'mp4' | 'webm' | 'mkv'
  codecVideo?: 'h264' | 'h265' | 'vp9'
  // mejoras que se aplican al cuadro ya compuesto antes de codificar (nitidez, etc.). opcionales: sin
  // ellas la imagen sale igual que siempre
  filtros?: FiltrosExport
}

// aviso de avance de la exportación: la fracción hecha (0 a 1) y, opcionalmente, una nota de
// qué se está haciendo en ese momento (preparando, codificando tal segundo, añadiendo el audio…),
// para que el diálogo no solo muestre un porcentaje seco sino algo vivo y con contexto
export type OnProgreso = (v: number, detalle?: string) => void

// formatea un instante en segundos a m:ss, para las notas de avance
export function relojExport(s: number): string {
  const t = Math.max(0, Math.floor(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

export interface ControlExport {
  promesa: Promise<Blob>
  cancelar: () => void
  // el mismo lienzo en el que se va dibujando cada fotograma. el diálogo lo mete en pantalla para
  // enseñar por dónde va la exportación. no lleva sonido, que se mezcla aparte
  lienzo: HTMLCanvasElement
}
