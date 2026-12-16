import { Herramienta, Ajustar } from './types'

// estado de la interfaz del editor, que nunca pertenece al documento. incluye la herramienta abierta, la categoría del panel
// contextual, el lado de la transición, el menú contextual y la ventana de confirmación

export interface UiSlice {
  herramienta: Herramienta

  // categoría abierta del panel contextual de la derecha. es de vista, no del
  // documento, pero vive en el store para que los overlays del visor (el recuadro
  // de recorte, por ejemplo) sepan cuándo aparecer al abrirla desde ahí
  categoriaClip: string | null

  // lado de la transición que el panel de transiciones muestra activo (inicio o final del clip). se
  // sincroniza al agarrar una cuña en la línea de tiempo, para que se resalte la que de verdad se tocó
  ladoTransicion: 'inicio' | 'final'

  // menú que sale al pulsar con el botón derecho sobre un bloque de la línea de
  // tiempo. guarda dónde se pulsó y sobre qué, y de ahí sale lo que se ofrece
  menuContextual: { x: number; y: number; tipo: 'clip' | 'capa' | 'audio' | 'region' | 'pista' | 'carril-audio' | 'carril-texto'; id: string } | null

  // ventana de confirmación global: cualquier sitio pide un aviso con su texto y su
  // acción, y se pinta con el mismo modal bonito de siempre en vez del feo del
  // navegador. es de vista, no entra al historial
  confirmacion: { titulo: string; mensaje: string; aceptar?: string; cancelar?: string; onAceptar: () => void } | null

  setHerramienta: (h: Herramienta) => void
  setCategoriaClip: (c: string | null) => void
  setLadoTransicion: (lado: 'inicio' | 'final') => void
  abrirMenuContextual: (m: { x: number; y: number; tipo: 'clip' | 'capa' | 'audio' | 'region' | 'pista' | 'carril-audio' | 'carril-texto'; id: string }) => void
  cerrarMenuContextual: () => void
  pedirConfirmacion: (c: { titulo: string; mensaje: string; aceptar?: string; cancelar?: string; onAceptar: () => void }) => void
  cerrarConfirmacion: () => void
}

export const createUiSlice = (set: Ajustar): UiSlice => ({
  herramienta: 'proyecto',
  categoriaClip: null,
  ladoTransicion: 'inicio',
  menuContextual: null,
  confirmacion: null,

  setHerramienta: (h) =>
    set((s) => ({
      herramienta: h,
      // al entrar a Dibujar desde otra pestaña se arranca con el lápiz y sin dibujo elegido, de modo
      // que el primer trazo abre un dibujo nuevo e independiente
      modoDibujo: h === 'dibujar' && s.herramienta !== 'dibujar' ? 'lapiz' : s.modoDibujo,
      capaSeleccionada:
        h === 'dibujar' &&
        s.herramienta !== 'dibujar' &&
        s.capas.find((c) => c.id === s.capaSeleccionada)?.tipo === 'trazo'
          ? null
          : s.capaSeleccionada,
      // cambiar de herramienta corta cualquier grabación de recorrido que
      // estuviera en marcha. si no, la grabación abierta para una censura seguía
      // viva al pasar a dibujar, y el panel aparecía en rojo diciendo que estaba
      // grabando algo que nadie había empezado ahí
      grabandoMovimiento: false,
      dibujandoMascara: h === 'censura' ? s.dibujandoMascara : false,
      // abrir cualquier herramienta cierra el recorte rápido; el recorte pasa a
      // gobernarse por la herramienta o la categoría elegida
      recorteRapido: false,
    })),

  setCategoriaClip: (c) => set({ categoriaClip: c }),
  setLadoTransicion: (lado) => set({ ladoTransicion: lado }),
  abrirMenuContextual: (m) => set({ menuContextual: m }),
  cerrarMenuContextual: () => set({ menuContextual: null }),
  pedirConfirmacion: (c) => set({ confirmacion: c }),
  cerrarConfirmacion: () => set({ confirmacion: null }),
})
