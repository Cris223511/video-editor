import { Transicion, EfectoClip } from '../../types/timeline'
import { claveEfecto } from '../../lib/efectos/catalogo'
import { clipsObjetivo } from './helpers'
import { Ajustar } from './types'

// la cadena de efectos de un clip y sus transiciones de entrada, de salida y la del propio efecto

export interface ClipEffectsSlice {
  // cadena de efectos del clip: se suman, se ajustan y se quitan por su id
  agregarEfecto: (id: string, efecto: EfectoClip) => void

  actualizarEfecto: (id: string, efectoId: string, cambios: Partial<EfectoClip>) => void
  quitarEfecto: (id: string, efectoId: string) => void
  reordenarEfecto: (id: string, efectoId: string, dir: -1 | 1) => void
  moverEfectoA: (id: string, efectoId: string, indice: number) => void
  reemplazarEfecto: (id: string, efectoId: string, nuevo: EfectoClip) => void
  ponerEfectoEncima: (id: string, efecto: EfectoClip) => void
  setTransicion: (id: string, cambios: Partial<Transicion>) => void

  // duración de aparición del color y los efectos del clip; 0 la apaga
  setTransicionEfecto: (id: string, duracion: number) => void

  // la transición con la que el clip se va. arranca en fundido a negro medio
  // segundo la primera vez que se toca, para no obligar a elegir dos cosas
  setTransicionSalida: (id: string, cambios: Partial<Transicion>) => void
}

export const createClipEffectsSlice = (set: Ajustar): ClipEffectsSlice => ({
  agregarEfecto: (id, efecto) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      const clave = claveEfecto(efecto)
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (!dest.has(c.id)) return c
            const efs = c.efectos ?? []
            // no se duplica el mismo efecto en un clip que ya lo tiene
            if (efs.some((e) => claveEfecto(e) === clave)) return c
            // el líder guarda el efecto tal cual (su id es el que el panel selecciona); los demás
            // clips del conjunto reciben una copia con su propio id
            const nuevo = c.id === id ? efecto : ({ ...efecto, id: crypto.randomUUID() } as EfectoClip)
            return { ...c, efectos: [...efs, nuevo] }
          }),
        },
      }
    }),

  // el cambio de un ajuste del efecto (nivel, dirección, etc.) se refleja en el efecto equivalente
  // de todos los clips del conjunto: se busca por su clave (el mismo tipo de efecto), ya que cada
  // clip tiene su propia copia con distinto id
  actualizarEfecto: (id, efectoId, cambios) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      const lider = s.pista.clips.find((c) => c.id === id)
      const objetivo = (lider?.efectos ?? []).find((e) => e.id === efectoId)
      const clave = objetivo ? claveEfecto(objetivo) : null
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (!dest.has(c.id)) return c
            return {
              ...c,
              efectos: (c.efectos ?? []).map((e) => {
                const coincide = c.id === id ? e.id === efectoId : clave !== null && claveEfecto(e) === clave
                return coincide ? ({ ...e, ...cambios } as EfectoClip) : e
              }),
            }
          }),
        },
      }
    }),

  quitarEfecto: (id, efectoId) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      const lider = s.pista.clips.find((c) => c.id === id)
      const objetivo = (lider?.efectos ?? []).find((e) => e.id === efectoId)
      const clave = objetivo ? claveEfecto(objetivo) : null
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (!dest.has(c.id)) return c
            return {
              ...c,
              efectos: (c.efectos ?? []).filter((e) =>
                c.id === id ? e.id !== efectoId : !(clave !== null && claveEfecto(e) === clave),
              ),
            }
          }),
        },
      }
    }),

  // sube o baja un efecto una posición en la lista. el orden importa porque los
  // efectos se aplican en cadena, uno sobre el resultado del anterior, igual que
  // capas apiladas
  reordenarEfecto: (id, efectoId, dir) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) => {
          if (c.id !== id) return c
          const efs = [...(c.efectos ?? [])]
          const i = efs.findIndex((e) => e.id === efectoId)
          const j = i + dir
          if (i < 0 || j < 0 || j >= efs.length) return c
          ;[efs[i], efs[j]] = [efs[j], efs[i]]
          return { ...c, efectos: efs }
        }),
      },
    })),

  // mueve un efecto a una posición concreta de la pila. lo usa el arrastre de
  // reordenar: se saca de donde está y se inserta en el índice destino, corriendo
  // el resto. el índice ya viene ajustado por quien llama
  moverEfectoA: (id, efectoId, indice) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) => {
          if (c.id !== id) return c
          const efs = [...(c.efectos ?? [])]
          const desde = efs.findIndex((e) => e.id === efectoId)
          if (desde < 0) return c
          const [mov] = efs.splice(desde, 1)
          const destino = Math.max(0, Math.min(efs.length, indice))
          efs.splice(destino, 0, mov)
          return { ...c, efectos: efs }
        }),
      },
    })),

  // cambia un efecto por otro sin moverlo de sitio: el nuevo ocupa la misma
  // posición que el viejo, que es lo que se espera al reemplazar una capa
  reemplazarEfecto: (id, efectoId, nuevo) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      const lider = s.pista.clips.find((c) => c.id === id)
      const viejo = (lider?.efectos ?? []).find((e) => e.id === efectoId)
      const claveVieja = viejo ? claveEfecto(viejo) : null
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (!dest.has(c.id)) return c
            return {
              ...c,
              efectos: (c.efectos ?? []).map((e) => {
                const coincide = c.id === id ? e.id === efectoId : claveVieja !== null && claveEfecto(e) === claveVieja
                if (!coincide) return e
                return c.id === id ? nuevo : ({ ...nuevo, id: crypto.randomUUID() } as EfectoClip)
              }),
            }
          }),
        },
      }
    }),

  // deja un efecto en el primer lugar de la pila (nivel 1, por encima de todos). se
  // usa al arrastrar una muestra sobre el clip: si ese efecto ya estaba se sube al
  // tope conservando sus ajustes, si no estaba entra nuevo como primero, y si ya era
  // el primero no cambia nada
  ponerEfectoEncima: (id, efecto) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      const clave = claveEfecto(efecto)
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (!dest.has(c.id)) return c
            const efs = c.efectos ?? []
            const existente = efs.find((e) => claveEfecto(e) === clave)
            if (existente) {
              if (efs[0]?.id === existente.id) return c
              return { ...c, efectos: [existente, ...efs.filter((e) => e.id !== existente.id)] }
            }
            // el líder guarda el efecto tal cual; los demás clips reciben una copia con su id
            const nuevo = c.id === id ? efecto : ({ ...efecto, id: crypto.randomUUID() } as EfectoClip)
            return { ...c, efectos: [nuevo, ...efs] }
          }),
        },
      }
    }),

  setTransicion: (id, cambios) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) =>
          c.id === id ? { ...c, transicion: { ...c.transicion, ...cambios } } : c,
        ),
      },
    })),

  setTransicionEfecto: (id, duracion) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) =>
          c.id === id ? { ...c, transicionEfecto: duracion > 0 ? duracion : undefined } : c,
        ),
      },
    })),

  setTransicionSalida: (id, cambios) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) =>
          c.id === id
            ? {
                ...c,
                transicionSalida: {
                  ...(c.transicionSalida ?? { tipo: 'fundido', duracion: 0.5 }),
                  ...cambios,
                },
              }
            : c,
        ),
      },
    })),
})
