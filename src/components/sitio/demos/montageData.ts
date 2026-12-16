// listas fijas que dibujan el montaje (clips, herramientas, ajustes y medios).
// van aparte para que los paneles solo se ocupen de pintarlas.

import { Crop, MousePointer2, Palette, Scissors, Sparkles, Type, Volume2, Wand2 } from 'lucide-react'

// los clips ocupan la línea de tiempo casi entera. si se quedaban cortos, la
// mitad derecha de la pista se veía como un hueco muerto
export const CLIPS = [
  { izq: 1, ancho: 34, pista: 0, entra: 1.86, de: '#2f6bd6', a: '#5aa9ff', nombre: 'sierra_01' },
  { izq: 44, ancho: 40, pista: 0, entra: 3.66, de: '#8a5ad6', a: '#c07af0', nombre: 'sierra_02' },
  { izq: 24, ancho: 38, pista: 1, entra: 5.68, de: '#1f8a7a', a: '#4fd0b5', nombre: 'detalle_01' },
]

// las herramientas de la columna izquierda, las mismas que tiene el editor de
// verdad. la que está encendida cambia según lo que se esté haciendo
export const HERRAMIENTAS = [MousePointer2, Scissors, Type, Sparkles, Wand2, Palette, Volume2, Crop]

// dónde cae el botón de texto dentro de la columna, calculado a partir del
// ancho de la barra y de la altura de los iconos que lleva encima. el cursor lo
// necesita para poder ir a pulsarlo, que es de donde sale el rótulo
export const HERRAMIENTA_TEXTO = { indice: 2, x: 4, y: 24 }

// los ajustes de arriba del panel no hacen nada, están para que la mitad
// superior tenga contenido y los medios puedan bajar a ocupar el resto. con tres
// barras seguía sobrando sitio entre la última y el rótulo de Medios, así que
// ahora son cinco, las que de verdad se tocan en un retoque de imagen y sonido
export const AJUSTES = [
  { nombre: 'Brillo', valor: 62 },
  { nombre: 'Contraste', valor: 54 },
  { nombre: 'Saturación', valor: 48 },
  { nombre: 'Temperatura', valor: 41 },
  { nombre: 'Volumen', valor: 38 },
]

// debajo de las barras van dos atajos de los que suele haber en un panel así.
// uno corrige la imagen solo y otro devuelve todo a cero. rellenan la
// franja que quedaba entre la última barra y los medios
export const ATAJOS_AJUSTE = [
  { nombre: 'Auto', activo: true },
  { nombre: 'Restablecer', activo: false },
]

// centros de cada cajita del panel de medios, en porcentaje del lienzo
// completo. el panel ocupa el rango x [8, 27] e y [2, 65] de la escena, y las
// tres cajitas van apiladas a todo lo ancho del panel (por eso comparten la
// misma x, el centro horizontal del panel). la y sale de convertir el centro
// de cada cajita, expresado en porcentaje del panel, a porcentaje de la
// escena con escena_y = 2 + (panel_y / 100) * 63
export const MEDIOS = [
  { x: 17.5, y: 42.3 },
  { x: 17.5, y: 51.5 },
  { x: 17.5, y: 60.6 },
]
