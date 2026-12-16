import { KeyframePos } from '../../types/layers'
import { simplificarRecorrido } from '../../lib/layers/motion'
import { entre01 } from './helpers'
import { Ajustar, Obtener } from './types'

// el recorrido de una capa en movimiento. se graba la toma, con su cuenta regresiva y su respaldo, y después se retocan los nodos

export interface MotionSlice {
  grabandoMovimiento: boolean

  // qué capa se está grabando ahora mismo. sirve para que la reproducción ensanche
  // su bloque cuadro a cuadro mientras dura la toma, aunque el cursor no se mueva
  capaGrabando: string | null

  // una sesión de grabación está abierta desde que se pulsa grabar hasta que se
  // guarda o se cancela. dentro de ella se puede pausar y reanudar cuantas veces
  // haga falta, moviendo o cambiando el elemento entre medias
  grabacionActiva: boolean

  // copia del recorrido y del sitio del elemento al abrir la toma, por si se
  // cancela: así descartar deja la capa tal como estaba antes de grabar
  respaldoGrabacion: { id: string; keyframes: KeyframePos[]; duracion: number; x: number; y: number } | null

  // momento en el que arrancó la grabación, para mostrar el tiempo transcurrido
  inicioGrabacion: number | null

  // cuenta regresiva antes de empezar a grabar, para dar tiempo a colocar el
  // cursor. se puede apagar y elegir cuántos segundos dura
  cuentaActiva: boolean

  segundosCuenta: number

  // segundos que restan de la cuenta en curso, o null si no hay ninguna corriendo
  cuentaEnCurso: number | null

  // a qué ritmo corre el video mientras se graba un recorrido
  velocidadGrabacion: number

  // modo pincel de nodos: con él activo, pulsar sobre la línea añade un punto y
  // pulsar sobre un nodo lo borra, con el cursor en forma de mira
  editandoNodos: boolean

  setGrabandoMovimiento: (v: boolean) => void

  // abre la toma sobre una capa: guarda el respaldo y deja todo listo para que la
  // cuenta regresiva y la reproducción arranquen la captura
  iniciarGrabacion: (id: string) => void

  // suelta el cursor o el espacio pausan la captura sin cerrar la toma
  pausarGrabacion: () => void

  reanudarGrabacion: () => void

  // cierra la toma quedándose con lo grabado, o descartándolo y volviendo al respaldo
  guardarGrabacion: () => void

  cancelarGrabacion: () => void

  // estira el bloque de la capa que se graba hasta el cabezal, para que no se corte
  // ni el elemento desaparezca mientras la toma avanza
  crecerCapaGrabando: (playhead: number) => void

  // reduce los cientos de puntos de una grabación a los que definen la forma
  simplificarCapa: (id: string) => void

  setCuentaActiva: (v: boolean) => void
  setSegundosCuenta: (n: number) => void
  setCuentaEnCurso: (n: number | null) => void
  desplazarCapa: (id: string, dx: number, dy: number) => void
  registrarPunto: (id: string, playhead: number, x: number, y: number) => void
  quitarMovimiento: (id: string) => void

  // el recorrido grabado se puede retocar después: mover un nodo o borrarlo
  moverKeyframe: (id: string, indice: number, x: number, y: number) => void

  quitarKeyframe: (id: string, indice: number) => void

  // añade un nodo en el instante t (relativo al arranque de la capa) con su posición,
  // para el pincel que mete puntos pulsando sobre la línea del recorrido
  insertarKeyframe: (id: string, t: number, x: number, y: number) => void

  // ablanda el recorrido llevando cada nodo hacia el promedio de sus vecinos
  suavizarCapa: (id: string) => void

  // fija los tiradores de curvatura de un nodo (la tangente de la curva a su
  // paso). con undefined en ambos, el nodo vuelve a calcular su tangente solo
  setTiradorNodo: (id: string, indice: number, hx?: number, hy?: number) => void

  setVelocidadGrabacion: (v: number) => void
  setEditandoNodos: (v: boolean) => void
}

export const createMotionSlice = (set: Ajustar, get: Obtener): MotionSlice => ({
  grabandoMovimiento: false,
  capaGrabando: null,
  grabacionActiva: false,
  respaldoGrabacion: null,
  inicioGrabacion: null,
  cuentaActiva: true,
  segundosCuenta: 3,
  cuentaEnCurso: null,
  velocidadGrabacion: 0.5,
  editandoNodos: false,

  setGrabandoMovimiento: (v) =>
    // interruptor crudo de captura. la simplificación del recorrido ya no ocurre
    // aquí: una toma se pausa y se reanuda varias veces, y reducir los puntos en
    // cada pausa perdería resolución. eso se hace una sola vez, al guardar la toma
    set({ grabandoMovimiento: v, inicioGrabacion: v ? performance.now() : null }),

  iniciarGrabacion: (id) =>
    set((s) => {
      const capa = s.capas.find((c) => c.id === id)
      if (!capa) return {}
      return {
        grabacionActiva: true,
        capaGrabando: id,
        capaSeleccionada: id,
        // se guarda cómo estaba la capa para poder descartar la toma entera
        respaldoGrabacion: {
          id,
          keyframes: capa.keyframes.map((k) => ({ ...k })),
          duracion: capa.duracion,
          x: capa.x,
          y: capa.y,
        },
      }
    }),

  pausarGrabacion: () => {
    set({ grabandoMovimiento: false, inicioGrabacion: null })
    get().pausar()
  },

  reanudarGrabacion: () => {
    set({ grabandoMovimiento: true, inicioGrabacion: performance.now() })
    get().reproducir()
  },

  guardarGrabacion: () => {
    get().pausar()
    set((s) => {
      const id = s.capaGrabando
      return {
        grabandoMovimiento: false,
        grabacionActiva: false,
        capaGrabando: null,
        respaldoGrabacion: null,
        inicioGrabacion: null,
        // ya cerrada la toma se reduce el recorrido grabado a pulso a los puntos que
        // definen su forma, para poder editarlo nodo a nodo
        capas: s.capas.map((c) =>
          c.id === id && c.keyframes.length > 2
            ? { ...c, keyframes: simplificarRecorrido(c.keyframes) }
            : c,
        ),
      }
    })
  },

  cancelarGrabacion: () => {
    get().pausar()
    set((s) => {
      const r = s.respaldoGrabacion
      return {
        grabandoMovimiento: false,
        grabacionActiva: false,
        capaGrabando: null,
        respaldoGrabacion: null,
        inicioGrabacion: null,
        // se devuelve la capa a como estaba antes de abrir la toma
        capas: r
          ? s.capas.map((c) =>
              c.id === r.id ? { ...c, keyframes: r.keyframes, duracion: r.duracion, x: r.x, y: r.y } : c,
            )
          : s.capas,
      }
    })
  },

  crecerCapaGrabando: (playhead) =>
    set((s) => {
      const id = s.capaGrabando
      if (!id) return {}
      let cambio = false
      const capas = s.capas.map((c) => {
        if (c.id !== id) return c
        // se estira un pelín por delante del cabezal (no justo hasta él), para que el
        // elemento no parpadee en el borde: el cabezal avanza un cuadro cada vez y si
        // el bloque acabara exactamente en él, quedaría un instante fuera de rango
        const dentro = Math.max(0, playhead - c.inicio) + 0.2
        if (dentro <= c.duracion) return c
        cambio = true
        return { ...c, duracion: dentro }
      })
      return cambio ? { capas } : {}
    }),

  simplificarCapa: (id) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id && c.keyframes.length > 2
          ? { ...c, keyframes: simplificarRecorrido(c.keyframes) }
          : c,
      ),
    })),

  setCuentaActiva: (v) => set({ cuentaActiva: v }),
  setSegundosCuenta: (n) => set({ segundosCuenta: Math.max(1, Math.min(10, Math.round(n))) }),
  setCuentaEnCurso: (n) => set({ cuentaEnCurso: n }),

  // desplaza una capa completa: mueve su posición fija y, si tiene recorrido,
  // arrastra todos sus puntos a la vez para conservar la forma del movimiento
  desplazarCapa: (id, dx, dy) =>
    set((s) => ({
      capas: s.capas.map((c) => {
        if (c.id !== id) return c
        return {
          ...c,
          x: entre01(c.x + dx),
          y: entre01(c.y + dy),
          keyframes: c.keyframes.map((k) => ({ ...k, x: entre01(k.x + dx), y: entre01(k.y + dy) })),
        }
      }),
    })),

  // registra un punto del recorrido en el instante actual. si ya hay uno muy
  // cerca en el tiempo, lo reemplaza; si no, lo inserta en orden
  registrarPunto: (id, playhead, x, y) =>
    set((s) => ({
      capas: s.capas.map((c) => {
        if (c.id !== id) return c
        // el punto va en el instante del cabezal, medido desde el arranque de la
        // capa. si el movimiento dura más que el bloque, el bloque se estira para
        // abarcarlo (el recorrido manda), en vez de recortar los puntos al final
        const dentro = Math.max(0, playhead - c.inicio)
        const duracion = Math.max(c.duracion, dentro)
        const t = dentro
        const punto = { t, x: entre01(x), y: entre01(y) }
        const otros = c.keyframes.filter((k) => Math.abs(k.t - t) > 0.03)
        const keyframes = [...otros, punto].sort((a, b) => a.t - b.t)
        return { ...c, duracion, keyframes }
      }),
    })),

  quitarMovimiento: (id) =>
    set((s) => ({
      capas: s.capas.map((c) => (c.id === id ? { ...c, keyframes: [] } : c)),
    })),

  moverKeyframe: (id, indice, x, y) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id
          ? {
              ...c,
              // solo cambia dónde pasa la capa, no cuándo: el instante de cada
              // nodo se respeta para no descuadrar el recorrido con el video
              keyframes: c.keyframes.map((k, i) =>
                i === indice
                  ? { ...k, x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) }
                  : k,
              ),
            }
          : c,
      ),
    })),

  quitarKeyframe: (id, indice) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id ? { ...c, keyframes: c.keyframes.filter((_, i) => i !== indice) } : c,
      ),
    })),

  // mete un nodo nuevo en el recorrido en el instante t (relativo al arranque de la
  // capa) con la posición dada. sirve para el pincel de nodos: pulsar sobre la línea
  // añade un punto por donde pasar, y la curva se reacomoda para respetarlo
  insertarKeyframe: (id, t, x, y) =>
    set((s) => ({
      capas: s.capas.map((c) => {
        if (c.id !== id) return c
        const punto = { t: Math.max(0, t), x: entre01(x), y: entre01(y) }
        // si cae casi encima de otro, se sustituye en vez de amontonar dos nodos
        const otros = c.keyframes.filter((k) => Math.abs(k.t - punto.t) > 0.02)
        const keyframes = [...otros, punto].sort((a, b) => a.t - b.t)
        return { ...c, keyframes }
      }),
    })),

  // suaviza el recorrido redondeando la posición de cada nodo hacia el promedio de
  // sus vecinos. es el equivalente rápido a repasar la línea a mano para quitarle
  // los temblores, sin tener que tocar los tiradores uno por uno. los extremos se
  // quedan donde están para no acortar ni alargar el trazo
  suavizarCapa: (id) =>
    set((s) => ({
      capas: s.capas.map((c) => {
        if (c.id !== id || c.keyframes.length < 3) return c
        const k = c.keyframes
        const keyframes = k.map((p, i) => {
          if (i === 0 || i === k.length - 1) return { ...p, hx: undefined, hy: undefined }
          const a = k[i - 1]
          const b = k[i + 1]
          // media ponderada: el propio nodo pesa la mitad y cada vecino un cuarto,
          // así se ablanda el pico sin que el trazo se despegue de por donde iba
          return {
            ...p,
            x: entre01(p.x * 0.5 + a.x * 0.25 + b.x * 0.25),
            y: entre01(p.y * 0.5 + a.y * 0.25 + b.y * 0.25),
            hx: undefined,
            hy: undefined,
          }
        })
        return { ...c, keyframes }
      }),
    })),

  setTiradorNodo: (id, indice, hx, hy) =>
    set((s) => ({
      capas: s.capas.map((c) =>
        c.id === id
          ? {
              ...c,
              // igual que al mover un nodo, el instante no cambia: solo se ajusta
              // la tangente. escribir hx/hy hace que posicionCapa deje de inferir
              // la pendiente y respete la curvatura que el usuario acaba de dar
              keyframes: c.keyframes.map((k, i) =>
                i === indice ? { ...k, hx, hy } : k,
              ),
            }
          : c,
      ),
    })),

  setVelocidadGrabacion: (v) => set({ velocidadGrabacion: v }),
  setEditandoNodos: (v) => set({ editandoNodos: v }),
})
