import type { TimelineViewSlice } from './timelineViewSlice'
import type { UiSlice } from './uiSlice'
import type { SelectionSlice } from './selectionSlice'
import type { ClipsSlice } from './clipsSlice'
import type { ClipTimingSlice } from './clipTimingSlice'
import type { ClipLookSlice } from './clipLookSlice'
import type { ClipEffectsSlice } from './clipEffectsSlice'
import type { TracksSlice } from './tracksSlice'
import type { LanesSlice } from './lanesSlice'
import type { LayersSlice } from './layersSlice'
import type { DrawingSlice } from './drawingSlice'
import type { MotionSlice } from './motionSlice'
import type { AudioSlice } from './audioSlice'
import type { ImpactsSlice } from './impactsSlice'
import type { CanvasSlice } from './canvasSlice'
import type { BlocksSlice } from './blocksSlice'
import type { HistorySlice } from './historySlice'

// el estado completo del editor es la unión de lo que declara cada slice. así cada dominio
// describe lo suyo en su archivo y el store entero sigue viéndose como un único objeto tipado
export type EstadoEditor =
  TimelineViewSlice
  & UiSlice
  & SelectionSlice
  & ClipsSlice
  & ClipTimingSlice
  & ClipLookSlice
  & ClipEffectsSlice
  & TracksSlice
  & LanesSlice
  & LayersSlice
  & DrawingSlice
  & MotionSlice
  & AudioSlice
  & ImpactsSlice
  & CanvasSlice
  & BlocksSlice
  & HistorySlice

// el documento es lo único que entra al historial: el contenido editable del
// proyecto, nada de selección, cabezal, herramienta ni zoom. si mañana se añade
// un campo editable, hay que sumarlo también a esta lista
export type Documento = Pick<
  EstadoEditor,
  | 'pista'
  | 'numPistas'
  | 'altosPista'
  | 'pistasMeta'
  | 'nivelesTexto'
  | 'nivelesAudio'
  | 'nombreCarrilTexto'
  | 'nombreCarrilAudio'
  | 'altoFilaAudio'
  | 'altoFilaTexto'
  | 'ordenCarriles'
  | 'capas'
  | 'impactos'
  | 'marco'
  | 'volumenGlobal'
  | 'audioRegiones'
  | 'audios'
  | 'resolucion'
  | 'resolucionAuto'
  | 'lienzoManual'
  | 'colorFondo'
  | 'fondo'
  | 'desenfoqueFondo'
  | 'fondoGiro'
>
