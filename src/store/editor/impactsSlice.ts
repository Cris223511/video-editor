import { Impacto, TipoImpacto } from '../../types/impacto'
import { colorPorDefectoImpacto, DUR_IMPACTO_DEF, FUERZA_IMPACTO_DEF } from '../../lib/impactos/catalogo'
import { clipEnTiempo } from '../../lib/timeline/clips'
import { Ajustar, Obtener } from './types'

// los impactos, esos efectos momentáneos que viven encima de un clip. su selección vive en el slice de selección

export interface ImpactsSlice {
  // impactos: efectos momentáneos que viven encima de un clip (un rebote, un
  // flash, una sacudida). se arrastran desde el panel derecho a un clip y afectan
  // a todo lo que se ve en ese instante. su bolita se selecciona aparte de los
  // clips y capas, y al elegirla se abre su editor en el panel de la derecha
  impactos: Impacto[]

  // crea un impacto en el segundo t con el tipo indicado (rebote por defecto). el
  // t sale de dónde se soltó la bolita sobre el clip
  agregarImpacto: (t: number, tipo?: TipoImpacto) => void

  moverImpacto: (id: string, t: number) => void

  // cambia cuánto dura, arrastrando la rayita de debajo de la bolita
  recortarImpacto: (id: string, duracion: number) => void

  actualizarImpacto: (id: string, cambios: Partial<Impacto>) => void
  quitarImpacto: (id: string) => void

  // clona un impacto en otro instante, conservando todo lo demás (tipo, color,
  // fuerza, dirección). devuelve el id de la copia para poder arrastrarla al vuelo
  // con Alt, o null si el original ya no existe
  duplicarImpacto: (id: string, t: number) => string | null
}

export const createImpactsSlice = (set: Ajustar, get: Obtener): ImpactsSlice => ({
  impactos: [],

  agregarImpacto: (t, tipo = 'rebote') =>
    set((s) => {
      const impacto: Impacto = {
        id: crypto.randomUUID(),
        t: Math.max(0, t),
        duracion: DUR_IMPACTO_DEF,
        tipo,
        intensidad: FUERZA_IMPACTO_DEF,
        color: colorPorDefectoImpacto(tipo),
      }
      return {
        impactos: [...s.impactos, impacto],
        impactoSeleccionado: impacto.id,
        // al soltar una bolita se suelta cualquier otra selección, para que el panel
        // derecho pase a mostrar el editor del impacto
        clipSeleccionado: null,
        capaSeleccionada: null,
        capasSeleccionadas: [],
        regionSeleccionada: null,
      }
    }),

  moverImpacto: (id, t) =>
    set((s) => ({ impactos: s.impactos.map((im) => (im.id === id ? { ...im, t: Math.max(0, t) } : im)) })),

  recortarImpacto: (id, duracion) =>
    set((s) => ({
      // nunca por debajo de una décima: menos que eso no se ve ni se puede agarrar
      impactos: s.impactos.map((im) => (im.id === id ? { ...im, duracion: Math.max(0.1, duracion) } : im)),
    })),

  actualizarImpacto: (id, cambios) =>
    set((s) => ({ impactos: s.impactos.map((im) => (im.id === id ? { ...im, ...cambios } : im)) })),

  quitarImpacto: (id) =>
    set((s) => {
      // antes de soltarlo, se mira sobre qué clip vivía la bolita (por su instante en
      // la línea de tiempo). así, al borrarla, se deja seleccionado ese clip con su
      // lista de impactos abierta en el panel derecho, como si se le hubiera dado clic:
      // el usuario sigue en el mismo sitio y puede agregar otro sin buscar nada
      const borrado = s.impactos.find((im) => im.id === id)
      const clip = borrado ? clipEnTiempo(s.pista.clips, borrado.t) : null
      return {
        impactos: s.impactos.filter((im) => im.id !== id),
        impactoSeleccionado: null,
        clipSeleccionado: clip ? clip.id : s.clipSeleccionado,
        // se abre la lista de impactos de ese clip. si no se halló clip debajo (raro),
        // se conserva lo que hubiera para no dejar el panel en un estado incoherente
        categoriaClip: clip ? 'impactos' : s.categoriaClip,
        capaSeleccionada: clip ? null : s.capaSeleccionada,
        capasSeleccionadas: clip ? [] : s.capasSeleccionadas,
        regionSeleccionada: clip ? null : s.regionSeleccionada,
      }
    }),

  duplicarImpacto: (id, t) => {
    const s = get()
    const orig = s.impactos.find((im) => im.id === id)
    if (!orig) return null
    const copia: Impacto = { ...orig, id: crypto.randomUUID(), t: Math.max(0, t) }
    set({ impactos: [...s.impactos, copia], impactoSeleccionado: copia.id })
    return copia.id
  },
})
