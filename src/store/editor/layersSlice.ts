import { Capa, CapaCensura, CapaFigura, CapaImagen, CapaTexto, CapaTrazo } from '../../types/layers'
import { crearCapaCensura, crearCapaFigura, crearCapaImagen, crearCapaTexto, crearCapaTrazo } from '../../lib/layers/defaults'
import { duracionTotal } from '../../lib/timeline/clips'
import { DURACION_MINIMA_CAPA } from './constants'
import { medidaCapa, entre01 } from './helpers'
import { duracionMinimaCon, limitarTransiciones } from './transitionLimits'
import { calcularPodaVideo, calcularPodaTexto } from './pruning'
import { Ajustar, Obtener } from './types'

// las capas que se dibujan sobre el video (texto, imagen, censura, figura y dibujo). aquí se crean, se editan, se apilan, se alinean y
// se colocan en el lienzo y en el tiempo

export interface LayersSlice {
  capas: Capa[]
  agregarTexto: () => void
  agregarImagen: (src: string, anchoNatural: number, altoNatural: number) => void
  agregarCensura: (forma?: CapaCensura['forma'], x?: number, y?: number) => void
  agregarFigura: (forma?: CapaFigura['forma'], x?: number, y?: number) => void

  // crea una capa de dibujo nueva desde el cabezal y devuelve su id, para poder
  // encadenar el primer trazo en el mismo gesto
  agregarTrazo: () => string

  actualizarCapa: (
    id: string,
    cambios:
      | Partial<CapaTexto>
      | Partial<CapaImagen>
      | Partial<CapaCensura>
      | Partial<CapaFigura>
      | Partial<CapaTrazo>,
  ) => void

  quitarCapa: (id: string) => void

  // clona una capa completa con nuevo id y los mismos datos (texto, estilo,
  // recorrido y trazos incluidos). devuelve el id de la copia para arrastrarla
  duplicarCapa: (id: string) => string | null

  // orden de apilado de las capas: las capas se dibujan en el orden del array, así
  // que llevar una al final la pone delante de todo y al principio, detrás de todo
  traerAlFrente: (id: string) => void

  enviarAtras: (id: string) => void

  // alinea las capas seleccionadas respecto al lienzo, por un borde o por el
  // centro, al estilo de un editor vectorial
  alinearCapas: (modo: 'izquierda' | 'centro-h' | 'derecha' | 'arriba' | 'centro-v' | 'abajo') => void

  // reparte el espacio entre las capas seleccionadas (hacen falta tres o más)
  distribuirCapas: (eje: 'horizontal' | 'vertical') => void

  moverCapaLienzo: (id: string, x: number, y: number) => void
  moverCapaTiempo: (id: string, nuevoInicio: number) => void
  recortarCapaTiempo: (id: string, lado: 'inicio' | 'fin', deltaSegundos: number) => void
}

export const createLayersSlice = (set: Ajustar, get: Obtener): LayersSlice => ({
  capas: [],

  agregarTexto: () =>
    set((s) => {
      // los textos se apilan en la misma fila del carril (la de abajo) uno al lado del
      // otro en el tiempo, porque como overlays sí pueden convivir en un mismo nivel.
      // añadir otro texto no debe abrir una fila nueva: nace en la fila 0, en el
      // cabezal, junto a los que ya haya
      const capa = { ...crearCapaTexto(s.playhead, s.resolucion.alto), nivel: 0 }
      return {
        capas: [...s.capas, capa],
        capaSeleccionada: capa.id,
        capasSeleccionadas: [capa.id],
        clipSeleccionado: null,
        herramienta: 'texto',
        nivelesTexto: Math.max(s.nivelesTexto, 1),
      }
    }),

  agregarImagen: (src, anchoNatural, altoNatural) =>
    set((s) => {
      const capa = crearCapaImagen(s.playhead, src, anchoNatural, altoNatural)
      // la imagen vive en una pista de video: nace en la de más arriba, que es la
      // que queda encima de todo en el visor
      capa.nivel = s.numPistas - 1
      // una imagen recién puesta ocupa unos pocos segundos, no todo el proyecto:
      // arranca con una duración corta y, si el video ya colocado termina antes,
      // se ajusta hasta ese final para no sobrar por el borde derecho
      const DUR_IMAGEN = 5
      const finProyecto = duracionTotal(s.pista.clips)
      const disponible = finProyecto > s.playhead ? finProyecto - s.playhead : DUR_IMAGEN
      capa.duracion = Math.max(1, Math.min(DUR_IMAGEN, disponible))
      return {
        capas: [...s.capas, capa],
        capaSeleccionada: capa.id,
        capasSeleccionadas: [capa.id],
        clipSeleccionado: null,
        // sus opciones generales viven en Transformar; el color va a Tono y el
        // recorte a Recortar, ya que la imagen dejó de tener panel propio
        herramienta: 'transformar',
      }
    }),

  agregarCensura: (forma: CapaCensura['forma'] = 'rectangulo', x = 0.5, y = 0.5) =>
    set((s) => {
      const capa = crearCapaCensura(s.playhead, s.resolucion.ancho / s.resolucion.alto, forma, x, y)
      return {
        capas: [...s.capas, capa],
        capaSeleccionada: capa.id,
        capasSeleccionadas: [capa.id],
        clipSeleccionado: null,
        herramienta: 'censura',
      }
    }),

  agregarFigura: (forma, x, y) =>
    set((s) => {
      // la figura vive en una pista de video: nace en la de más arriba, que es la
      // que queda encima de todo en el visor
      const capa = { ...crearCapaFigura(s.playhead, forma, x, y), nivel: s.numPistas - 1 }
      return {
        capas: [...s.capas, capa],
        capaSeleccionada: capa.id,
        capasSeleccionadas: [capa.id],
        clipSeleccionado: null,
        herramienta: 'figura',
      }
    }),

  agregarTrazo: () => {
    const s = get()
    // el dibujo nuevo nace con lo que el panel tenga puesto en color, grosor y opacidad
    const a = s.ajustesDibujo
    const capa = { ...crearCapaTrazo(s.playhead, a.color, a.grosor), opacidad: a.opacidad }
    set({
      capas: [...s.capas, capa],
      capaSeleccionada: capa.id,
      capasSeleccionadas: [capa.id],
      clipSeleccionado: null,
      herramienta: 'dibujar',
    })
    return capa.id
  },

  actualizarCapa: (id, cambios) =>
    set((s) => ({
      capas: s.capas.map((c) => (c.id === id ? ({ ...c, ...cambios } as Capa) : c)),
    })),

  quitarCapa: (id) =>
    set((s) => {
      const capas = s.capas.filter((c) => c.id !== id)
      const base = { capaSeleccionada: s.capaSeleccionada === id ? null : s.capaSeleccionada }
      // una capa de texto, dibujo o censura puede dejar vacía su fila de texto; una
      // figura o imagen, su pista de video. se comprueban ambos carriles
      const pt = calcularPodaTexto(capas, s.nivelesTexto)
      const pv = calcularPodaVideo(s.pista.clips, pt ? pt.capas : capas, s.numPistas, s.altosPista, s.pistasMeta)
      if (pv) {
        return {
          ...base,
          nivelesTexto: pt ? pt.nivelesTexto : s.nivelesTexto,
          capas: pv.capas,
          numPistas: pv.numPistas,
          altosPista: pv.altosPista,
          pistasMeta: pv.pistasMeta,
          pista: { ...s.pista, clips: pv.clips },
        }
      }
      if (pt) return { ...base, capas: pt.capas, nivelesTexto: pt.nivelesTexto }
      return { ...base, capas }
    }),

  duplicarCapa: (id) => {
    const s = get()
    const orig = s.capas.find((c) => c.id === id)
    if (!orig) return null
    // el clon copia todo tal cual, incluidos keyframes del recorrido y trazos de
    // pincel, sin compartir arrays con la capa original
    const copia = structuredClone(orig)
    copia.id = crypto.randomUUID()
    set({
      capas: [...s.capas, copia],
      capaSeleccionada: copia.id,
      capasSeleccionadas: [copia.id],
      clipSeleccionado: null,
      regionSeleccionada: null,
    })
    return copia.id
  },

  traerAlFrente: (id) =>
    set((s) => {
      const capa = s.capas.find((c) => c.id === id)
      if (!capa) return {}
      // sacamos la capa de su sitio y la volvemos a poner al final: como el
      // dibujado recorre el array en orden, quedar de última la deja encima
      const resto = s.capas.filter((c) => c.id !== id)
      return { capas: [...resto, capa] }
    }),

  enviarAtras: (id) =>
    set((s) => {
      const capa = s.capas.find((c) => c.id === id)
      if (!capa) return {}
      // el movimiento inverso: al principio del array se dibuja primero y todo
      // lo demás le pasa por encima
      const resto = s.capas.filter((c) => c.id !== id)
      return { capas: [capa, ...resto] }
    }),

  alinearCapas: (modo) =>
    set((s) => {
      const aspecto = s.resolucion.ancho / s.resolucion.alto
      const marcadas = new Set(s.capasSeleccionadas)
      const capas = s.capas.map((c) => {
        if (!marcadas.has(c.id)) return c
        const { w, h } = medidaCapa(c, aspecto)
        let { x, y } = c
        if (modo === 'izquierda') x = w / 2
        else if (modo === 'centro-h') x = 0.5
        else if (modo === 'derecha') x = 1 - w / 2
        else if (modo === 'arriba') y = h / 2
        else if (modo === 'centro-v') y = 0.5
        else if (modo === 'abajo') y = 1 - h / 2
        return { ...c, x, y }
      })
      return { capas }
    }),

  distribuirCapas: (eje) =>
    set((s) => {
      const marcadas = s.capas.filter((c) => s.capasSeleccionadas.includes(c.id))
      // repartir solo tiene sentido con tres o más: los extremos quedan fijos y
      // los de en medio se separan a distancias iguales
      if (marcadas.length < 3) return {}
      const clave = eje === 'horizontal' ? 'x' : 'y'
      const orden = [...marcadas].sort((a, b) => a[clave] - b[clave])
      const min = orden[0][clave]
      const max = orden[orden.length - 1][clave]
      const paso = (max - min) / (orden.length - 1)
      const destino = new Map(orden.map((c, i) => [c.id, min + paso * i]))
      const capas = s.capas.map((c) =>
        destino.has(c.id) ? { ...c, [clave]: destino.get(c.id)! } : c,
      )
      return { capas }
    }),

  moverCapaLienzo: (id, x, y) =>
    set((s) => ({
      capas: s.capas.map((c) => (c.id === id ? { ...c, x: entre01(x), y: entre01(y) } : c)),
    })),

  moverCapaTiempo: (id, nuevoInicio) =>
    set((s) => ({
      capas: s.capas.map((c) => (c.id === id ? { ...c, inicio: Math.max(0, nuevoInicio) } : c)),
    })),

  recortarCapaTiempo: (id, lado, delta) =>
    set((s) => ({
      capas: s.capas.map((c) => {
        if (c.id !== id) return c
        // con transiciones, la capa no encoge tanto como para que la de entrada y la de
        // salida se pisen; y lo que quede de transición se achica para caber
        const minDur = duracionMinimaCon(c, DURACION_MINIMA_CAPA)
        if (lado === 'inicio') {
          const fin = c.inicio + c.duracion
          const nuevoInicio = Math.max(0, Math.min(c.inicio + delta, fin - minDur))
          return limitarTransiciones({ ...c, inicio: nuevoInicio, duracion: fin - nuevoInicio })
        }
        return limitarTransiciones({ ...c, duracion: Math.max(minDur, c.duracion + delta) })
      }),
    })),
})
