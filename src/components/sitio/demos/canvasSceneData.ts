// proporciones y paradas del guion de la escena de lienzo. son datos fijos y se
// leen en cada fotograma, así que viven fuera del componente.

// de cada proporción se guarda el alto que ocupa dentro del visor y su
// relación real. el ancho no se escribe, sale de la propia relación, que es lo
// único que garantiza que un 1:1 se vea cuadrado. antes ancho y alto iban
// sueltos y el encuadre cuadrado salía claramente apaisado
export const FORMAS = [
  { alto: 60, r: 16 / 9, nombre: '16:9', x: 30, res: '1920 x 1080', uso: 'Pantalla y web' },
  { alto: 82, r: 1, nombre: '1:1', x: 50, res: '1080 x 1080', uso: 'Publicación cuadrada' },
  { alto: 92, r: 9 / 16, nombre: '9:16', x: 70, res: '1080 x 1920', uso: 'Vertical para móvil' },
]

// paradas del guion. cada una dice a qué proporción se salta y cuándo. entre
// una y otra pasan más de dos segundos, tiempo de sobra para ver el reencuadre
// y leer los datos que cambian debajo
export const PARADAS = [
  { t: 0, i: 0 },
  { t: 2.1, i: 1 },
  { t: 4.5, i: 2 },
  { t: 6.9, i: 0 },
]
