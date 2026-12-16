import { Clip } from '../../types/timeline'
import { Capa } from '../../types/layers'
import { Impacto } from '../../types/impacto'
import { ClipAudio } from '../../types/audio'
import { duracionTotal } from '../../lib/timeline/clips'
import { metaPista } from './helpers'
import { calcularPodaVideo, calcularPodaAudio, calcularPodaTexto } from './pruning'
import { Ajustar } from './types'

// operaciones que cruzan varios tipos de bloque a la vez, como copiar y pegar, mover o borrar un conjunto y limpiar los rastros de un medio

export interface BlocksSlice {
  // portapapeles del editor: guarda una copia de lo que se copió con Ctrl+C, para
  // pegarlo con Ctrl+V. es transitorio, no entra en el guardado ni en el historial
  portapapeles:
    | { tipo: 'clip'; dato: Clip }
    | { tipo: 'capa'; dato: Capa }
    | { tipo: 'audio'; dato: ClipAudio }
    | { tipo: 'impacto'; dato: Impacto }
    | null

  copiar: () => void
  pegar: () => void

  // desplaza en el tiempo todos los bloques marcados a la vez, sumando el mismo
  // salto a cada uno. ninguno baja de cero, y si uno topa con el arranque el resto
  // se frena con él para no descuadrar el conjunto
  moverBloques: (ids: string[], delta: number) => void

  // mueve un conjunto de bloques a partir de sus posiciones ORIGINALES (capturadas al empezar el
  // gesto): cada uno queda en origen + delta. es idempotente por fotograma (no acumula), así el
  // grupo sigue al cursor a la par en vez de acelerarse
  moverBloquesDesde: (ids: string[], delta: number, origenes: Record<string, number>) => void

  // borra de una vez todos los bloques marcados, sea cual sea su tipo
  quitarBloques: (ids: string[]) => void

  // borra en cascada todo lo que use un medio que se quita del proyecto: sus
  // clips de video, los audios importados desde él y las capas de imagen creadas
  // a partir de su object url. la url hace falta porque las capas de imagen no
  // guardan el id del asset, solo el src con el que se pintan
  quitarUsosDeAsset: (assetId: string, url: string) => void
}

export const createBlocksSlice = (set: Ajustar): BlocksSlice => ({
  portapapeles: null,

  // guarda una copia de lo seleccionado (clip, capa o audio) para pegarla luego
  copiar: () =>
    set((s) => {
      if (s.impactoSeleccionado) {
        const im = s.impactos.find((x) => x.id === s.impactoSeleccionado)
        return im ? { portapapeles: { tipo: 'impacto', dato: structuredClone(im) } } : {}
      }
      if (s.clipSeleccionado) {
        const c = s.pista.clips.find((x) => x.id === s.clipSeleccionado)
        return c ? { portapapeles: { tipo: 'clip', dato: structuredClone(c) } } : {}
      }
      if (s.capaSeleccionada) {
        const c = s.capas.find((x) => x.id === s.capaSeleccionada)
        return c ? { portapapeles: { tipo: 'capa', dato: structuredClone(c) } } : {}
      }
      if (s.regionSeleccionada) {
        const a = s.audios.find((x) => x.id === s.regionSeleccionada)
        return a ? { portapapeles: { tipo: 'audio', dato: structuredClone(a) } } : {}
      }
      return {}
    }),

  // pega lo copiado en el cabezal, con todas sus propiedades, y lo deja elegido.
  // los clips y las capas nuevas se ponen al final (delante del resto)
  pegar: () =>
    set((s) => {
      const p = s.portapapeles
      if (!p) return {}
      const ph = s.playhead
      if (p.tipo === 'clip') {
        const c = structuredClone(p.dato)
        c.id = crypto.randomUUID()
        c.inicio = ph
        c.efectos = c.efectos.map((e) => ({ ...e, id: crypto.randomUUID() }))
        return {
          pista: { ...s.pista, clips: [...s.pista.clips, c] },
          clipSeleccionado: c.id,
          capaSeleccionada: null,
          regionSeleccionada: null,
        }
      }
      if (p.tipo === 'capa') {
        const c = structuredClone(p.dato)
        c.id = crypto.randomUUID()
        c.inicio = ph
        return {
          capas: [...s.capas, c],
          capaSeleccionada: c.id,
          capasSeleccionadas: [c.id],
          clipSeleccionado: null,
          regionSeleccionada: null,
        }
      }
      if (p.tipo === 'impacto') {
        // el impacto se pega justo al lado del que se copió, pegado a su final. no se
        // recorta contra el borde del clip: si se sale, se sale, tal como se pidió
        const im = structuredClone(p.dato)
        im.id = crypto.randomUUID()
        im.t = Math.max(0, p.dato.t + p.dato.duracion)
        return {
          impactos: [...s.impactos, im],
          impactoSeleccionado: im.id,
          clipSeleccionado: null,
          capaSeleccionada: null,
          capasSeleccionadas: [],
          regionSeleccionada: null,
        }
      }
      const a = structuredClone(p.dato)
      a.id = crypto.randomUUID()
      a.inicio = ph
      a.vinculadoA = undefined
      return {
        audios: [...s.audios, a],
        regionSeleccionada: a.id,
        clipSeleccionado: null,
        capaSeleccionada: null,
      }
    }),

  moverBloques: (ids, delta) =>
    set((s) => {
      const dentro = new Set(ids)
      // el salto se recorta al que puede dar el bloque que esté más a la izquierda,
      // así el grupo se mueve en bloque en lugar de irse apelotonando contra el cero
      let minimo = Infinity
      s.pista.clips.forEach((c) => dentro.has(c.id) && (minimo = Math.min(minimo, c.inicio)))
      s.capas.forEach((c) => dentro.has(c.id) && (minimo = Math.min(minimo, c.inicio)))
      s.audios.forEach((a) => dentro.has(a.id) && (minimo = Math.min(minimo, a.inicio)))
      s.audioRegiones.forEach((r) => dentro.has(r.id) && (minimo = Math.min(minimo, r.inicio)))
      if (!Number.isFinite(minimo)) return {}
      const d = Math.max(delta, -minimo)
      const correr = <T extends { id: string; inicio: number }>(x: T): T =>
        dentro.has(x.id) ? { ...x, inicio: x.inicio + d } : x
      return {
        pista: { ...s.pista, clips: s.pista.clips.map(correr) },
        capas: s.capas.map(correr),
        audios: s.audios.map(correr),
        audioRegiones: s.audioRegiones.map(correr),
      }
    }),

  moverBloquesDesde: (ids, delta, origenes) =>
    set((s) => {
      const dentro = new Set(ids)
      // el desplazamiento se acota para que el bloque cuyo ORIGEN estaba más a la izquierda no
      // cruce el cero. como el grupo se mueve rígido, basta el mínimo de los orígenes
      let minOrigen = Infinity
      for (const id of ids) {
        const o = origenes[id]
        if (o !== undefined) minOrigen = Math.min(minOrigen, o)
      }
      if (!Number.isFinite(minOrigen)) return {}

      // cada bloque, en su carril, tiene un intervalo [inicio, inicio+duracion]. el grupo NO puede
      // pisar un bloque AJENO en el mismo carril, así que el desplazamiento se acota por el hueco
      // libre a cada lado. los clips comparten carril por pista; las capas, los audios y las
      // regiones, por su nivel. dos listas distintas no se estorban (una figura no bloquea un clip)
      const carril = (pref: string, n: number) => `${pref}${n}`
      const todos = [
        ...s.pista.clips.map((x) => ({ x, carril: carril('v', x.pista) })),
        ...s.capas.map((x) => ({ x, carril: carril('c', x.nivel ?? 0) })),
        ...s.audios.map((x) => ({ x, carril: carril('a', x.nivel ?? 0) })),
        ...s.audioRegiones.map((x) => ({ x, carril: carril('a', x.nivel ?? 0) })),
      ]
      const ajenosPorCarril = new Map<string, { inicio: number; duracion: number }[]>()
      for (const t of todos) {
        if (dentro.has(t.x.id)) continue
        const lista = ajenosPorCarril.get(t.carril) ?? []
        lista.push({ inicio: t.x.inicio, duracion: t.x.duracion })
        ajenosPorCarril.set(t.carril, lista)
      }
      // margen que deja libre cada bloque del grupo: hacia la derecha, hasta el ajeno más cercano por
      // delante; hacia la izquierda, hasta el de atrás. el tope del grupo es el más ajustado de todos
      let dMin = -minOrigen
      let dMax = Infinity
      for (const t of todos) {
        if (!dentro.has(t.x.id)) continue
        const o = origenes[t.x.id]
        if (o === undefined) continue
        const fin = o + t.x.duracion
        for (const a of ajenosPorCarril.get(t.carril) ?? []) {
          if (a.inicio >= fin - 0.001) dMax = Math.min(dMax, a.inicio - fin)
          else if (a.inicio + a.duracion <= o + 0.001) dMin = Math.max(dMin, a.inicio + a.duracion - o)
        }
      }
      // el origen (d = 0) siempre es válido, así que [dMin, dMax] contiene el 0 y acotar ahí impide
      // cruzar sin trabar el grupo
      const d = Math.max(dMin, Math.min(dMax, delta))

      // cada bloque se coloca en su ORIGEN + d (posición absoluta), no sumando sobre la actual. así
      // no se acumula fotograma a fotograma y el grupo sigue al cursor exactamente
      const correr = <T extends { id: string; inicio: number }>(x: T): T =>
        dentro.has(x.id) && origenes[x.id] !== undefined ? { ...x, inicio: origenes[x.id] + d } : x
      return {
        pista: { ...s.pista, clips: s.pista.clips.map(correr) },
        capas: s.capas.map(correr),
        audios: s.audios.map(correr),
        audioRegiones: s.audioRegiones.map(correr),
      }
    }),

  quitarBloques: (ids) =>
    set((s) => {
      const fuera = new Set(ids)
      // un id puede ser de cualquiera de los cuatro tipos, así que se barre cada
      // lista. borrar un video se lleva además el audio que se le separó
      const clipsFuera = s.pista.clips.filter((c) => fuera.has(c.id)).map((c) => c.id)
      let clips = s.pista.clips.filter((c) => !fuera.has(c.id))
      let capas = s.capas.filter((c) => !fuera.has(c.id))
      let audios = s.audios.filter(
        (a) => !fuera.has(a.id) && !(a.vinculadoA && clipsFuera.includes(a.vinculadoA)),
      )
      let audioRegiones = s.audioRegiones.filter((r) => !fuera.has(r.id))
      let { numPistas, altosPista, pistasMeta, nivelesAudio, nivelesTexto } = s
      // cada carril cierra las filas que el borrado dejó vacías. la poda de video se
      // aplica antes que la de texto porque ambas tocan las capas
      const pv = calcularPodaVideo(clips, capas, numPistas, altosPista, pistasMeta)
      if (pv) {
        clips = pv.clips
        capas = pv.capas
        numPistas = pv.numPistas
        altosPista = pv.altosPista
        pistasMeta = pv.pistasMeta
      }
      const pa = calcularPodaAudio(audios, audioRegiones, nivelesAudio)
      if (pa) {
        audios = pa.audios
        audioRegiones = pa.audioRegiones
        nivelesAudio = pa.nivelesAudio
      }
      const pt = calcularPodaTexto(capas, nivelesTexto)
      if (pt) {
        capas = pt.capas
        nivelesTexto = pt.nivelesTexto
      }
      return {
        pista: { ...s.pista, clips },
        capas,
        audios,
        audioRegiones,
        numPistas,
        altosPista,
        pistasMeta,
        nivelesAudio,
        nivelesTexto,
        bloquesSeleccionados: [],
        clipSeleccionado: null,
        capaSeleccionada: null,
        capasSeleccionadas: [],
        regionSeleccionada: null,
      }
    }),

  quitarUsosDeAsset: (assetId, url) =>
    set((s) => {
      // se van todos los rastros del medio en la línea de tiempo: los clips que
      // lo reproducen, los audios importados desde él y las capas de imagen que
      // apuntan a su url
      const clips = s.pista.clips.filter((c) => c.assetId !== assetId)
      const audios = s.audios.filter((a) => a.assetId !== assetId)
      const capas = s.capas.filter((c) => !(c.tipo === 'imagen' && c.src === url))
      // si lo que estaba seleccionado desapareció, esa marca queda huérfana y hay
      // que soltarla. la selección de audio comparte campo con las regiones de
      // ganancia, por eso se acepta como válida si sigue habiendo cualquiera de
      // las dos con ese id
      const clipSeleccionado = clips.some((c) => c.id === s.clipSeleccionado)
        ? s.clipSeleccionado
        : null
      const capaSeleccionada = capas.some((c) => c.id === s.capaSeleccionada)
        ? s.capaSeleccionada
        : null
      const regionSeleccionada =
        s.regionSeleccionada &&
        (s.audioRegiones.some((r) => r.id === s.regionSeleccionada) ||
          audios.some((a) => a.id === s.regionSeleccionada))
          ? s.regionSeleccionada
          : null
      // si al retirar el medio ya no queda ningún clip de video, la fila de video
      // vuelve a una sola: los niveles extra que se hubieran abierto se quedaban
      // vacíos y sin sentido. solo se toca la pista de video; los carriles de
      // texto, audio e imagen conservan lo suyo. si todavía queda algún clip, no se
      // reordena nada, para respetar los niveles que el usuario montó a mano
      const sinClips = clips.length === 0
      const pistasBase = sinClips
        ? { numPistas: 1, altosPista: [64], pistasMeta: [metaPista(1)] }
        : {}
      return {
        pista: { ...s.pista, clips },
        audios,
        capas,
        clipSeleccionado,
        capaSeleccionada,
        regionSeleccionada,
        playhead: Math.min(s.playhead, duracionTotal(clips)),
        ...pistasBase,
      }
    }),
})
