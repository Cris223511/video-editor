import { Marco } from '../../types/marco'
import { Ajustar } from './types'

// el lienzo del proyecto, con su resolución, su fondo y su marco

export interface CanvasSlice {
  resolucion: { ancho: number; alto: number }
  resolucionAuto: { ancho: number; alto: number }
  lienzoManual: boolean
  colorFondo: string

  // qué rellena las bandas cuando el video no cubre el lienzo entero
  fondo: 'color' | 'desenfoque'

  // cuánto se desenfoca ese relleno, de 1 a 100
  desenfoqueFondo: number

  // giro del relleno borroso, en pasos de 90° (0/90/180/270). solo orienta el fondo,
  // no el video de delante
  fondoGiro: number

  marco: Marco
  setLienzo: (ancho: number, alto: number) => void
  setLienzoAuto: () => void
  setColorFondo: (color: string) => void
  setFondo: (f: 'color' | 'desenfoque') => void
  setDesenfoqueFondo: (v: number) => void
  setFondoGiro: (v: number) => void
  setMarco: (cambios: Partial<Marco>) => void
}

export const createCanvasSlice = (set: Ajustar): CanvasSlice => ({
  resolucion: { ancho: 1920, alto: 1080 },
  resolucionAuto: { ancho: 1920, alto: 1080 },
  lienzoManual: false,
  colorFondo: '#000000',
  fondo: 'color',
  desenfoqueFondo: 45,
  fondoGiro: 0,
  marco: { tipo: 'ninguno', color: '#ffffff', grosor: 30, radio: 40 },

  setLienzo: (ancho, alto) =>
    set((s) => {
      // cuando hay un solo clip, al cambiar la proporción del lienzo el video se
      // reacomoda solo (centrado, a escala 1) para acoplarse al nuevo cuadro, aunque
      // estuviera reencuadrado. pero se conserva su giro y su volteo: cambiar la
      // proporción no debe deshacer la rotación que el usuario aplicó al video. con
      // varios clips no se toca nada, porque cada uno pudo colocarse a mano
      const clips = s.pista.clips
      const reacomodar = (c: typeof clips[number]) => {
        const gira = c.encuadre?.rotacion || c.encuadre?.espejoH || c.encuadre?.espejoV
        if (!gira) return { ...c, encuadre: undefined }
        return {
          ...c,
          encuadre: {
            x: 0.5,
            y: 0.5,
            escala: 1,
            rotacion: c.encuadre?.rotacion,
            espejoH: c.encuadre?.espejoH,
            espejoV: c.encuadre?.espejoV,
          },
        }
      }
      const pista =
        clips.length === 1 ? { ...s.pista, clips: clips.map(reacomodar) } : s.pista

      // los elementos (figuras, imágenes, censuras, dibujos) no deben cambiar de
      // tamaño ni deformarse al cambiar la proporción. como el ancho se guarda en
      // fracción del ancho del lienzo y el alto en fracción del alto, un cambio de
      // proporción distorsionaría la figura; para evitarlo se reescalan sus medidas
      // por el factor inverso, de modo que conserven sus píxeles exactos. el grosor y
      // el tamaño de letra van en píxeles del lienzo y la posición en fracción, así
      // que se dejan como están (una figura centrada sigue centrada)
      const fx = s.resolucion.ancho / ancho
      const fy = s.resolucion.alto / alto
      const capas =
        fx === 1 && fy === 1
          ? s.capas
          : s.capas.map((c) => {
              if (c.tipo === 'figura' || c.tipo === 'censura') {
                return { ...c, anchoRel: c.anchoRel * fx, altoRel: c.altoRel * fy }
              }
              if (c.tipo === 'imagen') {
                return {
                  ...c,
                  anchoRel: c.anchoRel * fx,
                  altoRel: c.altoRel !== undefined ? c.altoRel * fy : c.altoRel,
                }
              }
              if (c.tipo === 'trazo') {
                return {
                  ...c,
                  trazos: c.trazos.map((t) => t.map((p) => ({ x: p.x * fx, y: p.y * fy }))),
                }
              }
              return c
            })

      return { resolucion: { ancho, alto }, lienzoManual: true, pista, capas }
    }),

  setLienzoAuto: () =>
    set((s) => {
      // "ajustar al primer video" toma su tamaño. si ese video está girado un cuarto
      // (90° o 270°), lo que se ve tiene el ancho y el alto intercambiados, así que el
      // lienzo debe tomar esas medidas ya volteadas para calzar su proporción real
      const auto = s.resolucionAuto
      const primero = [...s.pista.clips].sort((a, b) => a.inicio - b.inicio)[0]
      const rot = primero?.encuadre?.rotacion ?? 0
      const cuarto = Math.abs(Math.round(rot / 90)) % 2 === 1
      const res = cuarto ? { ancho: auto.alto, alto: auto.ancho } : { ...auto }
      return { resolucion: res, lienzoManual: false }
    }),

  setColorFondo: (color) => set({ colorFondo: color }),
  setFondo: (f) => set({ fondo: f }),
  setDesenfoqueFondo: (v) => set({ desenfoqueFondo: Math.max(1, Math.min(100, v)) }),

  // el giro del fondo se guarda normalizado a 0/90/180/270
  setFondoGiro: (v) => set({ fondoGiro: ((Math.round(v / 90) * 90) % 360 + 360) % 360 }),

  setMarco: (cambios) => set((s) => ({ marco: { ...s.marco, ...cambios } })),
})
