// teclas, acciones y orden de pulsación de la escena de atajos. son datos
// fijos, así que se sacaron del componente que los recorre.

export const ATAJOS = [
  { tecla: 'S', accion: 'Dividir por el cabezal', x: 16, y: 30 },
  { tecla: 'Espacio', accion: 'Reproducir o pausar', x: 38, y: 30 },
  { tecla: '← →', accion: 'Mover el cabezal', x: 16, y: 52 },
  { tecla: 'Ctrl E', accion: 'Exportar el video', x: 38, y: 52 },
]

// la sexta pulsación repite la primera para que el ciclo termine donde empezó
export const ORDEN = [0, 1, 2, 3, 0]
