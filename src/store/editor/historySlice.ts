import { PX_POR_SEGUNDO_DEFECTO } from './constants'
import { metaPista } from './helpers'
import { Ajustar, Obtener } from './types'
import type { Documento } from './state'
import type { AyudasHistorial } from './history'

// las pilas de deshacer y rehacer, expuestas a través de las ayudas compartidas que crea la raíz, y el reinicio del proyecto entero

export interface HistorySlice {
  // historial de deshacer y rehacer. cada entrada es una instantánea del
  // documento (solo lo editable), sin la selección ni el cabezal ni el zoom
  pasado: Documento[]

  futuro: Documento[]

  // guarda el estado actual antes de una edición. se usa una sola vez por gesto:
  // varias llamadas seguidas de un mismo arrastre se funden en un único paso
  capturar: () => void

  // marca que el gesto en curso terminó, para que la siguiente edición abra un
  // paso nuevo aunque llegue enseguida. la dispara el soltar del ratón o la tecla
  finGesto: () => void

  // abre un paso de historial continuo mientras se escribe en un campo, para que
  // toda la edición cuente como uno solo; se cierra con finGesto al perder el foco
  abrirGesto: () => void

  deshacer: () => void
  rehacer: () => void

  // vacía el documento por completo y borra el historial, para estrenar un
  // proyecto en blanco sin que quede nada del anterior
  reiniciar: () => void
}

export const createHistorySlice = (set: Ajustar, _get: Obtener, ayudas: AyudasHistorial): HistorySlice => ({
  // las pilas arrancan vacías, y las acciones de historial son las ayudas que construye la raíz del store
  pasado: [],
  futuro: [],
  capturar: ayudas.preparar,
  finGesto: ayudas.finGesto,
  abrirGesto: ayudas.abrirGesto,
  deshacer: ayudas.deshacer,
  rehacer: ayudas.rehacer,

  // devuelve el documento a su estado de estreno. se usa al crear un proyecto
  // nuevo, para que no arrastre nada del que estaba abierto antes: ni clips, ni
  // capas, ni audios, ni el historial de deshacer
  reiniciar: () =>
    set({
      pista: { id: 'video-1', tipo: 'video', clips: [] },
      numPistas: 1,
      altosPista: [64],
      pistasMeta: [metaPista(1)],
      nivelesTexto: 1,
      altoFilaAudio: 32,
      altoFilaTexto: 36,
      nivelesAudio: 1,
      ordenCarriles: ['video', 'audio', 'texto'],
      capas: [],
      impactos: [],
      playhead: 0,
      reproduciendo: false,
      clipSeleccionado: null,
      capaSeleccionada: null,
      capasSeleccionadas: [],
      regionSeleccionada: null,
      impactoSeleccionado: null,
      pxPorSegundo: PX_POR_SEGUNDO_DEFECTO,
      resolucion: { ancho: 1920, alto: 1080 },
      resolucionAuto: { ancho: 1920, alto: 1080 },
      lienzoManual: false,
      colorFondo: '#000000',
      fondo: 'color',
      desenfoqueFondo: 45,
      fondoGiro: 0,
      marco: { tipo: 'ninguno', color: '#ffffff', grosor: 30, radio: 40 },
      volumenGlobal: 1,
      audioRegiones: [],
      audios: [],
      grabandoMovimiento: false,
      grabacionActiva: false,
      capaGrabando: null,
      respaldoGrabacion: null,
      dibujandoMascara: false,
      insercionPista: null,
      guiaImantado: null,
      moviendoVisor: false,
      recorteRapido: false,
      pasado: [],
      futuro: [],
    }),
})
