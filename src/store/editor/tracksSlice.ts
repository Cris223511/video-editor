import { PistaMeta } from '../../types/timeline'
import { duracionTotal } from '../../lib/timeline/clips'
import { MAX_PISTAS, ALTO_PISTA_BASE, ALTO_PISTA_MIN, ALTO_PISTA_MAX } from './constants'
import { metaPista } from './helpers'
import { calcularPodaVideo } from './pruning'
import { Ajustar } from './types'

// las pistas de video, con cuántas hay, su alto y sus metadatos, y todo lo que las crea, las mueve, las duplica o las poda

export interface TracksSlice {
  // niveles de video visibles y el alto en píxeles de cada uno. los clips viven
  // todos en la misma lista y su campo pista dice en cuál se dibujan
  numPistas: number

  altosPista: number[]

  // metadatos de cada nivel, en el mismo orden que altosPista. lo que decide si
  // un nivel suena, se ve o se puede tocar vive aquí
  pistasMeta: PistaMeta[]

  agregarPista: () => void

  // crea un nivel nuevo en la posición indicada empujando hacia arriba los que ya
  // estaban en ese índice o por encima. si se pasa un clip, aterriza en el nivel
  // recién creado. es lo que permite soltar un clip entre dos pistas y abrir un
  // hueco propio para él
  insertarPistaEn: (indice: number, clipId?: string) => void

  // abre VARIAS pistas nuevas de video a la vez para dejar caer ahí un grupo que abarca varias filas.
  // el grupo aterriza en la franja recién creada conservando su forma (los offsets de fila entre sus
  // miembros), y se crean tantas pistas como filas ocupa el grupo. la usa el arrastre vertical de un
  // conjunto hacia una separación
  insertarPistasGrupo: (indice: number, ids: string[]) => void

  quitarPista: (indice: number) => void

  // duplica una pista de video entera con sus clips, figuras e imágenes, en una
  // pista nueva justo encima
  duplicarPista: (indice: number) => void

  // quita las pistas de video que quedaron vacías (sin clips ni figuras ni
  // imágenes), conservando siempre al menos una. se llama al soltar un clip tras
  // moverlo, para que una fila que quedó sin nada desaparezca sola
  podarPistasVacias: () => void

  alternarSilencioPista: (indice: number) => void
  alternarOcultarPista: (indice: number) => void
  alternarBloquearPista: (indice: number) => void

  // sube o baja un nivel un puesto, llevándose consigo sus clips, su alto y sus
  // metadatos. 'arriba' lo acerca a la cima (índice mayor), 'abajo' al suelo
  reordenarPista: (indice: number, direccion: 'arriba' | 'abajo') => void

  renombrarPista: (indice: number, nombre: string) => void
  setAltoPista: (indice: number, alto: number) => void
}

export const createTracksSlice = (set: Ajustar): TracksSlice => ({
  numPistas: 1,
  altosPista: [64],
  pistasMeta: [metaPista(1)],

  // el nivel nuevo aparece encima de los demás, vacío y con el alto estándar y
  // sus metadatos en reposo
  agregarPista: () =>
    set((s) => {
      if (s.numPistas >= MAX_PISTAS) return {}
      return {
        numPistas: s.numPistas + 1,
        altosPista: [...s.altosPista, ALTO_PISTA_BASE],
        pistasMeta: [...s.pistasMeta, metaPista(s.numPistas + 1)],
      }
    }),

  // abre un nivel intermedio en el índice pedido. todo lo que vivía en ese índice
  // o más arriba sube un puesto para dejarle sitio, y los tres arrays (clips por
  // su campo pista, altos y metadatos) se corren igual para no descuadrarse. si
  // llega un clip, se le muda al nivel recién nacido; así soltar entre dos pistas
  // crea la fila y deja el clip dentro de una sola pasada
  insertarPistaEn: (indice, id) =>
    set((s) => {
      if (s.numPistas >= MAX_PISTAS) return {}
      const k = Math.max(0, Math.min(s.numPistas, indice))
      // el id que llega puede ser de un clip o de una figura o imagen (que ahora
      // viven en pistas de video). se muda ese elemento a la pista recién nacida y
      // todo lo que estaba en ese índice o por encima sube un puesto
      const clips = s.pista.clips.map((c) => {
        if (id && c.id === id) return { ...c, pista: k }
        return c.pista >= k ? { ...c, pista: c.pista + 1 } : c
      })
      const capas = s.capas.map((c) => {
        if (c.tipo !== 'figura' && c.tipo !== 'imagen') return c
        if (id && c.id === id) return { ...c, nivel: k }
        return (c.nivel ?? 0) >= k ? { ...c, nivel: (c.nivel ?? 0) + 1 } : c
      })
      const altosPista = [...s.altosPista]
      altosPista.splice(k, 0, ALTO_PISTA_BASE)
      const pistasMeta = [...s.pistasMeta]
      pistasMeta.splice(k, 0, metaPista(s.numPistas + 1))
      const esCapa = s.capas.some((c) => c.id === id)
      return {
        numPistas: s.numPistas + 1,
        altosPista,
        pistasMeta,
        pista: { ...s.pista, clips },
        capas,
        clipSeleccionado: esCapa ? s.clipSeleccionado : (id ?? s.clipSeleccionado),
      }
    }),

  insertarPistasGrupo: (indice, ids) =>
    set((s) => {
      if (s.numPistas >= MAX_PISTAS) return {}
      const dentro = new Set(ids)
      const esVid = (c: (typeof s.capas)[number]) => c.tipo === 'figura' || c.tipo === 'imagen'
      const gClips = s.pista.clips.filter((c) => dentro.has(c.id))
      const gCapas = s.capas.filter((c) => dentro.has(c.id) && esVid(c))
      const pistas = [...gClips.map((c) => c.pista), ...gCapas.map((c) => c.nivel ?? 0)]
      if (pistas.length === 0) return {}
      // cuántas filas ocupa el grupo (de la más baja a la más alta); se crearán tantas, sin pasar del
      // tope de pistas
      const pMin = Math.min(...pistas)
      const pMax = Math.max(...pistas)
      const n = Math.min(pMax - pMin + 1, MAX_PISTAS - s.numPistas)
      if (n <= 0) return {}
      const k = Math.max(0, Math.min(s.numPistas, indice))
      // el grupo cae en las pistas nuevas k..k+n-1 según su fila relativa; lo demás que estuviera en k
      // o por encima sube n puestos para hacerle sitio
      const dest = (vieja: number) => k + Math.min(n - 1, Math.max(0, vieja - pMin))
      const clips = s.pista.clips.map((c) =>
        dentro.has(c.id) ? { ...c, pista: dest(c.pista) } : c.pista >= k ? { ...c, pista: c.pista + n } : c,
      )
      const capas = s.capas.map((c) => {
        if (!esVid(c)) return c
        if (dentro.has(c.id)) return { ...c, nivel: dest(c.nivel ?? 0) }
        return (c.nivel ?? 0) >= k ? { ...c, nivel: (c.nivel ?? 0) + n } : c
      })
      const altosPista = [...s.altosPista]
      const pistasMeta = [...s.pistasMeta]
      for (let i = 0; i < n; i++) {
        altosPista.splice(k, 0, ALTO_PISTA_BASE)
        pistasMeta.splice(k, 0, metaPista(s.numPistas + 1 + i))
      }
      return { numPistas: s.numPistas + n, altosPista, pistasMeta, pista: { ...s.pista, clips }, capas }
    }),

  // al eliminar un nivel se van con él sus clips, y los que estaban por encima
  // bajan una posición para que no queden filas huecas en medio. su alto y sus
  // metadatos se retiran a la vez para que los tres arrays sigan cuadrando
  quitarPista: (indice) =>
    set((s) => {
      if (s.numPistas <= 1) return {}
      const clips = s.pista.clips
        .filter((c) => c.pista !== indice)
        .map((c) => (c.pista > indice ? { ...c, pista: c.pista - 1 } : c))
      // las figuras e imágenes de esa pista se van con ella, igual que los clips;
      // las de pistas superiores bajan un puesto para no quedar descolgadas
      const capas = s.capas
        .filter((c) => !((c.tipo === 'figura' || c.tipo === 'imagen') && (c.nivel ?? 0) === indice))
        .map((c) =>
          (c.tipo === 'figura' || c.tipo === 'imagen') && (c.nivel ?? 0) > indice
            ? { ...c, nivel: (c.nivel ?? 0) - 1 }
            : c,
        )
      const altosPista = s.altosPista.filter((_, i) => i !== indice)
      const pistasMeta = s.pistasMeta.filter((_, i) => i !== indice)
      const seguiaVivo = clips.some((c) => c.id === s.clipSeleccionado)
      const capaViva = capas.some((c) => c.id === s.capaSeleccionada)
      return {
        numPistas: s.numPistas - 1,
        altosPista,
        pistasMeta,
        pista: { ...s.pista, clips },
        capas,
        clipSeleccionado: seguiaVivo ? s.clipSeleccionado : null,
        capaSeleccionada: capaViva ? s.capaSeleccionada : null,
        playhead: Math.min(s.playhead, duracionTotal(clips)),
      }
    }),

  // duplica una pista entera: sus clips, figuras e imágenes se copian a una pista
  // nueva que nace justo encima. todo lo que estaba en ese índice o más arriba sube
  // un puesto para dejarle sitio, igual que al insertar
  duplicarPista: (indice) =>
    set((s) => {
      if (s.numPistas >= MAX_PISTAS) return {}
      const destino = indice + 1
      const clipsCorridos = s.pista.clips.map((c) => (c.pista >= destino ? { ...c, pista: c.pista + 1 } : c))
      const copiasClips = s.pista.clips
        .filter((c) => c.pista === indice)
        .map((c) => ({ ...c, id: crypto.randomUUID(), pista: destino, tono: { ...c.tono }, efectos: c.efectos.map((e) => ({ ...e })) }))
      const capasCorridas = s.capas.map((c) =>
        (c.tipo === 'figura' || c.tipo === 'imagen') && (c.nivel ?? 0) >= destino
          ? { ...c, nivel: (c.nivel ?? 0) + 1 }
          : c,
      )
      const copiasCapas = s.capas
        .filter((c) => (c.tipo === 'figura' || c.tipo === 'imagen') && (c.nivel ?? 0) === indice)
        .map((c) => ({ ...c, id: crypto.randomUUID(), nivel: destino }))
      const altosPista = [...s.altosPista]
      altosPista.splice(destino, 0, s.altosPista[indice] ?? ALTO_PISTA_BASE)
      const pistasMeta = [...s.pistasMeta]
      pistasMeta.splice(destino, 0, { ...metaPista(s.numPistas + 1), nombre: `${s.pistasMeta[indice]?.nombre ?? 'Video'} (copia)` })
      return {
        numPistas: s.numPistas + 1,
        altosPista,
        pistasMeta,
        pista: { ...s.pista, clips: [...clipsCorridos, ...copiasClips] },
        capas: [...capasCorridas, ...copiasCapas],
      }
    }),

  podarPistasVacias: () =>
    set((s) => {
      const poda = calcularPodaVideo(s.pista.clips, s.capas, s.numPistas, s.altosPista, s.pistasMeta)
      if (!poda) return {}
      return {
        numPistas: poda.numPistas,
        altosPista: poda.altosPista,
        pistasMeta: poda.pistasMeta,
        pista: { ...s.pista, clips: poda.clips },
        capas: poda.capas,
      }
    }),

  alternarSilencioPista: (indice) =>
    set((s) => ({
      pistasMeta: s.pistasMeta.map((m, i) => (i === indice ? { ...m, silenciada: !m.silenciada } : m)),
    })),

  alternarOcultarPista: (indice) =>
    set((s) => ({
      pistasMeta: s.pistasMeta.map((m, i) => (i === indice ? { ...m, oculta: !m.oculta } : m)),
    })),

  alternarBloquearPista: (indice) =>
    set((s) => ({
      pistasMeta: s.pistasMeta.map((m, i) => (i === indice ? { ...m, bloqueada: !m.bloqueada } : m)),
    })),

  // intercambia un nivel con su vecino. los clips de ambos cambian su índice de
  // pista para viajar con la fila, y el alto y los metadatos se permutan igual,
  // de modo que lo que ves subir o bajar arrastra todo su contenido
  reordenarPista: (indice, direccion) =>
    set((s) => {
      const otro = direccion === 'arriba' ? indice + 1 : indice - 1
      if (otro < 0 || otro >= s.numPistas) return {}
      const clips = s.pista.clips.map((c) =>
        c.pista === indice
          ? { ...c, pista: otro }
          : c.pista === otro
            ? { ...c, pista: indice }
            : c,
      )
      // las figuras e imágenes viajan con su pista igual que los clips: si estaban
      // en una de las dos filas que se permutan, cambian de nivel para seguirla
      const capas = s.capas.map((c) => {
        if (c.tipo !== 'figura' && c.tipo !== 'imagen') return c
        const n = c.nivel ?? 0
        if (n === indice) return { ...c, nivel: otro }
        if (n === otro) return { ...c, nivel: indice }
        return c
      })
      const altosPista = [...s.altosPista]
      ;[altosPista[indice], altosPista[otro]] = [altosPista[otro], altosPista[indice]]
      const pistasMeta = [...s.pistasMeta]
      ;[pistasMeta[indice], pistasMeta[otro]] = [pistasMeta[otro], pistasMeta[indice]]
      return { pista: { ...s.pista, clips }, capas, altosPista, pistasMeta }
    }),

  renombrarPista: (indice, nombre) =>
    set((s) => {
      // un nombre en blanco no se guarda, el nivel se queda con el que tenía. así
      // el usuario puede borrar y desistir sin dejar la fila sin rótulo
      const limpio = nombre.slice(0, 40)
      const pistasMeta = s.pistasMeta.map((m, i) => (i === indice ? { ...m, nombre: limpio } : m))
      return { pistasMeta }
    }),

  setAltoPista: (indice, alto) =>
    set((s) => ({
      altosPista: s.altosPista.map((a, i) =>
        i === indice ? Math.round(Math.min(ALTO_PISTA_MAX, Math.max(ALTO_PISTA_MIN, alto))) : a,
      ),
    })),
})
