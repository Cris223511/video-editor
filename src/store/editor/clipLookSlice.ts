import { AjusteTono, Encuadre } from '../../types/timeline'
import { claveEfecto } from '../../lib/efectos/catalogo'
import type { Look } from '../../lib/efectos/looks'
import { tonoNeutro } from '../../lib/color/tono'
import { giradoUnCuarto } from '../../lib/timeline/encuadre'
import { clipsObjetivo } from './helpers'
import { Ajustar } from './types'

// el aspecto de un clip en pantalla, con su tono, sus combinaciones, el encuadre y el recorte de la imagen

export interface ClipLookSlice {
  setTono: (id: string, cambios: Partial<AjusteTono>) => void
  resetTono: (id: string) => void

  // aplica una combinación (look) al clip: pisa el tono y enciende sus efectos de un golpe.
  // con null, la quita (tono a neutro y fuera sus efectos). solo una a la vez: reemplaza la
  // anterior, respetando los efectos que el usuario haya puesto a mano
  aplicarCombinacion: (id: string, look: Look | null) => void

  // encuadre del clip en el lienzo: posición y tamaño del video. actualizar
  // recibe cambios sueltos y reset lo devuelve al centrado de siempre
  actualizarEncuadre: (id: string, cambios: Partial<Encuadre>) => void

  // gira el clip un cuarto de vuelta y, de paso, adapta el lienzo a la orientación
  // del video ya girado, para que lo llene limpio en lugar de quedarse echado con
  // bandas. delta es el giro en grados (normalmente ±90)
  girarClip: (id: string, delta: number) => void

  resetEncuadre: (id: string) => void

  // recorte de la IMAGEN del clip por lados, en fracción (distinto de recortarClip,
  // que recorta el clip en el tiempo). actualizar recibe cambios sueltos y reset lo
  // quita del todo
  recortarClipImagen: (id: string, cambios: Partial<import('../../types/timeline').RecorteRel>) => void

  resetRecorteClipImagen: (id: string) => void
}

export const createClipLookSlice = (set: Ajustar): ClipLookSlice => ({
  setTono: (id, cambios) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) =>
            dest.has(c.id) ? { ...c, tono: { ...c.tono, ...cambios } } : c,
          ),
        },
      }
    }),

  resetTono: (id) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => (dest.has(c.id) ? { ...c, tono: { ...tonoNeutro } } : c)),
        },
      }
    }),

  aplicarCombinacion: (id, look) =>
    set((s) => {
      const dest = clipsObjetivo(s, id)
      return {
        pista: {
          ...s.pista,
          clips: s.pista.clips.map((c) => {
            if (!dest.has(c.id)) return c
            // los efectos que puso una combinación anterior se retiran; los que el usuario
            // haya agregado a mano (sin la marca) se conservan
            const propios = (c.efectos ?? []).filter((e) => !e.origenLook)
            if (!look) {
              // quitar la combinación: el tono vuelve a neutro y solo quedan los efectos propios
              return { ...c, tono: { ...tonoNeutro }, efectos: propios, combinacion: undefined }
            }
            // los efectos de la combinación nacen con id propio y marcados como suyos. si alguno
            // choca de tipo con uno puesto a mano, manda el de la combinación (su dosis)
            const suyos = look.efectos().map((e) => ({ ...e, id: crypto.randomUUID(), origenLook: true }))
            const clavesSuyas = new Set(suyos.map(claveEfecto))
            const sinChoque = propios.filter((e) => !clavesSuyas.has(claveEfecto(e)))
            return {
              ...c,
              tono: { ...tonoNeutro, ...look.tono },
              efectos: [...sinChoque, ...suyos],
              combinacion: look.id,
            }
          }),
        },
      }
    }),

  actualizarEncuadre: (id, cambios) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) => {
          if (c.id !== id) return c
          // se parte del encuadre vigente, o del neutro si el clip aún no tenía
          const base = c.encuadre ?? { x: 0.5, y: 0.5, escala: 1 }
          return { ...c, encuadre: { ...base, ...cambios } }
        }),
      },
    })),

  girarClip: (id, delta) =>
    set((s) => {
      const clip = s.pista.clips.find((c) => c.id === id)
      if (!clip) return {}
      const prev = clip.encuadre ?? { x: 0.5, y: 0.5, escala: 1 }
      const rotacion = (prev.rotacion ?? 0) + delta
      // el clip se recentra y vuelve a escala 1 al girar (conservando su volteo), para
      // que encaje limpio en el lienzo nuevo sin arrastrar un reencuadre anterior
      const nuevoEnc = { x: 0.5, y: 0.5, escala: 1, rotacion, espejoH: prev.espejoH, espejoV: prev.espejoV }
      const clips = s.pista.clips.map((c) => (c.id === id ? { ...c, encuadre: nuevoEnc } : c))

      // el lienzo adopta la orientación del video ya girado: se parte de las medidas
      // nativas del proyecto y, si el video queda de lado, se intercambian ancho y alto
      const auto = s.resolucionAuto
      const res = giradoUnCuarto(rotacion) ? { ancho: auto.alto, alto: auto.ancho } : { ...auto }

      // las capas no deben deformarse con el cambio de proporción: el ancho va en
      // fracción del ancho y el alto en fracción del alto, así que se compensan por el
      // factor inverso para conservar sus píxeles, igual que hace setLienzo
      const fx = s.resolucion.ancho / res.ancho
      const fy = s.resolucion.alto / res.alto
      const capas =
        fx === 1 && fy === 1
          ? s.capas
          : s.capas.map((c) => {
              if (c.tipo === 'figura' || c.tipo === 'censura') {
                return { ...c, anchoRel: c.anchoRel * fx, altoRel: c.altoRel * fy }
              }
              if (c.tipo === 'imagen') {
                return { ...c, anchoRel: c.anchoRel * fx, altoRel: c.altoRel !== undefined ? c.altoRel * fy : c.altoRel }
              }
              if (c.tipo === 'trazo') {
                return { ...c, trazos: c.trazos.map((t) => t.map((p) => ({ x: p.x * fx, y: p.y * fy }))) }
              }
              return c
            })

      return { pista: { ...s.pista, clips }, resolucion: res, capas }
    }),

  resetEncuadre: (id) =>
    set((s) => ({
      pista: {
        ...s.pista,
        // quitar el encuadre por completo devuelve el clip al centrado natural
        clips: s.pista.clips.map((c) => (c.id === id ? { ...c, encuadre: undefined } : c)),
      },
    })),

  recortarClipImagen: (id, cambios) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) => {
          if (c.id !== id) return c
          const base = c.recorte ?? { izq: 0, der: 0, arr: 0, aba: 0 }
          // cada lado se mantiene dentro de rango y sin cruzar al de enfrente, para
          // que el recuadro conserve al menos un mínimo de imagen visible
          const n = { ...base, ...cambios }
          const MIN = 0.05
          n.izq = Math.max(0, Math.min(1 - MIN - n.der, n.izq))
          n.der = Math.max(0, Math.min(1 - MIN - n.izq, n.der))
          n.arr = Math.max(0, Math.min(1 - MIN - n.aba, n.arr))
          n.aba = Math.max(0, Math.min(1 - MIN - n.arr, n.aba))
          return { ...c, recorte: n }
        }),
      },
    })),

  resetRecorteClipImagen: (id) =>
    set((s) => ({
      pista: {
        ...s.pista,
        clips: s.pista.clips.map((c) => (c.id === id ? { ...c, recorte: undefined } : c)),
      },
    })),
})
