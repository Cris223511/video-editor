import { Track, EfectoClip } from '../../types/timeline'
import { MediaAsset } from '../../types/media'
import { ClipAudio } from '../../types/audio'
import { tonoNeutro } from '../../lib/color/tono'
import { crearCapaImagen } from '../../lib/layers/defaults'
import { duracionTotal } from '../../lib/timeline/clips'
import { MAX_PISTAS, MAX_NIVELES, ALTO_PISTA_BASE } from './constants'
import { zoomParaEncuadrar, metaPista } from './helpers'
import { pisaAlguno } from './gaps'
import { calcularPodaVideo } from './pruning'
import { Ajustar, Obtener } from './types'

// la pista de clips y sus altas y bajas. cubre traer un medio a la línea de tiempo, quitarlo, separarle el audio y duplicarlo

const pistaVacia: Track = { id: 'video-1', tipo: 'video', clips: [] }

export interface ClipsSlice {
  pista: Track

  // trae un medio a la línea de tiempo. sin destino aterriza al final de la pista
  // base, como siempre; con destino se puede pedir un nivel concreto (pista) o
  // abrir uno nuevo en una separación (insertarEn), que es lo que necesita el
  // arrastre desde el panel para soltar justo donde la guía prometió
  agregarDesdeAsset: (
    asset: MediaAsset,
    destino?: { pista?: number; insertarEn?: number; audioNivel?: number; insertarAudioEn?: number },
  ) => void

  quitarClip: (id: string) => void

  // separa el audio de un clip de video: lo deja mudo y añade el clip de audio ya
  // decodificado, vinculado a él. el decodificado va fuera del store, en el panel
  separarAudio: (clipId: string, audio: import('../../types/audio').ClipAudio) => void

  // crea otra instancia del mismo clip (nuevo id, mismo assetId, recortes, tono y
  // efectos). no toca los medios del proyecto: es otra aparición del mismo asset
  // en la línea de tiempo. devuelve el id de la copia para poder arrastrarla
  duplicarClip: (id: string) => string | null

  // crea una copia del clip en un sitio concreto (segundo y pista) solo si el tramo
  // está libre; devuelve el id de la copia o null si ahí no cabía
  duplicarClipEn: (id: string, inicio: number, pista: number) => string | null

  // duplica un clip abriendo antes una pista nueva en el índice dado, y la copia nace ahí
  duplicarClipEnNuevaPista: (id: string, inicio: number, indice: number) => string | null
}

export const createClipsSlice = (set: Ajustar, get: Obtener): ClipsSlice => ({
  pista: pistaVacia,

  agregarDesdeAsset: (asset, destino) =>
    set((s) => {
      // un audio importado va a la pista de sonido como un clip propio. cae en la
      // fila que diga el destino (o se abre una nueva si se soltó en una separación),
      // pegado al final de lo que ya haya en esa fila para no solaparse con otro audio
      if (asset.clase === 'audio') {
        let audios = s.audios
        let audioRegiones = s.audioRegiones
        let nivel = destino?.audioNivel ?? 0
        let nivelesAudio = s.nivelesAudio
        if (destino?.insertarAudioEn != null && s.nivelesAudio < MAX_NIVELES) {
          const corte = Math.max(0, Math.min(s.nivelesAudio, destino.insertarAudioEn))
          const subir = <T extends { nivel?: number }>(x: T): T =>
            (x.nivel ?? 0) >= corte ? { ...x, nivel: (x.nivel ?? 0) + 1 } : x
          audios = audios.map(subir)
          audioRegiones = audioRegiones.map(subir)
          nivel = corte
          nivelesAudio = s.nivelesAudio + 1
        }
        const inicio = audios
          .filter((a) => (a.nivel ?? 0) === nivel)
          .reduce((t, a) => Math.max(t, a.inicio + a.duracion), 0)
        const audio: ClipAudio = {
          id: crypto.randomUUID(),
          assetId: asset.id,
          inicio,
          nivel,
          duracion: asset.duracion,
          recorteInicio: 0,
          duracionFuente: asset.duracion,
          volumen: 1,
        }
        return {
          audios: [...audios, audio],
          audioRegiones,
          nivelesAudio,
          regionSeleccionada: null,
          clipSeleccionado: null,
          capaSeleccionada: null,
        }
      }

      // por defecto los tres arrays de niveles se quedan como están; solo cambian
      // si el arrastre pidió abrir una pista nueva en una separación
      let numPistas = s.numPistas
      let altosPista = s.altosPista
      let pistasMeta = s.pistasMeta
      let clipsPrevios = s.pista.clips
      // las figuras e imágenes que ya viven en pistas de video se corren igual que
      // los clips cuando se abre una pista nueva por debajo de ellas
      let capasPrevias = s.capas
      let pistaDestino = destino?.pista ?? 0

      // cuando se suelta sobre una separación se abre allí un nivel, empujando
      // hacia arriba lo que ya vivía en ese índice o por encima, igual que hace
      // insertarPistaEn al soltar un clip. si no queda cupo, el medio cae en la
      // pista base y no se crea nada
      const quiereInsertar = destino?.insertarEn != null && s.numPistas < MAX_PISTAS
      if (quiereInsertar) {
        const k = Math.max(0, Math.min(s.numPistas, destino!.insertarEn!))
        clipsPrevios = clipsPrevios.map((c) => (c.pista >= k ? { ...c, pista: c.pista + 1 } : c))
        capasPrevias = capasPrevias.map((c) =>
          (c.tipo === 'figura' || c.tipo === 'imagen') && (c.nivel ?? 0) >= k
            ? { ...c, nivel: (c.nivel ?? 0) + 1 }
            : c,
        )
        altosPista = [...altosPista]
        altosPista.splice(k, 0, ALTO_PISTA_BASE)
        pistasMeta = [...pistasMeta]
        pistasMeta.splice(k, 0, metaPista(s.numPistas + 1))
        numPistas = s.numPistas + 1
        pistaDestino = k
      } else {
        // sin inserción, el destino se sujeta al rango de niveles existentes
        pistaDestino = Math.max(0, Math.min(s.numPistas - 1, pistaDestino))
      }

      // una imagen entra como capa que vive en la pista de video de destino: se
      // dibuja siempre encima del video, pero en la línea de tiempo ocupa esa
      // pista como un bloque más. dura unos pocos segundos, ajustándose si el
      // montaje termina antes
      if (asset.clase === 'imagen') {
        const capa = crearCapaImagen(s.playhead, asset.url, asset.ancho, asset.alto)
        capa.nivel = pistaDestino
        const DUR_IMAGEN = 5
        const fin = duracionTotal(clipsPrevios)
        const disponible = fin > s.playhead ? fin - s.playhead : DUR_IMAGEN
        capa.duracion = Math.max(4, Math.min(DUR_IMAGEN, disponible))
        return {
          numPistas,
          altosPista,
          pistasMeta,
          pista: { ...s.pista, clips: clipsPrevios },
          capas: [...capasPrevias, capa],
          capaSeleccionada: capa.id,
          capasSeleccionadas: [capa.id],
          clipSeleccionado: null,
        }
      }

      // el medio entra al final de SU nivel de destino, no del proyecto entero,
      // para que lo apilado en otros niveles no lo empuje hacia adelante y para
      // que aterrice pegado a lo que ya hubiera en esa misma pista
      const inicio = duracionTotal(clipsPrevios.filter((c) => c.pista === pistaDestino))
      const clip = {
        id: crypto.randomUUID(),
        assetId: asset.id,
        inicio,
        pista: pistaDestino,
        duracion: asset.duracion,
        recorteInicio: 0,
        duracionFuente: asset.duracion,
        velocidad: 1,
        tono: { ...tonoNeutro },
        efectos: [] as EfectoClip[],
        transicion: { tipo: 'ninguna' as const, duracion: 0.5 },
      }
      // el primer clip fija la resolución automática del lienzo; solo se aplica
      // si el usuario no eligió una proporción a mano
      const primero = s.pista.clips.length === 0 && asset.ancho > 0
      const resolucionAuto = primero ? { ancho: asset.ancho, alto: asset.alto } : s.resolucionAuto
      const resolucion = primero && !s.lienzoManual ? resolucionAuto : s.resolucion
      // solo el PRIMER clip encuadra el zoom para que quepa entero en el ancho visible; a partir de
      // ahí se respeta el zoom en el que esté el usuario, porque reajustarlo en cada clip que se
      // agrega alejaba la línea de tiempo de golpe y sacaba de donde se estaba trabajando
      const nuevosClips = [...clipsPrevios, clip]
      const encaje = s.pista.clips.length === 0 ? zoomParaEncuadrar(duracionTotal(nuevosClips), s.anchoTimeline) : null
      return {
        numPistas,
        altosPista,
        pistasMeta,
        pista: { ...s.pista, clips: nuevosClips },
        capas: capasPrevias,
        clipSeleccionado: clip.id,
        capaSeleccionada: null,
        pxPorSegundo: encaje ?? s.pxPorSegundo,
        resolucion,
        resolucionAuto,
      }
    }),

  quitarClip: (id) =>
    set((s) => {
      const clips = s.pista.clips.filter((c) => c.id !== id)
      const base = {
        // borrar el video se lleva también el audio que se había separado de él
        audios: s.audios.filter((a) => a.vinculadoA !== id),
        clipSeleccionado: s.clipSeleccionado === id ? null : s.clipSeleccionado,
        playhead: Math.min(s.playhead, duracionTotal(clips)),
      }
      // si al quitar el clip su pista se queda sin nada, esa fila se cierra sola, lo
      // mismo que al sacar el clip arrastrando
      const poda = calcularPodaVideo(clips, s.capas, s.numPistas, s.altosPista, s.pistasMeta)
      if (poda) {
        return {
          ...base,
          numPistas: poda.numPistas,
          altosPista: poda.altosPista,
          pistasMeta: poda.pistasMeta,
          pista: { ...s.pista, clips: poda.clips },
          capas: poda.capas,
        }
      }
      return { ...base, pista: { ...s.pista, clips } }
    }),

  // separa el audio del video: marca el clip como mudo (su sonido ya no viene del
  // propio video) y suma a la pista de sonido el clip de audio decodificado, que
  // llega ya vinculado a este clip para moverse y borrarse junto a él
  separarAudio: (clipId, audio) =>
    set((s) => {
      // el audio que sale del video no debe aterrizar encima de lo que ya suena:
      // se busca la primera fila del carril que esté libre y, si todas están
      // ocupadas, se abre una nueva encima hasta llegar al tope
      const ocupados = new Set<number>([
        ...s.audios.map((a) => a.nivel ?? 0),
        ...s.audioRegiones.map((r) => r.nivel ?? 0),
      ])
      let destino = 0
      while (destino < MAX_NIVELES - 1 && ocupados.has(destino)) destino++
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => (c.id === clipId ? { ...c, mudo: true } : c)),
        },
        audios: [...s.audios, { ...audio, nivel: destino }],
        nivelesAudio: Math.max(s.nivelesAudio, destino + 1),
      }
    }),

  duplicarClip: (id) => {
    const s = get()
    const orig = s.pista.clips.find((c) => c.id === id)
    if (!orig) return null
    // la copia arranca clavada sobre el original; el arrastre que dispara el gesto
    // se encarga de llevarla a su sitio. structuredClone lleva consigo el tono con
    // sus ruedas y curvas, y los efectos, sin referencias compartidas con el padre
    const copia = structuredClone(orig)
    copia.id = crypto.randomUUID()
    // los efectos estrenan id propio: siguen siendo la misma cadena pero cada clip
    // los edita por su cuenta sin pisar al otro
    copia.efectos = copia.efectos.map((e) => ({ ...e, id: crypto.randomUUID() }))

    // la copia busca sitio, y solo en dos direcciones: a la derecha del original,
    // en su misma fila, y si ahí no cabe, encima. nunca a la izquierda ni abajo
    const finOrig = orig.inicio + orig.duracion
    const chocaDerecha = s.pista.clips.some(
      (c) =>
        c.id !== orig.id &&
        c.pista === orig.pista &&
        // hay estorbo si algún clip pisa el tramo que ocuparía la copia
        c.inicio < finOrig + orig.duracion - 0.001 &&
        c.inicio + c.duracion > finOrig + 0.001,
    )

    if (!chocaDerecha) {
      copia.inicio = finOrig
      set({
        pista: { ...s.pista, clips: [...s.pista.clips, copia] },
        clipSeleccionado: copia.id,
        capaSeleccionada: null,
        regionSeleccionada: null,
      })
      return copia.id
    }

    // a la derecha hay algo, así que la copia sube: se abre un nivel encima del
    // original y aterriza ahí, arrancando en el mismo segundo que él
    if (s.numPistas >= MAX_PISTAS) {
      // sin sitio para otro nivel, se deja donde quepa en la misma fila
      copia.inicio = finOrig
      set({
        pista: { ...s.pista, clips: [...s.pista.clips, copia] },
        clipSeleccionado: copia.id,
        capaSeleccionada: null,
        regionSeleccionada: null,
      })
      return copia.id
    }
    const corte = orig.pista + 1
    copia.pista = corte
    copia.inicio = orig.inicio
    const altosPista = [...s.altosPista]
    altosPista.splice(corte, 0, s.altosPista[orig.pista] ?? ALTO_PISTA_BASE)
    const pistasMeta = [...s.pistasMeta]
    pistasMeta.splice(corte, 0, metaPista(s.numPistas + 1))
    set({
      numPistas: s.numPistas + 1,
      altosPista,
      pistasMeta,
      pista: {
        ...s.pista,
        // los que estaban en el nivel del corte o por encima suben un puesto
        clips: [...s.pista.clips.map((c) => (c.pista >= corte ? { ...c, pista: c.pista + 1 } : c)), copia],
      },
      clipSeleccionado: copia.id,
      capaSeleccionada: null,
      regionSeleccionada: null,
    })
    return copia.id
  },

  duplicarClipEn: (id, inicio, pista) => {
    const s = get()
    const orig = s.pista.clips.find((c) => c.id === id)
    if (!orig) return null
    // el destino tiene que ser una pista real y su tramo estar despejado; si no, no se
    // duplica nada y el gesto se cancela sin más
    if (pista < 0 || pista >= s.numPistas) return null
    const ini = Math.max(0, inicio)
    const otros = s.pista.clips.filter((c) => c.pista === pista)
    if (pisaAlguno(otros, ini, orig.duracion)) return null
    // la copia lleva su tono y efectos sin referencias compartidas, y cada efecto
    // estrena id para que los dos clips se editen por separado
    const copia = structuredClone(orig)
    copia.id = crypto.randomUUID()
    copia.efectos = copia.efectos.map((e) => ({ ...e, id: crypto.randomUUID() }))
    copia.inicio = ini
    copia.pista = pista
    set({
      pista: { ...s.pista, clips: [...s.pista.clips, copia] },
      clipSeleccionado: copia.id,
      capaSeleccionada: null,
      regionSeleccionada: null,
      fantasmaDup: null,
    })
    return copia.id
  },

  duplicarClipEnNuevaPista: (id, inicio, indice) => {
    const s = get()
    const orig = s.pista.clips.find((c) => c.id === id)
    if (!orig || s.numPistas >= MAX_PISTAS) return null
    const k = Math.max(0, Math.min(s.numPistas, indice))
    // las pistas de ese índice hacia arriba suben un puesto para hacer sitio, igual que al
    // insertar un nivel con un clip suelto
    const clips = s.pista.clips.map((c) => (c.pista >= k ? { ...c, pista: c.pista + 1 } : c))
    const capas = s.capas.map((c) =>
      (c.tipo === 'figura' || c.tipo === 'imagen') && (c.nivel ?? 0) >= k ? { ...c, nivel: (c.nivel ?? 0) + 1 } : c,
    )
    const altosPista = [...s.altosPista]
    altosPista.splice(k, 0, ALTO_PISTA_BASE)
    const pistasMeta = [...s.pistasMeta]
    pistasMeta.splice(k, 0, metaPista(s.numPistas + 1))
    const copia = structuredClone(orig)
    copia.id = crypto.randomUUID()
    copia.efectos = copia.efectos.map((e) => ({ ...e, id: crypto.randomUUID() }))
    copia.inicio = Math.max(0, inicio)
    copia.pista = k
    set({
      numPistas: s.numPistas + 1,
      altosPista,
      pistasMeta,
      pista: { ...s.pista, clips: [...clips, copia] },
      capas,
      clipSeleccionado: copia.id,
      capaSeleccionada: null,
      regionSeleccionada: null,
      fantasmaDup: null,
    })
    return copia.id
  },
})
