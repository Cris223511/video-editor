import { duracionTotal } from '../../lib/timeline/clips'
import { DURACION_MINIMA } from './constants'
import { inicioSinSolape, huecoMasCercano } from './gaps'
import { duracionMinimaCon, limitarTransiciones } from './transitionLimits'
import { BaseRecorte, Ajustar } from './types'

// dónde está cada clip y cuánto dura. cubre moverlo en el tiempo, recortarlo, dividirlo, cerrar huecos, estirar su velocidad y llevarlo a otra pista

export interface ClipTimingSlice {
  moverClip: (id: string, nuevoInicio: number) => void

  recortarClip: (
    id: string,
    lado: 'inicio' | 'fin',
    deltaSegundos: number,
    base?: BaseRecorte,
  ) => void

  estirarVelocidad: (
    id: string,
    lado: 'inicio' | 'fin',
    deltaSegundos: number,
    base?: BaseRecorte,
  ) => void

  setVelocidadClip: (id: string, velocidad: number) => void
  dividirEnCabezal: () => void
  cerrarHueco: (desde: number, pista: number) => void
  moverClipAPista: (id: string, pista: number) => void

  // lleva un clip a otro nivel sin pedirle permiso al hueco: si en ese tramo hay otros clips, los
  // empuja hacia la derecha en cadena para hacerle sitio, en vez de rechazarlo o desviarlo
  moverClipAPistaEmpujando: (id: string, pista: number) => void
}

export const createClipTimingSlice = (set: Ajustar): ClipTimingSlice => ({
  moverClip: (id, nuevoInicio) =>
    set((s) => {
      const clip = s.pista.clips.find((c) => c.id === id)
      if (!clip) return {}
      // los clips no se solapan en una misma pista: el inicio se topa con el vecino
      const otros = s.pista.clips.filter((c) => c.id !== id && c.pista === clip.pista)
      const ajustado = inicioSinSolape(otros, Math.max(0, nuevoInicio), clip.duracion, clip.inicio)
      if (ajustado === null) return {}
      const inicio = ajustado
      const delta = inicio - clip.inicio
      // al pegar este clip contra un vecino que antes estaba separado se forma una junta
      // nueva. las transiciones que había en esos bordes eran contra el fondo (fundido de
      // salida del de la izquierda o de entrada del de la derecha), y al juntarse ya no
      // aplican, así que se borran las dos: queda un corte limpio y desde ahí se puede
      // poner un cruce si se quiere
      const iniViejo = clip.inicio
      const finViejo = clip.inicio + clip.duracion
      const fin = inicio + clip.duracion
      const pegado = (a: number, b: number) => Math.abs(a - b) < 0.05
      // vecinos pegados en la posición NUEVA
      const izq = otros.find((c) => pegado(c.inicio + c.duracion, inicio))
      const der = otros.find((c) => pegado(c.inicio, fin))
      // junta NUEVA: antes este clip no estaba pegado a ese vecino
      const juntaIzq = izq && !pegado(izq.inicio + izq.duracion, iniViejo) ? izq.id : null
      const juntaDer = der && !pegado(der.inicio, finViejo) ? der.id : null
      // vecinos que estaban pegados en la posición VIEJA. si tras mover ya NO quedan pegados a
      // este clip, la junta se ROMPIÓ y su cruce (guardado en la entrada del que relevaba) deja
      // de tener sentido: se borra. la junta de la izquierda era la ENTRADA de este clip; la de
      // la derecha, la entrada del vecino de la derecha
      const izqViejo = otros.find((c) => pegado(c.inicio + c.duracion, iniViejo))
      const derViejo = otros.find((c) => pegado(c.inicio, finViejo))
      const rotaIzq = !!izqViejo && !pegado(izqViejo.inicio + izqViejo.duracion, inicio)
      const rotaDer = !!derViejo && !pegado(derViejo.inicio, fin)
      const hayTr = (tr?: { tipo: string }) => !!tr && tr.tipo !== 'ninguna' && tr.tipo !== 'corte'
      // el cruce que se CONSERVA al formar una junta L -> R: manda la SALIDA del clip de la izquierda
      // (la transición que tenía al final); si no había, se respeta la ENTRADA del de la derecha; y si
      // ninguno traía nada, queda un corte limpio. el cruce vive en la entrada del clip de la derecha.
      // así, pegar un clip que tiene transición al final la convierte en el cruce entre los dos, en vez
      // de borrarla, y editar cualquiera de los dos lados toca ese mismo cruce
      const cruceDe = (salidaL?: typeof clip.transicionSalida, entradaR?: typeof clip.transicion) =>
        hayTr(salidaL) ? salidaL! : hayTr(entradaR) ? entradaR! : { tipo: 'ninguna' as const, duracion: entradaR?.duracion ?? 0.5 }
      const sinEntrada = (c: typeof clip) => ({ ...c, transicion: { tipo: 'ninguna' as const, duracion: c.transicion.duracion } })
      const sinSalida = (c: typeof clip) => ({ ...c, transicionSalida: undefined })
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            let nc = c
            if (c.id === id) {
              nc = { ...nc, inicio }
              // junta NUEVA por la izquierda: la salida del vecino de la izquierda (o la propia entrada)
              // se convierte en el cruce, que se guarda en la entrada de este clip. si la junta se
              // ROMPIÓ, ese cruce ya no tiene sentido y se borra
              if (juntaIzq && izq) nc = { ...nc, transicion: cruceDe(izq.transicionSalida, clip.transicion) }
              else if (rotaIzq) nc = sinEntrada(nc)
              // junta NUEVA por la derecha: la salida de este clip se muda a la entrada del vecino derecho
              if (juntaDer) nc = sinSalida(nc)
            }
            // el vecino de la izquierda cede su salida (ya quedó guardada como la entrada de este clip)
            if (juntaIzq && c.id === juntaIzq) nc = sinSalida(nc)
            // el vecino de la derecha recibe el cruce en su entrada: la salida de este clip, o su propia
            // entrada si este no traía salida
            if (juntaDer && der && c.id === juntaDer) nc = { ...nc, transicion: cruceDe(clip.transicionSalida, der.transicion) }
            // junta ROTA por la derecha: el vecino viejo de la derecha pierde su entrada (era el cruce)
            if (rotaDer && derViejo && c.id === derViejo.id) nc = sinEntrada(nc)
            return nc
          }),
        },
        // el audio separado de este clip se desplaza lo mismo, para que no se
        // despegue del video con el que va acoplado
        audios: delta
          ? s.audios.map((a) =>
              a.vinculadoA === id ? { ...a, inicio: Math.max(0, a.inicio + delta) } : a,
            )
          : s.audios,
      }
    }),

  recortarClip: (id, lado, delta, base) =>
    set((s) => {
      const clips = s.pista.clips.map((c) => {
        if (c.id !== id) return c
        // el punto de partida es el estado del clip cuando arrancó el gesto; si
        // no llega (por ejemplo desde un atajo), se usa el estado actual. delta
        // es el desplazamiento total del cursor desde ese arranque, no un paso
        const b = base ?? c
        const v = b.velocidad
        // si el clip tiene transiciones, no se le deja encoger tanto como para que la de
        // entrada y la de salida se pisen: se reserva sitio para las dos
        const minDur = duracionMinimaCon(c, DURACION_MINIMA)
        if (lado === 'inicio') {
          // delta va en segundos de la pista; el punto de entrada en la fuente
          // avanza a razón de la velocidad. el borde derecho queda fijo
          const dMin = -b.recorteInicio / v
          const dMax = b.duracion - minDur
          const d = Math.max(dMin, Math.min(delta, dMax))
          const inicio = b.inicio + d
          if (inicio >= 0) {
            return limitarTransiciones({
              ...c,
              inicio,
              duracion: b.duracion - d,
              recorteInicio: b.recorteInicio + d * v,
            })
          }
          // el borde izquierdo llegó al arranque de la pista. en lugar de dejar
          // que el clip se salga por la izquierda, se clava en cero y lo que
          // quedaba de gesto se gasta alargándolo por el borde derecho, mientras
          // haya fuente. como todo se calcula desde el estado inicial y el
          // desplazamiento total, volver atrás sin soltar lo encoge otra vez
          const dTope = -b.inicio
          const sobra = dTope - d
          const entrada = b.recorteInicio + dTope * v
          const duracionTope = b.duracion - dTope
          // cuánto puede crecer por la derecha sin pasarse del final del material
          const margen = Math.max(0, (b.duracionFuente - entrada) / v - duracionTope)
          return limitarTransiciones({
            ...c,
            inicio: 0,
            duracion: duracionTope + Math.min(sobra, margen),
            recorteInicio: entrada,
          })
        }
        // borde derecho: no puede pasar del final del video fuente
        const dMin = minDur - b.duracion
        const dMax = (b.duracionFuente - b.recorteInicio) / v - b.duracion
        const d = Math.max(dMin, Math.min(delta, dMax))
        return limitarTransiciones({ ...c, duracion: b.duracion + d })
      })
      return { pista: { ...s.pista, clips }, playhead: Math.min(s.playhead, duracionTotal(clips)) }
    }),

  estirarVelocidad: (id, lado, delta, base) =>
    set((s) => {
      const clips = s.pista.clips.map((c) => {
        if (c.id !== id) return c
        // igual que en el recorte, se parte del estado que tenía el clip al
        // empezar el gesto y se aplica el desplazamiento total; así pasarse del
        // límite y volver no deja la velocidad descuadrada
        const b = base ?? c
        // los segundos reales de fuente que consume el clip no varían al estirar
        // con alt; lo que cambia es cuánto tiempo de pista ocupan, y de ahí sale
        // la nueva velocidad. estirar reparte el mismo trozo en más tiempo (más
        // lento) y encoger lo comprime en menos (más rápido)
        const consumidoFuente = b.duracion * b.velocidad
        if (lado === 'inicio') {
          // por el borde izquierdo el inicio se desplaza junto con la duración,
          // porque el final del clip permanece clavado en su sitio
          let duracionNueva = b.duracion - delta
          // la duración queda atada al rango de velocidad admitido (0.25 a 4x),
          // el mismo que ofrece el panel de velocidad
          const durMin = consumidoFuente / 4
          const durMax = consumidoFuente / 0.25
          duracionNueva = Math.max(durMin, Math.min(duracionNueva, durMax))
          let corrimiento = b.duracion - duracionNueva
          // el clip no puede empezar antes del cero de la línea de tiempo
          if (b.inicio + corrimiento < 0) {
            corrimiento = -b.inicio
            duracionNueva = b.duracion - corrimiento
          }
          return limitarTransiciones({
            ...c,
            inicio: b.inicio + corrimiento,
            duracion: duracionNueva,
            velocidad: consumidoFuente / duracionNueva,
          })
        }
        // borde derecho: el inicio no se mueve, solo se estira o encoge el final
        let duracionNueva = b.duracion + delta
        const durMin = consumidoFuente / 4
        const durMax = consumidoFuente / 0.25
        duracionNueva = Math.max(durMin, Math.min(duracionNueva, durMax))
        return limitarTransiciones({ ...c, duracion: duracionNueva, velocidad: consumidoFuente / duracionNueva })
      })
      return { pista: { ...s.pista, clips }, playhead: Math.min(s.playhead, duracionTotal(clips)) }
    }),

  setVelocidadClip: (id, velocidad) =>
    set((s) => {
      const v = Math.max(0.25, Math.min(4, velocidad))
      const clips = s.pista.clips.map((c) => {
        if (c.id !== id) return c
        // se conserva el mismo trozo de fuente y se recalcula lo que ocupa en la
        // pista, igual que al cambiar la velocidad en un editor de escritorio
        const consumidoFuente = c.duracion * c.velocidad
        return limitarTransiciones({ ...c, velocidad: v, duracion: consumidoFuente / v })
      })
      return { pista: { ...s.pista, clips }, playhead: Math.min(s.playhead, duracionTotal(clips)) }
    }),

  dividirEnCabezal: () =>
    set((s) => {
      const t = s.playhead
      const idx = s.pista.clips.findIndex(
        (c) => t > c.inicio + DURACION_MINIMA && t < c.inicio + c.duracion - DURACION_MINIMA,
      )
      if (idx === -1) return {}
      const c = s.pista.clips[idx]
      const offset = t - c.inicio
      // el corte no debe inventar transiciones en el punto donde se parte. la de ENTRADA vive al
      // arranque del clip, así que se queda con la primera mitad; la de SALIDA vive al final, así que
      // pasa a la segunda. la primera pierde su salida y la segunda su entrada, para que el nuevo
      // borde entre las dos mitades quede como un corte seco y no como un cruce que nadie pidió
      const primera = { ...c, duracion: offset, transicionSalida: undefined }
      const segunda = {
        ...c,
        id: crypto.randomUUID(),
        inicio: c.inicio + offset,
        recorteInicio: c.recorteInicio + offset * c.velocidad,
        duracion: c.duracion - offset,
        transicion: { tipo: 'ninguna' as const, duracion: c.transicion.duracion },
      }
      const clips = [
        ...s.pista.clips.slice(0, idx),
        primera,
        segunda,
        ...s.pista.clips.slice(idx + 1),
      ]
      return { pista: { ...s.pista, clips }, clipSeleccionado: segunda.id }
    }),

  // cierra el hueco que empieza en `desde` dentro de un nivel concreto: lo que
  // venga después en esa misma pista se adelanta justo lo que medía el espacio
  // vacío. los demás niveles no se tocan, porque su sincronía con el video ya
  // colocado se perdería
  cerrarHueco: (desde, pista) =>
    set((s) => {
      const propios = s.pista.clips.filter((c) => c.pista === pista)
      const ordenados = [...propios].sort((a, b) => a.inicio - b.inicio)
      const siguiente = ordenados.find((c) => c.inicio >= desde - 0.0001)
      if (!siguiente) return {}
      const salto = siguiente.inicio - desde
      if (salto <= 0.0001) return {}
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) =>
            c.pista === pista && c.inicio >= desde - 0.0001
              ? { ...c, inicio: Math.max(0, c.inicio - salto) }
              : c,
          ),
        },
      }
    }),

  moverClipAPista: (id, pista) =>
    set((s) => {
      const clip = s.pista.clips.find((c) => c.id === id)
      if (!clip) return {}
      const destino = Math.min(s.numPistas - 1, Math.max(0, pista))
      if (destino === clip.pista) return {}
      // dos clips no se solapan en un mismo nivel. si la pista destino está ocupada en
      // el tramo del clip, en vez de trabarse se desliza al hueco libre más cercano de
      // esa pista, de modo que arrastrar hacia arriba un clip que asomaba por debajo de
      // otro lo encaja a su lado al momento
      const otros = s.pista.clips.filter((c) => c.id !== id && c.pista === destino)
      const inicio = huecoMasCercano(otros, clip.inicio, clip.duracion)
      const delta = inicio - clip.inicio
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => (c.id === id ? { ...c, pista: destino, inicio } : c)),
        },
        // el audio separado de este clip lo sigue si el encaje cambió su inicio
        audios: delta
          ? s.audios.map((a) => (a.vinculadoA === id ? { ...a, inicio: Math.max(0, a.inicio + delta) } : a))
          : s.audios,
      }
    }),

  moverClipAPistaEmpujando: (id, pista) =>
    set((s) => {
      const clip = s.pista.clips.find((c) => c.id === id)
      if (!clip) return {}
      const destino = Math.min(s.numPistas - 1, Math.max(0, pista))
      if (destino === clip.pista) return {}
      const dur = clip.duracion
      const otros = s.pista.clips
        .filter((c) => c.id !== id && c.pista === destino)
        .sort((a, b) => a.inicio - b.inicio)
      // si el clip arranca montado sobre la cola de otro, se coloca justo a continuación de él
      let inicio = clip.inicio
      for (const o of otros) {
        if (o.inicio < inicio - 0.001 && o.inicio + o.duracion > inicio + 0.001) inicio = o.inicio + o.duracion
      }
      // lo que quede a la derecha se corre en cadena lo justo para no pisarlo
      const corridos = new Map<string, number>()
      let tope = inicio + dur
      for (const o of otros) {
        if (o.inicio + o.duracion <= inicio + 0.001) continue
        if (o.inicio < tope - 0.001) {
          corridos.set(o.id, tope)
          tope = tope + o.duracion
        } else {
          tope = o.inicio + o.duracion
        }
      }
      const delta = inicio - clip.inicio
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (c.id === id) return { ...c, pista: destino, inicio }
            const nuevo = corridos.get(c.id)
            return nuevo !== undefined ? { ...c, inicio: nuevo } : c
          }),
        },
        audios: s.audios.map((a) => {
          if (a.vinculadoA === id) return delta ? { ...a, inicio: Math.max(0, a.inicio + delta) } : a
          const nuevo = a.vinculadoA ? corridos.get(a.vinculadoA) : undefined
          if (nuevo === undefined) return a
          const orig = s.pista.clips.find((c) => c.id === a.vinculadoA)
          return orig ? { ...a, inicio: Math.max(0, a.inicio + (nuevo - orig.inicio)) } : a
        }),
      }
    }),
})
