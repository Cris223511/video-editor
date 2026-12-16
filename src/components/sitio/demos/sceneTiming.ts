// tiempos compartidos por todas las escenas de la demostración de
// características. viven aparte para que cada escena lea el mismo reloj sin
// importar a las demás ni al componente raíz.

// cada escena se dibuja con el mismo reloj, que da una vuelta completa cada
// once segundos y medio.
// así ninguna escena necesita su propio requestAnimationFrame y todas quedan
// sincronizadas con el resto de la pieza.
//
// el ritmo es pausado a propósito. con vueltas cortas los gestos del cursor se
// atropellaban y no daba tiempo a leer lo que hacía en cada escena
export const CICLO = 11.5

// la vuelta no se gasta entera en moverse. el último segundo y medio es un
// descanso, el reloj de la acción se queda parado en su fotograma final y la
// escena se deja mirar quieta antes de volver a empezar. antes el ciclo
// terminaba y arrancaba de nuevo en el mismo instante, y ese encadenado sin
// respiro era justo lo que hacía que la pieza pareciera acelerada
export const REPOSO = 1.5
export const ACCION = CICLO - REPOSO

// lo que dura el desvanecido con el que las escenas que dejan cosas puestas
// (el rótulo, la figura, la marca) se vacían para poder empezar limpias
export const SALIDA = 0.5

// el bucle no lleva fundido, y es una decisión tomada con las capturas delante.
//
// antes la vuelta empezaba medio segundo antes de que acabara la anterior y se
// mezclaban las dos con opacidad. sobre el papel sonaba a enlace suave, pero en
// pantalla era una imagen doble. al ser dos copias completas de la misma escena
// en momentos distintos, se veían las barras fantasmeadas, dos cabezales y el
// porcentaje del volumen con dos cifras superpuestas. un texto duplicado se lee
// peor que un corte.
//
// lo que de verdad cierra el bucle es que cada escena termine donde empieza, y
// así están escritas. los vaivenes y los senos tienen periodo ACCION, y lo que
// no puede cerrar por su forma, como el cursor o el cabezal, se apaga antes del
// final y vuelve a encenderse ya colocado. sin solape no hay nada que mezclar
export const PERIODO = CICLO

// tramos en los que el puntero se va y vuelve. cada escena termina su ruta en el
// punto donde la empezó, para que la vuelta cierre, y ese regreso quedaba muy
// justo de tiempo. el cursor cruzaba la escena de un tirón y se leía como un
// salto. midiendo los fotogramas, ese tirón era el mayor cambio de imagen de todo
// el ciclo, cinco veces por encima de la media. desapareciendo antes de emprender
// la vuelta, el regreso deja de verse y el enlace se iguala con el resto
// el retiro va atado a la vuelta y no a un número suelto. al alargar el ciclo,
// un valor fijo dejaba al cursor apagado casi tres segundos al final
export const RETIRO = ACCION - 1.1
export const REGRESO = 0.6
