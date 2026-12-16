import type { StoreApi } from 'zustand'
import type { EstadoEditor } from './state'

// estado del clip al empezar un arrastre de recorte o de velocidad. arrastrar
// midiendo el desplazamiento total desde este punto de partida, en vez de sumar
// deltas fotograma a fotograma, evita que el recorte se descuadre cuando el
// cursor se pasa del límite y luego vuelve
export type BaseRecorte = {
  inicio: number
  duracion: number
  recorteInicio: number
  velocidad: number
  duracionFuente: number
}

export type Herramienta =
  | 'proyecto'
  | 'transiciones'
  | 'texto'
  | 'audio'
  | 'censura'
  | 'velocidad'
  | 'tono'
  | 'efectos'
  | 'lienzo'
  | 'marco'
  | 'figura'
  | 'dibujar'
  | 'transformar'
  | 'recortar'

// las tres secciones que conviven en la línea de tiempo, cada una con sus filas.
// las figuras y las imágenes dejaron de tener carril propio: ahora viven dentro
// de las pistas de video, como un clip más, y su campo nivel apunta a esa pista
export type Carril = 'video' | 'audio' | 'texto'

// la función set de zustand y el lector get, tipados contra el estado completo. cada slice los
// recibe de la raíz y puede leer o escribir cualquier campo, igual que cuando todo vivía en un solo literal
export type Ajustar = StoreApi<EstadoEditor>['setState']
export type Obtener = StoreApi<EstadoEditor>['getState']
