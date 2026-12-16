import { Capa } from '../../types/layers'
import { Ajustar } from './types'

// las herramientas de dibujo y de máscara. incluye el modo del lápiz, los ajustes del pincel, el borrador y los trazos de las capas de dibujo y de censura

export interface DrawingSlice {
  // modo con el que se trabaja dentro de Dibujar. 'lapiz' pinta trazos al arrastrar, 'seleccion' deja
  // elegir y mover lo ya dibujado como cualquier otro elemento, y 'borrar' quita trazos al rozarlos.
  // se elige desde la barrita de iconos del panel de dibujo
  modoDibujo: 'lapiz' | 'seleccion' | 'borrar'

  // color, grosor y opacidad con los que nacerá el siguiente dibujo, y que el panel edita aunque
  // todavía no haya ninguno dibujado
  ajustesDibujo: { color: string; grosor: number; opacidad: number }

  borradorGrosor: number
  dibujandoMascara: boolean
  setModoDibujo: (m: 'lapiz' | 'seleccion' | 'borrar') => void
  setAjustesDibujo: (a: Partial<{ color: string; grosor: number; opacidad: number }>) => void
  setBorradorGrosor: (v: number) => void
  setDibujandoMascara: (v: boolean) => void

  // borra lo que el borrador toque en un punto del lienzo. de un dibujo se lleva
  // solo los trazos alcanzados, y si se queda sin ninguno desaparece la capa
  // entera; del resto de capas se lleva la capa completa
  borrarEn: (x: number, y: number, radio: number) => void

  anadirTrazo: (id: string, puntos: { x: number; y: number }[]) => void
  limpiarTrazos: (id: string) => void

  // trazos del lápiz libre sobre una capa de dibujo: añadir uno nuevo, deshacer
  // el último o vaciar la capa por completo
  anadirTrazoDibujo: (id: string, puntos: { x: number; y: number }[]) => void

  deshacerTrazoDibujo: (id: string) => void
  limpiarDibujo: (id: string) => void

  // escala un dibujo alrededor del centro de lo trazado, para poder redimensionarlo
  // por sus tiradores como una imagen. mueve los puntos, así el exportador queda al día
  escalarTrazo: (id: string, factor: number) => void
}

export const createDrawingSlice = (set: Ajustar): DrawingSlice => ({
  modoDibujo: 'lapiz',
  ajustesDibujo: { color: '#ff3b30', grosor: 6, opacidad: 100 },
  borradorGrosor: 24,
  dibujandoMascara: false,
  setModoDibujo: (m) => set({ modoDibujo: m }),
  setAjustesDibujo: (a) => set((s) => ({ ajustesDibujo: { ...s.ajustesDibujo, ...a } })),
  setBorradorGrosor: (v) => set({ borradorGrosor: Math.max(4, Math.min(200, v)) }),
  setDibujandoMascara: (v) => set({ dibujandoMascara: v }),

  borrarEn: (x, y, radio) =>
    set((s) => {
      const t = s.playhead
      // el borrador ya solo existe dentro de Dibujar y se lleva trazos
      const filtro: string = 'trazo'
      // solo entra lo que está en pantalla ahora mismo y encaja con el filtro
      const alcanza = (c: Capa) =>
        t >= c.inicio && t < c.inicio + c.duracion && (filtro === 'todo' || c.tipo === filtro)
      const fuera: string[] = []
      const capas = s.capas.map((c) => {
        if (!alcanza(c)) return c
        if (c.tipo === 'trazo') {
          // de un dibujo se quitan únicamente los trazos que el borrador roza, no
          // la capa entera: es lo que se espera de un borrador de verdad
          const quedan = c.trazos.filter(
            (tr) => !tr.some((p) => Math.hypot(c.x + p.x - x, c.y + p.y - y) <= radio),
          )
          if (quedan.length === c.trazos.length) return c
          if (quedan.length === 0) {
            fuera.push(c.id)
            return c
          }
          return { ...c, trazos: quedan }
        }
        // las demás capas se borran enteras cuando el borrador cae sobre ellas
        const media = 'anchoRel' in c ? (c as { anchoRel: number }).anchoRel / 2 : 0.06
        const mediaAlto = 'altoRel' in c && (c as { altoRel?: number }).altoRel
          ? ((c as { altoRel: number }).altoRel) / 2
          : media
        if (Math.abs(c.x - x) <= media + radio && Math.abs(c.y - y) <= mediaAlto + radio) {
          fuera.push(c.id)
        }
        return c
      })
      if (!fuera.length && capas.every((c, i) => c === s.capas[i])) return {}
      return { capas: capas.filter((c) => !fuera.includes(c.id)) }
    }),

  anadirTrazo: (id, puntos) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id && c.tipo === 'censura' ? { ...c, trazos: [...c.trazos, puntos] } : c,
      ),
    })),

  limpiarTrazos: (id) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id && c.tipo === 'censura' ? { ...c, trazos: [] } : c,
      ),
    })),

  anadirTrazoDibujo: (id, puntos) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id && c.tipo === 'trazo' ? { ...c, trazos: [...c.trazos, puntos] } : c,
      ),
    })),

  deshacerTrazoDibujo: (id) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id && c.tipo === 'trazo' ? { ...c, trazos: c.trazos.slice(0, -1) } : c,
      ),
    })),

  limpiarDibujo: (id) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id && c.tipo === 'trazo' ? { ...c, trazos: [] } : c,
      ),
    })),

  escalarTrazo: (id, factor) =>
    set((s) => ({
      capas: s.capas.map((c) => {
        if (c.id !== id || c.tipo !== 'trazo') return c
        let minx = Infinity
        let miny = Infinity
        let maxx = -Infinity
        let maxy = -Infinity
        for (const tr of c.trazos)
          for (const p of tr) {
            if (p.x < minx) minx = p.x
            if (p.y < miny) miny = p.y
            if (p.x > maxx) maxx = p.x
            if (p.y > maxy) maxy = p.y
          }
        if (!isFinite(minx)) return c
        const cx = (minx + maxx) / 2
        const cy = (miny + maxy) / 2
        const f = Math.max(0.05, factor)
        const trazos = c.trazos.map((tr) => tr.map((p) => ({ x: cx + (p.x - cx) * f, y: cy + (p.y - cy) * f })))
        return { ...c, trazos }
      }),
    })),
})
