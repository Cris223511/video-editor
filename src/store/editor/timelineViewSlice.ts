import { duracionProyecto } from '../../lib/timeline/clips'
import { PX_POR_SEGUNDO_DEFECTO, PX_MIN, PX_MAX, ANCHO_CABECERAS_MIN, ANCHO_CABECERAS_MAX } from './constants'
import { zoomParaEncuadrar } from './helpers'
import { Ajustar, Obtener } from './types'

// aquí vive todo lo que se ve de la línea de tiempo pero no se guarda en el proyecto, como el cabezal, la reproducción y el zoom,
// además de lo transitorio que aparece mientras se arrastran bloques (guías, filas resaltadas y fantasmas). nada de esto entra al historial

export interface TimelineViewSlice {
  playhead: number
  reproduciendo: boolean
  pxPorSegundo: number

  // ancho útil en píxeles del área de clips, medido en vivo desde la interfaz.
  // sirve para calcular el zoom que encuadra un video recién soltado sin que el
  // usuario tenga que alejar a mano
  anchoTimeline: number

  // ancho de la columna de cabeceras de la línea de tiempo, ajustable arrastrando
  // su borde. es una preferencia de vista, no del documento, así que no entra en el
  // historial ni se guarda por proyecto
  anchoCabeceras: number

  // guía celeste que aparece mientras se arrastra un clip sobre la separación
  // entre dos niveles: guarda el índice donde nacería la pista nueva, o null si
  // ahora mismo no se está apuntando a ninguna separación
  insercionPista: number | null

  // lo mismo pero para los carriles de audio y de texto: la fila nueva que nacería
  // al soltar un bloque de audio o de texto sobre una separación. cada uno lleva la
  // suya para poder dibujar su guía celeste, igual que la de las pistas de video
  insercionAudio: number | null

  insercionTexto: number | null

  // fila de audio o de texto que queda iluminada cuando el cursor pasa por encima
  // de una fila existente al mover un bloque. es el aviso de "aquí cae", el mismo
  // gesto que hace la pista de video con el clip. va aparte de la guía de fila
  // nueva: o se pinta la separación con la línea, o se sombrea la fila entera
  filaAudioResaltada: number | null

  filaTextoResaltada: number | null

  // lo que se está arrastrando ahora mismo por la línea de tiempo, para dibujar la
  // etiqueta que acompaña al cursor. null cuando no hay ningún gesto en marcha
  arrastreVivo: { etiqueta: string; x: number; y: number } | null

  // mientras se arrastra el separador que ancha o achica la columna de cabeceras, se
  // congelan las animaciones de posición de los bloques: si no, cada bloque se desliza
  // con suavizado detrás del cursor en vez de pegarse al ancho nuevo al instante
  congelarLayout: boolean

  // se enciende mientras se arrastra un CONJUNTO de bloques a la vez: durante ese gesto todos
  // los bloques seleccionados apagan su suavizado de posición, para que sigan al cursor a la par
  // y no parezca que se separan y se vuelven a juntar (solo el que iniciaba el gesto lo apagaba)
  arrastreBloques: boolean

  // instante que el visor muestra por encima del cabezal mientras se recorta un clip: así se ve
  // el fotograma del borde que se está arrastrando (con toda su edición) para saber desde dónde se
  // recorta. null cuando no se está recortando, y entonces manda el cabezal como siempre
  previsualizacion: number | null

  // silueta fantasma de la copia mientras se arrastra un clip con Alt: dónde caería
  // (pista y segundo), cuánto mide y si el sitio está libre. la copia no se crea hasta
  // soltar en un hueco válido, así que hasta entonces esto es solo una vista previa
  fantasmaDup: { inicio: number; pista: number; duracion: number; valido: boolean } | null

  // instante (en segundos) donde se dibuja la línea guía del imantado mientras se
  // mueve o recorta un bloque. queda en null cuando no hay ningún enganche activo
  guiaImantado: number | null

  // true mientras se arrastra, redimensiona o recorta un elemento en el visor. el
  // visor lo usa para quitar el suavizado del transform durante el gesto, para que
  // la imagen siga al cursor uno a uno en vez de ir con retraso
  moviendoVisor: boolean

  // recorte rápido: se enciende al hacer doble clic sobre un clip que ya tiene un
  // recorte, para editarlo en el visor sin abrir el panel de la derecha. un clic
  // simple no lo activa (solo selecciona), y se apaga al soltar la selección
  recorteRapido: boolean

  setAnchoTimeline: (px: number) => void
  setAnchoCabeceras: (ancho: number) => void
  irA: (t: number) => void
  reproducir: () => void
  pausar: () => void
  alternarReproduccion: () => void
  aplicarZoom: (factor: number) => void

  // ajusta el zoom para que todo el proyecto quepa en el ancho visible de la línea de tiempo
  ajustarZoomAlAncho: () => void

  setInsercionPista: (indice: number | null) => void
  setInsercionAudio: (nivel: number | null) => void
  setInsercionTexto: (nivel: number | null) => void
  setFilaAudioResaltada: (nivel: number | null) => void
  setFilaTextoResaltada: (nivel: number | null) => void
  setArrastreVivo: (a: { etiqueta: string; x: number; y: number } | null) => void
  setCongelarLayout: (v: boolean) => void
  setArrastreBloques: (v: boolean) => void
  setPrevisualizacion: (t: number | null) => void
  setFantasmaDup: (f: { inicio: number; pista: number; duracion: number; valido: boolean } | null) => void
  setGuiaImantado: (segundo: number | null) => void
  setMoviendoVisor: (v: boolean) => void
  setRecorteRapido: (v: boolean) => void
}

export const createTimelineViewSlice = (set: Ajustar, get: Obtener): TimelineViewSlice => ({
  playhead: 0,
  reproduciendo: false,
  pxPorSegundo: PX_POR_SEGUNDO_DEFECTO,
  anchoTimeline: 0,
  anchoCabeceras: 176,
  insercionPista: null,
  insercionAudio: null,
  insercionTexto: null,
  filaAudioResaltada: null,
  filaTextoResaltada: null,
  arrastreVivo: null,
  congelarLayout: false,
  arrastreBloques: false,
  previsualizacion: null,
  fantasmaDup: null,
  guiaImantado: null,
  moviendoVisor: false,
  recorteRapido: false,
  setAnchoTimeline: (px) => set({ anchoTimeline: px }),

  setAnchoCabeceras: (ancho) =>
    set({ anchoCabeceras: Math.round(Math.min(ANCHO_CABECERAS_MAX, Math.max(ANCHO_CABECERAS_MIN, ancho))) }),

  irA: (t) =>
    // el cabezal se mueve libremente por el tiempo, incluso más allá del último
    // clip o con la pista vacía: hace falta para posicionarse antes de soltar un
    // medio o para dejar el cabezal donde empezará el siguiente. antes se topaba
    // con la duración total, que en una pista sin clips vale cero y dejaba el
    // cabezal clavado en el origen sin poder arrastrarlo
    set(() => ({ playhead: Math.max(0, t) })),

  reproducir: () =>
    set((s) => {
      // la duración cuenta también las capas y los audios, así que un montaje sin
      // ningún video (solo un texto o un dibujo) también se puede reproducir
      const total = duracionProyecto(s.pista.clips, s.capas, s.audios, s.audioRegiones)
      if (total === 0) return {}
      // si el cabezal está en el final (o a un pelo de él), se reinicia al inicio para
      // volver a reproducir el montaje entero. la reproducción real no siempre deja el
      // cabezal clavado en el total exacto: por el redondeo de los tiempos del video
      // se queda unas centésimas antes, y sin este margen darle play no reiniciaba
      const playhead = s.playhead >= total - 0.08 ? 0 : s.playhead
      return { reproduciendo: true, playhead }
    }),

  pausar: () => set({ reproduciendo: false }),
  alternarReproduccion: () => (get().reproduciendo ? get().pausar() : get().reproducir()),

  aplicarZoom: (factor) =>
    set((s) => ({
      pxPorSegundo: Math.max(PX_MIN, Math.min(PX_MAX, s.pxPorSegundo * factor)),
    })),

  // pone el zoom para que TODO el proyecto quepa en el ancho visible de la línea de tiempo, de una
  // vez, sin tener que alejar a mano. es el botón de "ajustar al ancho"
  ajustarZoomAlAncho: () =>
    set((s) => {
      const total = duracionProyecto(s.pista.clips, s.capas, s.audios, s.audioRegiones)
      const px = zoomParaEncuadrar(total, s.anchoTimeline)
      return px ? { pxPorSegundo: px } : {}
    }),

  setInsercionPista: (indice) => set({ insercionPista: indice }),
  setInsercionAudio: (nivel) => set({ insercionAudio: nivel }),
  setInsercionTexto: (nivel) => set({ insercionTexto: nivel }),
  setFilaAudioResaltada: (nivel) => set({ filaAudioResaltada: nivel }),
  setFilaTextoResaltada: (nivel) => set({ filaTextoResaltada: nivel }),
  setArrastreVivo: (a) => set({ arrastreVivo: a }),
  setCongelarLayout: (v) => set({ congelarLayout: v }),
  setArrastreBloques: (v) => set({ arrastreBloques: v }),
  setPrevisualizacion: (t) => set({ previsualizacion: t }),
  setFantasmaDup: (f) => set({ fantasmaDup: f }),
  setGuiaImantado: (segundo) => set({ guiaImantado: segundo }),
  setMoviendoVisor: (v) => set({ moviendoVisor: v }),
  setRecorteRapido: (v) => set({ recorteRapido: v }),
})
