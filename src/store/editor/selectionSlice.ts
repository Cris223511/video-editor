import { COLORES_GRUPO } from './constants'
import { Herramienta, Ajustar, Obtener } from './types'

// lo que está marcado en el editor. guarda el elemento suelto de cada tipo, la selección múltiple de bloques y los grupos fijos
// que los unen. los grupos se guardan con el proyecto, pero ninguna de estas acciones pasa por el historial

export interface SelectionSlice {
  clipSeleccionado: string | null
  capaSeleccionada: string | null

  // conjunto de capas marcadas a la vez, para alinearlas o distribuirlas. la
  // capaSeleccionada es la principal (la última tocada); este array las lleva
  // todas. seleccionar con aditivo (shift) suma o quita del conjunto
  capasSeleccionadas: string[]

  regionSeleccionada: string | null
  impactoSeleccionado: string | null

  // selección múltiple de bloques de la línea de tiempo. guarda ids de cualquier
  // tipo (clip de video, capa, audio o franja) para poder borrarlos o moverlos en
  // conjunto. convive con la selección de uno solo, que es la que abre los paneles
  bloquesSeleccionados: string[]

  // grupos fijos: unen varios bloques para moverlos juntos con un solo arrastre y verlos con un
  // color común. sobreviven al guardado. agrupar arma uno con lo que esté marcado; grupoDe dice a
  // qué grupo pertenece un bloque (o null); el color se puede cambiar
  grupos: import('../../types/timeline').Grupo[]

  seleccionar: (id: string | null) => void

  // deja sin selección cualquier clip, capa o región a la vez. la usa el clic en
  // una zona vacía de la línea de tiempo para soltar lo que estuviera marcado
  limpiarSeleccion: () => void

  seleccionarCapa: (id: string | null, aditivo?: boolean) => void
  seleccionarRegion: (id: string | null) => void
  seleccionarImpacto: (id: string | null) => void
  alternarBloque: (id: string) => void
  limpiarBloques: () => void

  // marca de golpe un conjunto de bloques, reemplazando lo que hubiera. la usa el
  // recuadro de arrastre de la línea de tiempo al soltar
  marcarBloques: (ids: string[]) => void

  grupoDe: (id: string) => import('../../types/timeline').Grupo | null
  agrupar: () => void
  desagrupar: (grupoId: string) => void
  setColorGrupo: (grupoId: string, color: string) => void
}

export const createSelectionSlice = (set: Ajustar, get: Obtener): SelectionSlice => ({
  clipSeleccionado: null,
  capaSeleccionada: null,
  capasSeleccionadas: [],
  regionSeleccionada: null,
  impactoSeleccionado: null,
  bloquesSeleccionados: [],
  grupos: [],

  // seleccionar un clip ya no cambia la herramienta abierta: el panel del lado se
  // queda donde estaba, así elegir un video para reencuadrarlo o alinearlo no
  // arrastra al usuario fuera de donde estaba trabajando
  seleccionar: (id) =>
    set((s) => ({
      clipSeleccionado: id,
      capaSeleccionada: id ? null : s.capaSeleccionada,
      capasSeleccionadas: id ? [] : s.capasSeleccionadas,
      regionSeleccionada: id ? null : s.regionSeleccionada,
      impactoSeleccionado: id ? null : s.impactoSeleccionado,
      // elegir un clip suelto deshace la selección múltiple. el arrastre de un grupo NO
      // pasa por aquí (el bloque omite esta llamada cuando el clic cae en un elemento ya
      // marcado), así que arrastrar el conjunto no lo desmarca; cualquier otro clic sí
      bloquesSeleccionados: id ? [] : s.bloquesSeleccionados,
      // un clic normal sobre un clip solo lo selecciona: si se venía del modo recorte
      // (abierto con el menú, la tecla C o el doble clic) se sale de él, para que
      // volver a pulsar el clip no lo reabra. entrar al recorte es siempre un gesto
      // explícito, así que apagarlo aquí no estorba: el menú vuelve a encenderlo justo
      // después de llamar a seleccionar. mismo criterio que ya usaba Escape
      herramienta: s.herramienta === 'recortar' ? 'proyecto' : s.herramienta,
      categoriaClip: s.categoriaClip === 'recortar' ? null : s.categoriaClip,
      recorteRapido: false,
    })),

  limpiarSeleccion: () =>
    set((s) => ({
      clipSeleccionado: null,
      capaSeleccionada: null,
      capasSeleccionadas: [],
      regionSeleccionada: null,
      impactoSeleccionado: null,
      bloquesSeleccionados: [],
      // soltar la selección cierra también el modo recorte del visor (rápido, por
      // herramienta o por categoría), para que no quede colgado y se reabra al volver
      // a pulsar un clip
      recorteRapido: false,
      herramienta: s.herramienta === 'recortar' ? 'proyecto' : s.herramienta,
      categoriaClip: s.categoriaClip === 'recortar' ? null : s.categoriaClip,
    })),

  seleccionarCapa: (id, aditivo) =>
    set((s) => {
      if (!id) {
        return { capaSeleccionada: null, capasSeleccionadas: [], clipSeleccionado: s.clipSeleccionado }
      }
      const capa = s.capas.find((c) => c.id === id)
      // con aditivo (shift) la capa entra o sale del conjunto sin borrar el
      // resto; sin aditivo la selección se reduce a esta sola
      const conjunto = aditivo
        ? s.capasSeleccionadas.includes(id)
          ? s.capasSeleccionadas.filter((x) => x !== id)
          : [...s.capasSeleccionadas, id]
        : [id]
      // el tipo de capa coincide con el nombre de su herramienta. un dibujo abre Dibujar, pero en modo
      // seleccionar, para que el arrastre lo mueva en vez de pintar encima. la imagen no cambia de
      // panel: sus opciones viven a la derecha y mover la pestaña de la izquierda a Proyecto sin
      // que nadie lo pida era justo lo que molestaba
      const herrCapa: Herramienta = capa
        ? capa.tipo === 'imagen'
          ? s.herramienta
          : capa.tipo === 'trazo'
            ? 'dibujar'
            : capa.tipo
        : s.herramienta
      return {
        capaSeleccionada: conjunto[conjunto.length - 1] ?? null,
        capasSeleccionadas: conjunto,
        clipSeleccionado: null,
        regionSeleccionada: null,
        impactoSeleccionado: null,
        // al elegir una sola capa se abre su herramienta; sumando al conjunto no
        // se cambia de panel, para no sacar al usuario de donde estaba
        herramienta: !aditivo && capa ? herrCapa : s.herramienta,
        modoDibujo: !aditivo && capa?.tipo === 'trazo' ? 'seleccion' : s.modoDibujo,
        // elegir una capa suelta deshace la selección múltiple de la línea de tiempo. el
        // arrastre del grupo no llama aquí, así que moverlo no lo desmarca
        bloquesSeleccionados: id ? [] : s.bloquesSeleccionados,
      }
    }),

  seleccionarRegion: (id) =>
    set((s) => ({
      regionSeleccionada: id,
      clipSeleccionado: null,
      capaSeleccionada: null,
      impactoSeleccionado: id ? null : s.impactoSeleccionado,
      herramienta: id ? 'audio' : s.herramienta,
      // igual que con los clips: elegir un audio o franja suelto deshace el conjunto. el
      // arrastre del grupo no llama aquí, así que no se desmarca al moverlo
      bloquesSeleccionados: id ? [] : s.bloquesSeleccionados,
    })),

  seleccionarImpacto: (id) =>
    set((s) => ({
      impactoSeleccionado: id,
      // elegir una bolita suelta el resto de selecciones
      clipSeleccionado: id ? null : s.clipSeleccionado,
      capaSeleccionada: id ? null : s.capaSeleccionada,
      capasSeleccionadas: id ? [] : s.capasSeleccionadas,
      regionSeleccionada: id ? null : s.regionSeleccionada,
      // una bolita nunca forma parte del conjunto marcado, así que elegirla siempre
      // deshace la selección múltiple
      bloquesSeleccionados: id ? [] : s.bloquesSeleccionados,
    })),

  alternarBloque: (id) =>
    set((s) => ({
      bloquesSeleccionados: s.bloquesSeleccionados.includes(id)
        ? s.bloquesSeleccionados.filter((x) => x !== id)
        : [...s.bloquesSeleccionados, id],
    })),

  limpiarBloques: () => set({ bloquesSeleccionados: [] }),

  marcarBloques: (ids) =>
    set((s) => {
      // un recuadro que atrapa un solo elemento no es una selección múltiple: equivale a
      // elegirlo con un clic, así que se trata como selección suelta y ofrece TODAS sus
      // opciones (no solo las dos del conjunto). se detecta su tipo para elegir el campo
      const limpio = {
        bloquesSeleccionados: [] as string[],
        clipSeleccionado: null as string | null,
        capaSeleccionada: null as string | null,
        capasSeleccionadas: [] as string[],
        regionSeleccionada: null as string | null,
        impactoSeleccionado: null as string | null,
      }
      if (ids.length === 1) {
        const id = ids[0]
        if (s.pista.clips.some((c) => c.id === id)) return { ...limpio, clipSeleccionado: id }
        if (s.capas.some((c) => c.id === id)) return { ...limpio, capaSeleccionada: id, capasSeleccionadas: [id] }
        if (s.audios.some((a) => a.id === id) || s.audioRegiones.some((r) => r.id === id))
          return { ...limpio, regionSeleccionada: id }
      }
      // varios (o ninguno): el recuadro reemplaza cualquier selección suelta de antes,
      // para que el menú y los atajos operen sobre el conjunto
      return { ...limpio, bloquesSeleccionados: ids }
    }),

  grupoDe: (id) => get().grupos.find((g) => g.miembros.includes(id)) ?? null,

  // arma un grupo con los bloques marcados (hacen falta al menos dos). los que ya estaban en otro
  // grupo se sacan de ahí para no quedar en dos a la vez; un grupo que quede con menos de dos se
  // disuelve. se le da el primer color libre para distinguirlo de los demás
  agrupar: () =>
    set((s) => {
      const miembros = [...new Set(s.bloquesSeleccionados)]
      if (miembros.length < 2) return {}
      const grupos = s.grupos
        .map((g) => ({ ...g, miembros: g.miembros.filter((m) => !miembros.includes(m)) }))
        .filter((g) => g.miembros.length >= 2)
      const usados = new Set(grupos.map((g) => g.color))
      const color = COLORES_GRUPO.find((c) => !usados.has(c)) ?? COLORES_GRUPO[grupos.length % COLORES_GRUPO.length]
      return { grupos: [...grupos, { id: crypto.randomUUID(), miembros, color }] }
    }),

  desagrupar: (grupoId) => set((s) => ({ grupos: s.grupos.filter((g) => g.id !== grupoId) })),

  setColorGrupo: (grupoId, color) =>
    set((s) => ({ grupos: s.grupos.map((g) => (g.id === grupoId ? { ...g, color } : g)) })),
})
