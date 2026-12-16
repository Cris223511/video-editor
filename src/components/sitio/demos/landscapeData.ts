// datos del paisaje de montañas que sirve de fondo a la escena de censura.
// están aparte porque los lee tanto el dibujo en svg como el muestreo del
// mosaico, y los dos tienen que ver exactamente los mismos perfiles.

// el fondo de la escena de censura es un paisaje de montañas. los dos perfiles
// de cordillera se guardan como listas de vértices y se comparten entre la
// silueta que se dibuja en svg y el muestreo del mosaico, así el pixelado tapa
// exactamente el paisaje que hay detrás y no unos colores inventados
export const CIMA_LEJOS = [
  { x: 0, y: 0.54 },
  { x: 0.18, y: 0.45 },
  { x: 0.34, y: 0.56 },
  { x: 0.52, y: 0.43 },
  { x: 0.7, y: 0.54 },
  { x: 0.86, y: 0.47 },
  { x: 1, y: 0.55 },
]
export const CIMA_CERCA = [
  { x: 0, y: 0.73 },
  { x: 0.16, y: 0.61 },
  { x: 0.32, y: 0.75 },
  { x: 0.5, y: 0.58 },
  { x: 0.66, y: 0.72 },
  { x: 0.84, y: 0.62 },
  { x: 1, y: 0.74 },
]
export const CIELO_TOP = [32, 62, 112]
export const CIELO_BASE = [96, 150, 206]
export const MONTE_LEJOS = [74, 106, 158]
export const MONTE_CERCA = [28, 48, 82]
export const SOL_POS = { x: 0.72, y: 0.3 }
