import { create } from 'zustand'
import type { EstadoEditor } from './editor/state'
import { crearAyudasHistorial, envolverAcciones } from './editor/history'
import { createTimelineViewSlice } from './editor/timelineViewSlice'
import { createUiSlice } from './editor/uiSlice'
import { createSelectionSlice } from './editor/selectionSlice'
import { createClipsSlice } from './editor/clipsSlice'
import { createClipTimingSlice } from './editor/clipTimingSlice'
import { createClipLookSlice } from './editor/clipLookSlice'
import { createClipEffectsSlice } from './editor/clipEffectsSlice'
import { createTracksSlice } from './editor/tracksSlice'
import { createLanesSlice } from './editor/lanesSlice'
import { createLayersSlice } from './editor/layersSlice'
import { createDrawingSlice } from './editor/drawingSlice'
import { createMotionSlice } from './editor/motionSlice'
import { createAudioSlice } from './editor/audioSlice'
import { createImpactsSlice } from './editor/impactsSlice'
import { createCanvasSlice } from './editor/canvasSlice'
import { createBlocksSlice } from './editor/blocksSlice'
import { createHistorySlice } from './editor/historySlice'

// los tipos públicos siguen saliendo de este archivo para que ningún componente tenga
// que enterarse de que el store ahora vive repartido en módulos
export type { BaseRecorte, Herramienta, Carril } from './editor/types'

// estado del editor: una pista de video con posiciones libres, las capas que se
// dibujan encima, el cabezal, la selección y el zoom. cada clip guarda la
// duración de su fuente para saber hasta dónde alargarse al recortar.
// aquí solo se componen los slices de src/store/editor, uno por dominio, y se
// comparten las ayudas del historial, que son las mismas para todos
export const useEditorStore = create<EstadoEditor>((set, get) => {
  const ayudas = crearAyudasHistorial(set, get)

  const acciones: EstadoEditor = {
    ...createTimelineViewSlice(set, get),
    ...createUiSlice(set),
    ...createSelectionSlice(set, get),
    ...createClipsSlice(set, get),
    ...createClipTimingSlice(set),
    ...createClipLookSlice(set),
    ...createClipEffectsSlice(set),
    ...createTracksSlice(set),
    ...createLanesSlice(set),
    ...createLayersSlice(set, get),
    ...createDrawingSlice(set),
    ...createMotionSlice(set, get),
    ...createAudioSlice(set, get),
    ...createImpactsSlice(set, get),
    ...createCanvasSlice(set),
    ...createBlocksSlice(set),
    ...createHistorySlice(set, get, ayudas),
  }

  // las acciones que tocan el documento se envuelven para abrir su paso de historial
  envolverAcciones(acciones, set, get, ayudas.preparar)

  return acciones
})
