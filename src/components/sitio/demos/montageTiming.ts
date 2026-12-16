// guion y tiempos de la demostración de montaje. se guardan aparte para que el
// reloj, el cursor y los paneles lean los mismos números sin importarse entre sí.

// el guion completo, con lo que ocurre en cada tramo. cada paso arranca donde
// acaba el anterior, así que cambiar una duración no descuadra el resto.
// ojo con estos cortes. no van en el instante en que el clip toca la pista sino
// un poco después, cuando su animación de entrada ya terminó. si se ponen justo
// en el impacto, el pie de foto anuncia el clip siguiente mientras el anterior
// todavía se está dibujando y la pieza se contradice sola
export const GUION = [
  { hasta: 2.31, texto: 'Traes un archivo desde tu carpeta' },
  { hasta: 4.1, texto: 'Colocas el siguiente al lado' },
  { hasta: 6.1, texto: 'Y el tercero en otro nivel' },
  { hasta: 8.35, texto: 'Estiras un clip para ajustar su duración' },
  { hasta: 10.1, texto: 'Añades un rótulo sobre la imagen' },
  { hasta: 13.5, texto: 'Reproduces el video terminado' },
]
export const TOTAL = 13.5
// el montaje se arma durante los primeros diez segundos y a partir de ahí el
// cabezal recorre la reproducción. esa pasada se dejó más larga a propósito
// para que la línea de tiempo avance un poco más despacio y se lea mejor. lo que
// queda hasta el final de la vuelta es un descanso con el resultado a la vista.
// sin ese alto la pieza encadenaba una vuelta con la siguiente y el ojo no
// llegaba a quedarse con el montaje terminado
export const ACCION = 12.2
// factor por el que se estira la duración real de cada vuelta. por encima de 1 va
// más despacio, sin cambiar nada de lo que ocurre dentro del ciclo
export const RITMO = 1.3
// margen de cortesía al final y al principio del ciclo. en esos segundos la
// escena se atenúa y vuelve, así el salto del reloj queda tapado
export const RETORNO = 0.75
