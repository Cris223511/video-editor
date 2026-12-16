import { RegionAudio, ClipAudio } from '../../types/audio'
import { DURACION_MINIMA_CAPA } from './constants'
import { clipsObjetivo } from './helpers'
import { inicioSinSolape } from './gaps'
import { calcularPodaAudio } from './pruning'
import { Ajustar, Obtener } from './types'

// todo el sonido del proyecto. reúne el volumen general y el de la vista previa, las franjas de ganancia, los audios importados y
// el volumen, el silencio y el fundido propios de cada clip

export interface AudioSlice {
  volumenGlobal: number

  // volumen de monitorización de la vista previa, de 0 a 1. es solo para escuchar el
  // montaje mientras se edita: no se guarda en el proyecto ni entra en la exportación,
  // por eso vive aparte del volumen general. arranca al máximo en cada sesión
  volumenPreview: number

  audioRegiones: RegionAudio[]

  // audios importados sueltos en la pista de sonido, cada uno con su material
  audios: ClipAudio[]

  setVolumenGlobal: (v: number) => void
  setVolumenPreview: (v: number) => void

  // crea una franja de volumen y devuelve su id. sin opciones nace en el cabezal, y con ellas donde se
  // pida, que es lo que usa soltar una franja arrastrada sobre el carril de audio
  agregarRegionAudio: (opciones?: { inicio?: number; nivel?: number }) => string

  actualizarRegionAudio: (id: string, cambios: Partial<RegionAudio>) => void
  quitarRegionAudio: (id: string) => void

  // duplica una franja de volumen con nuevo id y los mismos valores. devuelve el
  // id de la copia para arrastrarla al soltar
  duplicarRegionAudio: (id: string) => string | null

  moverRegionAudio: (id: string, nuevoInicio: number) => void
  recortarRegionAudio: (id: string, lado: 'inicio' | 'fin', deltaSegundos: number) => void
  moverAudio: (id: string, nuevoInicio: number) => void
  recortarAudio: (id: string, lado: 'inicio' | 'fin', deltaSegundos: number) => void
  quitarAudio: (id: string) => void

  // clona un clip de audio como uno independiente (nuevo id, sin vínculo). devuelve
  // el id de la copia para arrastrarla siguiendo el cursor
  duplicarAudio: (id: string) => string | null

  setVolumenAudio: (id: string, volumen: number) => void
  setFundidoAudio: (id: string, cambios: { fundidoEntrada?: number; fundidoSalida?: number }) => void

  // enciende o apaga el silencio de un clip de video desde su propio bloque en la
  // línea de tiempo, sin pasar por ningún panel
  alternarSilencioClip: (id: string) => void

  // volumen del clip. dejarlo en cero equivale a silenciarlo y subirlo desde cero
  // le quita el silencio, para que el botón y el deslizador cuenten lo mismo
  setVolumenClip: (id: string, volumen: number) => void

  // fundido de entrada o de salida, en segundos, de un clip de video o de un audio
  // importado. nunca pasa de la mitad de lo que dura el bloque, para que los dos
  // tramos no se coman el sonido entero
  setFundido: (id: string, lado: 'entrada' | 'salida', segundos: number) => void
}

export const createAudioSlice = (set: Ajustar, get: Obtener): AudioSlice => ({
  volumenGlobal: 1,
  volumenPreview: 1,
  audioRegiones: [],
  audios: [],
  setVolumenGlobal: (v) => set({ volumenGlobal: Math.max(0, Math.min(2, v)) }),

  // el de la vista previa va de 0 a 1 (0 a 100 %): es un mando para escuchar, no
  // multiplica el sonido más allá del original
  setVolumenPreview: (v) => set({ volumenPreview: Math.max(0, Math.min(1, v)) }),

  agregarRegionAudio: (opciones) => {
    const s = get()
    const region = {
      id: crypto.randomUUID(),
      inicio: Math.max(0, opciones?.inicio ?? s.playhead),
      duracion: 2,
      ganancia: s.volumenGlobal,
      ...(opciones?.nivel !== undefined ? { nivel: opciones.nivel } : {}),
    }
    set({
      audioRegiones: [...s.audioRegiones, region],
      regionSeleccionada: region.id,
      clipSeleccionado: null,
      capaSeleccionada: null,
      herramienta: 'audio',
    })
    return region.id
  },

  actualizarRegionAudio: (id, cambios) =>
    set((s) => ({
      audioRegiones: s.audioRegiones.map((r) => (r.id === id ? { ...r, ...cambios } : r)),
    })),

  quitarRegionAudio: (id) =>
    set((s) => {
      const audioRegiones = s.audioRegiones.filter((r) => r.id !== id)
      const base = { regionSeleccionada: s.regionSeleccionada === id ? null : s.regionSeleccionada }
      const pa = calcularPodaAudio(s.audios, audioRegiones, s.nivelesAudio)
      return pa ? { ...base, ...pa } : { ...base, audioRegiones }
    }),

  duplicarRegionAudio: (id) => {
    const s = get()
    const orig = s.audioRegiones.find((r) => r.id === id)
    if (!orig) return null
    const copia = { ...orig, id: crypto.randomUUID() }
    set({
      audioRegiones: [...s.audioRegiones, copia],
      regionSeleccionada: copia.id,
      clipSeleccionado: null,
      capaSeleccionada: null,
    })
    return copia.id
  },

  moverRegionAudio: (id, nuevoInicio) =>
    set((s) => ({
      audioRegiones: s.audioRegiones.map((r) =>
        r.id === id ? { ...r, inicio: Math.max(0, nuevoInicio) } : r,
      ),
    })),

  recortarRegionAudio: (id, lado, delta) =>
    set((s) => ({
      audioRegiones: s.audioRegiones.map((r) => {
        if (r.id !== id) return r
        if (lado === 'inicio') {
          const fin = r.inicio + r.duracion
          const nuevoInicio = Math.max(0, Math.min(r.inicio + delta, fin - DURACION_MINIMA_CAPA))
          return { ...r, inicio: nuevoInicio, duracion: fin - nuevoInicio }
        }
        return { ...r, duracion: Math.max(DURACION_MINIMA_CAPA, r.duracion + delta) }
      }),
    })),

  moverAudio: (id, nuevoInicio) =>
    set((s) => {
      const audio = s.audios.find((a) => a.id === id)
      if (!audio) return {}
      // los audios tampoco se solapan entre sí en una misma fila
      const otros = s.audios.filter((a) => a.id !== id && (a.nivel ?? 0) === (audio.nivel ?? 0))
      const ajustado = inicioSinSolape(otros, Math.max(0, nuevoInicio), audio.duracion, audio.inicio)
      if (ajustado === null) return {}
      return { audios: s.audios.map((a) => (a.id === id ? { ...a, inicio: ajustado } : a)) }
    }),

  // recortar un audio por sus bordes. el borde de inicio mueve además el punto de
  // entrada en la fuente, y ninguno de los dos puede pasar de lo que dura el
  // material original ni bajar de la duración mínima
  recortarAudio: (id, lado, delta) =>
    set((s) => ({
      audios: s.audios.map((a) => {
        if (a.id !== id) return a
        if (lado === 'inicio') {
          const fin = a.inicio + a.duracion
          const dMin = -a.recorteInicio
          const dMax = a.duracion - DURACION_MINIMA_CAPA
          const d = Math.max(dMin, Math.min(delta, dMax))
          // a dónde llevaría el borde izquierdo. si cae antes del cero (el audio ya
          // está pegado a la izquierda) no se puede correr más para allá, así que ese
          // sobrante se convierte en crecer por la derecha: se recupera el principio
          // recortado empujando el resto del audio hacia adelante, en vez de que no
          // pase nada. la posición en la fuente por la derecha no cambia
          const inicioIdeal = a.inicio + d
          const nuevoInicio = Math.max(0, inicioIdeal)
          const sobranteIzq = nuevoInicio - inicioIdeal // >= 0 solo cuando toca el cero
          const nuevoFin = fin + sobranteIzq
          return { ...a, inicio: nuevoInicio, duracion: nuevoFin - nuevoInicio, recorteInicio: a.recorteInicio + d }
        }
        const tope = a.duracionFuente - a.recorteInicio
        return { ...a, duracion: Math.max(DURACION_MINIMA_CAPA, Math.min(tope, a.duracion + delta)) }
      }),
    })),

  quitarAudio: (id) =>
    set((s) => {
      const audios = s.audios.filter((a) => a.id !== id)
      const base = { regionSeleccionada: s.regionSeleccionada === id ? null : s.regionSeleccionada }
      const pa = calcularPodaAudio(audios, s.audioRegiones, s.nivelesAudio)
      return pa ? { ...base, ...pa } : { ...base, audios }
    }),

  duplicarAudio: (id) => {
    const s = get()
    const orig = s.audios.find((a) => a.id === id)
    if (!orig) return null
    // la copia es un audio independiente: estrena id y suelta el vínculo con el
    // video del que pudiera haber salido, para que se mueva por su cuenta
    const copia = { ...structuredClone(orig), id: crypto.randomUUID(), vinculadoA: undefined }
    set({
      audios: [...s.audios, copia],
      regionSeleccionada: copia.id,
      clipSeleccionado: null,
      capaSeleccionada: null,
    })
    return copia.id
  },

  setVolumenAudio: (id, volumen) =>
    set((s) => ({
      audios: s.audios.map((a) => (a.id === id ? { ...a, volumen: Math.max(0, Math.min(2, volumen)) } : a)),
    })),

  setFundidoAudio: (id, cambios) =>
    set((s) => ({
      audios: s.audios.map((a) => (a.id === id ? { ...a, ...cambios } : a)),
    })),

  alternarSilencioClip: (id) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      // el nuevo estado lo marca el clip que se pulsó y se copia igual a todo el conjunto,
      // para que "silenciar" deje a TODOS en silencio (y no cada uno alternando su propio
      // estado, que dejaría unos con sonido y otros sin él)
      const objetivo = s.pista.clips.find((c) => c.id === id)
      const silenciado = !objetivo?.silenciado
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (!dest.has(c.id)) return c
            // al quitar el silencio de un clip que estaba a cero se le devuelve un
            // nivel audible; si no, el botón diría que suena y se seguiría sin oír
            const volumen = !silenciado && (c.volumen ?? 1) === 0 ? 1 : c.volumen
            return { ...c, silenciado, volumen }
          }),
        },
      }
    }),

  setVolumenClip: (id, volumen) =>
    set((s) => {
      const v = Math.max(0, Math.min(2, volumen))
      const dest = clipsObjetivo(s, id)
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) =>
            // bajar a cero es lo mismo que silenciar, y subir desde cero devuelve
            // el sonido: así el deslizador y el botón nunca se contradicen. con varios
            // clips marcados el mismo volumen cae sobre todo el conjunto
            dest.has(c.id) ? { ...c, volumen: v, silenciado: v === 0 } : c,
          ),
        },
      }
    }),

  setFundido: (id, lado, segundos) =>
    set((s) => {
      const campo = lado === 'entrada' ? 'fundidoEntrada' : 'fundidoSalida'
      const acotar = (x: { duracion: number }) => Math.max(0, Math.min(segundos, x.duracion / 2))
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => (c.id === id ? { ...c, [campo]: acotar(c) } : c)),
        },
        audios: s.audios.map((a) => (a.id === id ? { ...a, [campo]: acotar(a) } : a)),
      }
    }),
})
