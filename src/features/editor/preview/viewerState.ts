// valores que el visor deriva del cabezal en cada render: qué transición pide lienzo, los velos que
// la acompañan y el efecto combinado de los impactos. son cálculos puros, sin hooks ni refs

import { Clip } from '../../../types/timeline'
import { Impacto } from '../../../types/impacto'
import { anterior, posterior, progreso, progresoSalida, esTransicionGlobal, efectoGlobalTrans, CruceCentrado } from '../../../lib/transiciones/pintar'
import { estadoImpactosEn } from '../../../lib/impactos/catalogo'
import { buscarTransicion } from '../../../lib/transiciones/catalogo'

export function estadoTransicion(
  activo: Clip | null,
  clipsOrdenados: Clip[],
  phVista: number,
  cruceGeom: CruceCentrado | null,
) {
  // las transiciones de mezcla y el corte los resuelve el propio elemento de
  // video con su opacidad, que es más fluido. las que mueven o recortan la
  // imagen necesitan lienzo, así que solo ahí se enciende
  const pTrans = activo ? progreso(activo, phVista) : 1
  const tecnicaActual = activo ? buscarTransicion(activo.transicion.tipo).tecnica : 'corte'

  // transición que abre o cierra un solo clip contra el fondo (sin otro clip pegado):
  // su velo o su desenfoque se aplican sobre TODA la composición, no solo sobre el
  // video, para que también tapen la censura, el texto y las figuras que van por encima.
  // entre dos clips la transición sigue por el canvas, donde conviven los dos planos
  const anteriorAct = activo ? anterior(activo, clipsOrdenados) : null
  const posteriorAct = activo ? posterior(activo, clipsOrdenados) : null
  const tecSal =
    activo?.transicionSalida && activo.transicionSalida.tipo !== 'ninguna'
      ? buscarTransicion(activo.transicionSalida.tipo).tecnica
      : 'corte'
  const qTrans = activo ? progresoSalida(activo, phVista) : 1

  // el canvas de la transición se enciende tanto para la de ENTRADA como para la de
  // SALIDA. antes solo miraba la de entrada, así que una transición de salida con forma
  // (redondeado, barridos, puertas) no se animaba: el video se veía entero durante toda
  // su ventana y solo cortaba de golpe al final, dando la sensación de que "iba rápido"
  // y de que no respetaba el largo estirado. las globales de un plano aislado (negro,
  // desenfoque, flash) no usan el canvas: su velo se pinta encima de todo, aparte
  // cuando el clip tiene un plano ANTERIOR, su transición de entrada es en realidad un cruce
  // CENTRADO en el corte, y de eso ya se encarga cruceGeom dentro de su ventana [corte−medio,
  // corte+medio]. fuera de esa ventana el clip va entero y NO se le vuelve a aplicar la entrada:
  // si no, al pasar el corte la lógica de entrada no centrada seguía corriendo hasta corte+dur y
  // repetía el velo (un fundido a blanco daba un parpadeo blanco justo al terminar el cruce). por
  // eso la entrada por lienzo solo se enciende cuando el clip abre contra el fondo, sin anterior
  const conLienzoEntrada =
    !anteriorAct &&
    pTrans < 1 &&
    tecnicaActual !== 'corte' &&
    tecnicaActual !== 'opacidad' &&
    !esTransicionGlobal(tecnicaActual)
  const conLienzoSalida =
    qTrans < 1 &&
    tecSal !== 'corte' &&
    tecSal !== 'opacidad' &&
    !(esTransicionGlobal(tecSal) && !posteriorAct)
  // además, un cruce centrado geométrico entre dos clips también se pinta en el canvas,
  // aunque el cabezal aún esté en el primer clip (antes del corte): por eso se enciende con
  // cruceGeom, no solo con la transición del clip activo
  const conLienzo = conLienzoEntrada || conLienzoSalida || !!cruceGeom
  return { pTrans, tecnicaActual, anteriorAct, posteriorAct, tecSal, qTrans, conLienzo }
}

export type EstadoTransicion = ReturnType<typeof estadoTransicion>

export function velosTransicion(
  activo: Clip | null,
  transicion: EstadoTransicion,
  lienzoRect: { w: number; h: number },
) {
  const { pTrans, tecnicaActual, anteriorAct, posteriorAct, tecSal, qTrans } = transicion
  // velo y desenfoque de una transición que abre o cierra un clip aislado, ya calculado
  // en píxeles del lienzo. se aplican sobre toda la composición (video y capas), no solo
  // sobre el video. entre dos clips la transición sigue por el canvas
  const ladoMenor = Math.min(lienzoRect.w, lienzoRect.h)
  const entGlobal =
    activo && !anteriorAct && pTrans < 1 && esTransicionGlobal(tecnicaActual)
      ? efectoGlobalTrans(tecnicaActual, pTrans, true, ladoMenor, activo.transicion?.intensidad)
      : null
  const salGlobal =
    activo && !posteriorAct && qTrans < 1 && esTransicionGlobal(tecSal)
      ? efectoGlobalTrans(tecSal, qTrans, false, ladoMenor, activo.transicionSalida?.intensidad)
      : null
  const veloEnt = entGlobal?.veloOpacidad ?? 0
  const veloSal = salGlobal?.veloOpacidad ?? 0
  const veloTransOpacidad = Math.max(veloEnt, veloSal)
  const veloTransColor = veloEnt >= veloSal ? entGlobal?.veloColor ?? '#000' : salGlobal?.veloColor ?? '#000'
  const blurTrans = (entGlobal?.blur ?? 0) + (salGlobal?.blur ?? 0)
  return { veloTransOpacidad, veloTransColor, blurTrans }
}

export function estadoImpacto(impactos: Impacto[], phVista: number, lienzoRect: { w: number; h: number }) {
  // efecto combinado de los impactos activos en este instante: deforma el cuadro
  // entero (clip y lo que tenga delante) y puede echarle un velo. va en tiempo
  // real, sin suavizado, para que el golpe se sienta seco
  const imp = estadoImpactosEn(impactos, phVista)
  // desenfoque direccional (barrido) del impacto de Movimiento, en píxeles del lienzo. si lo hay,
  // el filtro pasa a ser un feGaussianBlur SOLO en ese eje (estela), no el blur redondo de siempre
  const impBlurX = imp.desenfoqueX * lienzoRect.h
  const impBlurY = imp.desenfoqueY * lienzoRect.h
  const impDireccional = impBlurX > 0.1 || impBlurY > 0.1
  const impactoActivo = imp.escala !== 1 || imp.desenfoque > 0 || impDireccional || imp.x !== 0 || imp.y !== 0
  const impactoTransform = impactoActivo
    ? `scale(${imp.escala}) translate(${imp.x * lienzoRect.h}px, ${imp.y * lienzoRect.h}px)`
    : ''
  const impactoFiltro = impDireccional
    ? 'url(#ve-imp-mov)'
    : imp.desenfoque > 0
      ? `blur(${(imp.desenfoque * lienzoRect.h).toFixed(2)}px)`
      : undefined
  return { imp, impBlurX, impBlurY, impDireccional, impactoActivo, impactoTransform, impactoFiltro }
}
