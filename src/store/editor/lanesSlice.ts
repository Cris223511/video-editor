import { MAX_NIVELES, ALTO_FILA_MAX, ALTO_FILA_DEF } from './constants'
import { huecoMasCercano } from './gaps'
import { calcularPodaAudio, calcularPodaTexto } from './pruning'
import { Carril, Ajustar } from './types'

// los carriles de texto y de audio, con sus filas, nombres y altos, el orden de las tres secciones de la línea de tiempo y el
// traslado de bloques entre filas

export interface LanesSlice {
  // cuántas filas muestra el carril de texto y cuántas el de audio. arrancan en 1
  // y crecen cuando el usuario añade una, para repartir en varias alturas los
  // bloques que se pisan en el tiempo. cada capa, región o audio guarda en su
  // campo nivel en qué fila cae. las figuras y las imágenes ya no cuentan aquí:
  // su nivel apunta a una pista de video
  nivelesTexto: number

  nivelesAudio: number

  // nombres de los carriles de texto y audio, editables como el de una pista de
  // video. viven en el documento para guardarse y entrar en el historial
  nombreCarrilTexto: string

  nombreCarrilAudio: string

  // alto de cada fila de los carriles de audio y texto, ajustable por el usuario
  // igual que el de una pista de video. cada carril lleva el suyo, así que estirar
  // uno no toca al otro
  altoFilaAudio: number

  altoFilaTexto: number

  // en qué orden se apilan las tres secciones de la línea de tiempo, de arriba
  // abajo. de fábrica el video manda arriba, luego el audio y al final el texto y
  // las figuras, pero se puede reordenar a gusto
  ordenCarriles: Carril[]

  renombrarCarril: (carril: 'texto' | 'audio', nombre: string) => void
  setAltoCarril: (carril: 'audio' | 'texto', alto: number) => void

  // sube o baja una sección entera. el video no lleva flechas propias: se mueve
  // solo cuando el audio o el texto le pasan por encima, y con esas dos se llega
  // igualmente a cualquier orden posible
  moverCarril: (carril: Carril, direccion: -1 | 1) => void

  // añade una fila al carril de texto o al de audio. la última fila siempre queda
  // libre para recibir un bloque, así que se puede seguir subiendo mientras haga
  // falta hasta el tope
  agregarNivelTexto: () => void

  agregarNivelAudio: () => void

  // quita una fila del carril de texto o de audio con lo que contenga, y baja las
  // de encima. no se puede quedar el carril sin ninguna fila
  quitarNivelTexto: (nivel: number) => void

  quitarNivelAudio: (nivel: number) => void

  // la misma idea que podarPistasVacias pero para los carriles de audio y de texto:
  // al soltar un bloque tras moverlo, la fila que dejó sin nada se cierra sola. se
  // conserva siempre al menos una fila en cada carril
  podarNivelesAudioVacios: () => void

  podarNivelesTextoVacios: () => void

  // permuta dos filas del carril de audio: todo lo que vive en una pasa a la otra
  // y viceversa. sirve para arrastrar un nivel entero arriba o abajo y decidir cuál
  // va primero, sin tener que mover sus bloques uno por uno
  intercambiarNivelAudio: (a: number, b: number) => void

  // lleva una capa a otra fila del carril de texto, o un audio o región a otra del
  // de audio. si la capa es figura o imagen, el nivel apunta a una pista de video
  // y se lleva ahí. si la fila destino es la última vacía, el carril crece solo
  // para dejar de nuevo una libre encima
  moverCapaNivel: (id: string, nivel: number) => void

  // abre una fila nueva encima de la indicada y muda ahí el bloque. las filas por
  // encima suben un puesto, igual que hace la inserción de niveles de video
  insertarNivelTexto: (nivel: number, id: string) => void

  insertarNivelAudio: (nivel: number, id: string) => void
  moverAudioNivel: (id: string, nivel: number) => void
}

export const createLanesSlice = (set: Ajustar): LanesSlice => ({
  nivelesTexto: 1,
  nivelesAudio: 1,
  nombreCarrilTexto: 'Texto',
  nombreCarrilAudio: 'Audio',
  altoFilaAudio: 32,
  altoFilaTexto: 36,
  ordenCarriles: ['video', 'audio', 'texto'],

  renombrarCarril: (carril, nombre) =>
    set(() => {
      const limpio = nombre.slice(0, 40)
      if (carril === 'texto') return { nombreCarrilTexto: limpio }
      return { nombreCarrilAudio: limpio }
    }),

  setAltoCarril: (carril, alto) =>
    set(() => {
      // el suelo es la altura por defecto de ese carril: no se puede achicar por
      // debajo de como nace, solo agrandar hasta el tope
      const a = Math.round(Math.min(ALTO_FILA_MAX, Math.max(ALTO_FILA_DEF[carril], alto)))
      if (carril === 'audio') return { altoFilaAudio: a }
      return { altoFilaTexto: a }
    }),

  moverCarril: (carril, direccion) =>
    set((s) => {
      const orden = [...s.ordenCarriles]
      const i = orden.indexOf(carril)
      const j = i + direccion
      if (i < 0 || j < 0 || j >= orden.length) return {}
      ;[orden[i], orden[j]] = [orden[j], orden[i]]
      return { ordenCarriles: orden }
    }),

  agregarNivelTexto: () =>
    set((s) => (s.nivelesTexto >= MAX_NIVELES ? {} : { nivelesTexto: s.nivelesTexto + 1 })),

  agregarNivelAudio: () =>
    set((s) => (s.nivelesAudio >= MAX_NIVELES ? {} : { nivelesAudio: s.nivelesAudio + 1 })),

  quitarNivelTexto: (nivel) =>
    set((s) => {
      if (s.nivelesTexto <= 1) return {}
      // se van las capas de texto de esa fila; las de arriba bajan un puesto. las
      // figuras e imágenes no cuentan aquí, viven en las pistas de video
      const esTexto = (t: string) => t !== 'imagen' && t !== 'figura'
      const capas = s.capas
        .filter((c) => !(esTexto(c.tipo) && (c.nivel ?? 0) === nivel))
        .map((c) => (esTexto(c.tipo) && (c.nivel ?? 0) > nivel ? { ...c, nivel: (c.nivel ?? 0) - 1 } : c))
      return { capas, nivelesTexto: s.nivelesTexto - 1 }
    }),

  quitarNivelAudio: (nivel) =>
    set((s) => {
      if (s.nivelesAudio <= 1) return {}
      const bajar = <T extends { nivel?: number }>(x: T): T =>
        (x.nivel ?? 0) > nivel ? { ...x, nivel: (x.nivel ?? 0) - 1 } : x
      return {
        nivelesAudio: s.nivelesAudio - 1,
        audios: s.audios.filter((a) => (a.nivel ?? 0) !== nivel).map(bajar),
        audioRegiones: s.audioRegiones.filter((r) => (r.nivel ?? 0) !== nivel).map(bajar),
      }
    }),

  podarNivelesAudioVacios: () => set((s) => calcularPodaAudio(s.audios, s.audioRegiones, s.nivelesAudio) ?? {}),
  podarNivelesTextoVacios: () => set((s) => calcularPodaTexto(s.capas, s.nivelesTexto) ?? {}),

  intercambiarNivelAudio: (a, b) =>
    set((s) => {
      if (a === b) return {}
      // cada audio o región que esté en una de las dos filas se manda a la otra;
      // el resto se queda quieto. como es una permuta, mover arriba y luego abajo
      // deja todo como estaba
      const permutar = <T extends { nivel?: number }>(x: T): T => {
        const n = x.nivel ?? 0
        if (n === a) return { ...x, nivel: b }
        if (n === b) return { ...x, nivel: a }
        return x
      }
      return {
        audios: s.audios.map(permutar),
        audioRegiones: s.audioRegiones.map(permutar),
      }
    }),

  moverCapaNivel: (id, nivel) =>
    set((s) => {
      const capa = s.capas.find((c) => c.id === id)
      if (!capa) return {}
      // una figura o imagen se mueve entre pistas de video: su nivel apunta a una
      // de ellas y se sujeta al rango existente, sin abrir filas de texto
      if (capa.tipo === 'figura' || capa.tipo === 'imagen') {
        const destino = Math.max(0, Math.min(s.numPistas - 1, nivel))
        return { capas: s.capas.map((c) => (c.id === id ? { ...c, nivel: destino } : c)) }
      }
      // texto, dibujo y censura se reparten por las filas del carril de texto; al
      // caer en la última vacía, el carril crece para dejar otra libre encima
      const destino = Math.max(0, Math.min(MAX_NIVELES - 1, nivel))
      const capas = s.capas.map((c) => (c.id === id ? { ...c, nivel: destino } : c))
      return { capas, nivelesTexto: Math.max(s.nivelesTexto, Math.min(MAX_NIVELES, destino + 1)) }
    }),

  insertarNivelTexto: (nivel, id) =>
    set((s) => {
      if (s.nivelesTexto >= MAX_NIVELES) return {}
      const corte = Math.max(0, Math.min(s.nivelesTexto, nivel))
      return {
        nivelesTexto: s.nivelesTexto + 1,
        // solo se recolocan las capas del carril de texto; las figuras y las
        // imágenes viven en las pistas de video y no deben moverse al abrir una
        // fila aquí
        capas: s.capas.map((c) => {
          if (c.tipo === 'imagen' || c.tipo === 'figura') return c
          if (c.id === id) return { ...c, nivel: corte }
          const n = c.nivel ?? 0
          return n >= corte ? { ...c, nivel: n + 1 } : c
        }),
      }
    }),

  insertarNivelAudio: (nivel, id) =>
    set((s) => {
      if (s.nivelesAudio >= MAX_NIVELES) return {}
      const corte = Math.max(0, Math.min(s.nivelesAudio, nivel))
      const subir = <T extends { id: string; nivel?: number }>(x: T): T => {
        if (x.id === id) return { ...x, nivel: corte }
        const n = x.nivel ?? 0
        return n >= corte ? { ...x, nivel: n + 1 } : x
      }
      return {
        nivelesAudio: s.nivelesAudio + 1,
        audios: s.audios.map(subir),
        audioRegiones: s.audioRegiones.map(subir),
      }
    }),

  moverAudioNivel: (id, nivel) =>
    set((s) => {
      const destino = Math.max(0, Math.min(MAX_NIVELES - 1, nivel))
      // un audio importado no se solapa con otro en su fila; las franjas de ganancia
      // sí pueden. igual que los clips, si la fila destino está ocupada en el tramo del
      // audio este se encaja al hueco libre más cercano en vez de trabarse
      const audio = s.audios.find((a) => a.id === id)
      let audios = s.audios
      if (audio && destino !== (audio.nivel ?? 0)) {
        const otros = s.audios.filter((a) => a.id !== id && (a.nivel ?? 0) === destino)
        const inicio = huecoMasCercano(otros, audio.inicio, audio.duracion)
        audios = s.audios.map((a) => (a.id === id ? { ...a, nivel: destino, inicio } : a))
      } else {
        audios = s.audios.map((a) => (a.id === id ? { ...a, nivel: destino } : a))
      }
      // el carril de audio comparte filas entre audios importados y regiones de
      // ganancia, así que la región (que sí puede solapar) solo cambia de fila
      const audioRegiones = s.audioRegiones.map((r) => (r.id === id ? { ...r, nivel: destino } : r))
      const nivelesAudio = Math.max(s.nivelesAudio, Math.min(MAX_NIVELES, destino + 1))
      return { audios, audioRegiones, nivelesAudio }
    }),
})
