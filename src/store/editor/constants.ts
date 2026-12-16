// valores fijos del editor, como el zoom, las duraciones mínimas, los topes de la multipista y
// las medidas de las cabeceras y las filas. viven juntos para que ningún slice
// repita un número que otro también necesita

export const PX_POR_SEGUNDO_DEFECTO = 60
// mínimo muy bajo para poder alejar mucho: así un clip largo se encoge hasta caber
// de sobra en la línea de tiempo. la regla adapta sola la separación de sus marcas
export const PX_MIN = 2
export const PX_MAX = 400

export const DURACION_MINIMA = 0.1
export const DURACION_MINIMA_CAPA = 0.2

// límites de la multipista: cuántos niveles se permiten y hasta dónde puede
// crecer o encogerse cada uno al estirar su borde inferior
export const MAX_PISTAS = 6
// tope de filas para los carriles de texto y de audio. seis basta de sobra para
// repartir bloques solapados sin que la línea de tiempo crezca de forma absurda
export const MAX_NIVELES = 6

// colores para sombrear los grupos de bloques. al armar un grupo se toma el primero que no esté en
// uso, así dos grupos distintos no se confunden; el usuario luego lo puede cambiar por cualquiera
export const COLORES_GRUPO = ['#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#06b6d4', '#ef4444', '#84cc16', '#3b82f6']
export const ALTO_PISTA_BASE = 64
export const ALTO_FILA_MAX = 120
// altura con la que nace cada carril, que además es su mínimo: se puede agrandar
// arrastrando pero no achicar por debajo de esto, porque más pequeño el rótulo y
// la onda ya no se leen. cada tipo trae la suya
export const ALTO_FILA_DEF: Record<'audio' | 'texto', number> = {
  audio: 32,
  texto: 36,
}

export const ANCHO_CABECERAS_MIN = 120
export const ANCHO_CABECERAS_MAX = 360
export const ALTO_PISTA_MIN = 40
export const ALTO_PISTA_MAX = 160
