// grafo de audio del visor: un nodo de ganancia maestro y uno por clip, para controlar el volumen
// general, el de cada clip y el cruce de sonido de las transiciones. se separa porque lo comparten
// el bucle de reproducción y el cierre del contexto, y así queda una sola dueña de los nodos

import { useEffect, useRef } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'

export function useAudioGraph(
  audioRegiones: ReturnType<typeof useEditorStore.getState>['audioRegiones'],
  volumenGlobal: number,
  volumenPreview: number,
) {
  // grafo de audio: cada video se enruta por un nodo de ganancia común para
  // poder controlar el volumen general y por franjas con Web Audio
  const audioCtxRef = useRef<AudioContext | null>(null)
  const gananciaRef = useRef<GainNode | null>(null)
  const cableadosRef = useRef<Set<string>>(new Set())
  // un nodo de ganancia por clip, entre su fuente y el nodo maestro. hace falta para las
  // transiciones: durante un cruce el clip que sale se deja corriendo (para que sus
  // fotogramas no se congelen) pero con su ganancia a cero, así no suena a la vez que el
  // que entra. sin esto, con un solo nodo compartido, no se puede callar solo a uno
  const gananciasClipRef = useRef<Map<string, GainNode>>(new Map())
  const audioRef = useRef({ regiones: audioRegiones, general: volumenGlobal, preview: volumenPreview })

  useEffect(() => {
    audioRef.current = { regiones: audioRegiones, general: volumenGlobal, preview: volumenPreview }
  }, [audioRegiones, volumenGlobal, volumenPreview])

  function asegurarGrafo(): GainNode | null {
    if (!audioCtxRef.current) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      const ctx = new Ctor()
      const nodo = ctx.createGain()
      nodo.connect(ctx.destination)
      audioCtxRef.current = ctx
      gananciaRef.current = nodo
    }
    return gananciaRef.current
  }

  function cablearVideo(id: string, v: HTMLVideoElement) {
    const ctx = audioCtxRef.current
    const nodo = gananciaRef.current
    if (!ctx || !nodo || cableadosRef.current.has(id)) return
    try {
      const fuente = ctx.createMediaElementSource(v)
      // fuente -> ganancia propia del clip -> ganancia maestra -> salida. la propia
      // arranca en 1 y solo se baja a cero cuando el clip es el que sale de un cruce
      const propia = ctx.createGain()
      fuente.connect(propia)
      propia.connect(nodo)
      gananciasClipRef.current.set(id, propia)
      cableadosRef.current.add(id)
    } catch {
      // el elemento ya estaba enrutado o el navegador no lo permite
    }
  }

  // mueve una ganancia de clip con una micro-rampa en vez de un salto. un cambio de volumen
  // instantáneo (callar el saliente en un corte, silenciar el compañero de un cruce, o devolverle
  // la voz al activo) corta la onda de golpe y suelta un "pup"/chasquido. la rampa arranca desde el
  // valor actual para ser continua y llega al destino en unos milisegundos, imperceptible al oído
  function rampaGanancia(g: GainNode, destino: number) {
    const ctx = audioCtxRef.current
    if (!ctx) {
      g.gain.value = destino
      return
    }
    try {
      g.gain.cancelScheduledValues(ctx.currentTime)
      g.gain.setValueAtTime(g.gain.value, ctx.currentTime)
      g.gain.setTargetAtTime(destino, ctx.currentTime, 0.004)
    } catch {
      g.gain.value = destino
    }
  }

  // pausa el video de un clip pero antes baja su audio con la micro-rampa; la pausa se difiere un
  // pelo hasta que el sonido ya se apagó, así el corte entre clips no chasquea
  function pausarSuave(id: string, el: HTMLVideoElement) {
    const g = gananciasClipRef.current.get(id)
    if (g) {
      rampaGanancia(g, 0)
      window.setTimeout(() => {
        try {
          if (!el.paused) el.pause()
        } catch {
          // ya estaba pausado
        }
      }, 28)
    } else {
      try {
        el.pause()
      } catch {
        // ya estaba pausado
      }
    }
  }

  useEffect(() => () => void audioCtxRef.current?.close().catch(() => {}), [])
  return { audioCtxRef, gananciasClipRef, audioRef, asegurarGrafo, cablearVideo, rampaGanancia, pausarSuave }
}

export type AudioGraph = ReturnType<typeof useAudioGraph>
