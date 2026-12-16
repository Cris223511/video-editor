// arrastre de medios desde el panel hacia la línea de tiempo. resuelve con la misma lógica que el
// arrastre de un clip si el cursor apunta a una fila existente (se ilumina) o a una separación (se
// enciende la guía de pista nueva), y al soltar crea el elemento donde la señal prometía. está
// aparte porque son cuatro manejadores y dos estados que solo hablan entre sí
import { RefObject, useEffect, useState } from 'react'
import { TIPO_ARRASTRE, tipoClaseArrastre } from '../../MediaLibrary'
import { TIPO_FRANJA } from '../../panels/AudioPanel'
import { nivelBajoCursor, separacionBajoCursor, porDebajoDelUltimo } from '../nivelCursor'
import { resolverDestinoVertical } from '../destinoVertical'
import { useEditorStore } from '../../../../store/useEditorStore'
import { useProjectStore } from '../../../../store/useProjectStore'

interface Opciones {
  filasRef: RefObject<HTMLDivElement | null>
  contenidoRef: RefObject<HTMLDivElement | null>
}

export function useMediaDrop({ filasRef, contenidoRef }: Opciones) {
  const agregarDesdeAsset = useEditorStore((s) => s.agregarDesdeAsset)
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)
  const numPistas = useEditorStore((s) => s.numPistas)
  const insercionPista = useEditorStore((s) => s.insercionPista)
  const setInsercionPista = useEditorStore((s) => s.setInsercionPista)
  const insercionAudio = useEditorStore((s) => s.insercionAudio)
  const setInsercionAudio = useEditorStore((s) => s.setInsercionAudio)
  const setInsercionTexto = useEditorStore((s) => s.setInsercionTexto)
  const medios = useProjectStore((s) => s.medios)

  // nivel resaltado mientras se arrastra un medio desde el panel: se ilumina solo
  // esa fila para señalar dónde caería el video. si el cursor está sobre una
  // separación no hay fila resaltada y en su lugar aparece la guía de pista nueva
  const [pistaResaltada, setPistaResaltada] = useState<number | null>(null)
  // fila de audio resaltada mientras se arrastra un audio desde el panel de medios
  const [audioResaltado, setAudioResaltado] = useState<number | null>(null)

  // el resalte de la fila y la guía de nueva pista solo deben vivir mientras dura
  // un arrastre. si el gesto termina fuera de la línea de tiempo no llega ni el
  // drop ni el dragleave, y el aro azul se quedaba pegado alrededor de la fila como
  // si fuera un borde fijo. escuchando el final del arrastre en la ventana se apaga
  // siempre, acabe donde acabe
  useEffect(() => {
    const limpiar = () => {
      setPistaResaltada(null)
      setAudioResaltado(null)
      const st = useEditorStore.getState()
      if (st.insercionPista !== null) setInsercionPista(null)
      if (st.insercionAudio !== null) setInsercionAudio(null)
      if (st.insercionTexto !== null) setInsercionTexto(null)
      if (st.filaAudioResaltada !== null) st.setFilaAudioResaltada(null)
      if (st.filaTextoResaltada !== null) st.setFilaTextoResaltada(null)
    }
    window.addEventListener('dragend', limpiar)
    window.addEventListener('drop', limpiar)
    return () => {
      window.removeEventListener('dragend', limpiar)
      window.removeEventListener('drop', limpiar)
    }
  }, [setInsercionPista])

  // margen, en píxeles, alrededor de la pila de pistas de video dentro del cual el
  // cursor todavía cuenta como apuntando a una separación de arriba o de abajo. más
  // lejos que eso el cursor está sobre el audio o el texto, y ahí no tiene sentido
  // ofrecer una pista de video nueva ni encender la guía
  const MARGEN_PISTAS = 18

  // apaga cualquier resalte o guía del arrastre de medios, de video y de audio
  function apagarSenales() {
    if (insercionPista !== null) setInsercionPista(null)
    if (pistaResaltada !== null) setPistaResaltada(null)
    if (audioResaltado !== null) setAudioResaltado(null)
    if (insercionAudio !== null) setInsercionAudio(null)
  }

  // mientras se pasea un medio por encima de la línea de tiempo se resuelve, con
  // la misma lógica que el arrastre de un clip, si el cursor apunta a una fila (se
  // ilumina ese nivel) o a una separación (se enciende la guía de pista nueva).
  // así el destino queda claro antes de soltar, en lugar de sombrear toda la zona
  function alArrastrarMedioEncima(e: React.DragEvent) {
    const esFranja = e.dataTransfer.types.includes(TIPO_FRANJA)
    if (!esFranja && !e.dataTransfer.types.includes(TIPO_ARRASTRE)) return
    e.preventDefault()
    // un audio (o una franja de volumen) se sombrea y se inserta sobre el carril de audio, no sobre
    // las pistas de video. la clase viaja en su propio tipo, que sí se puede leer en el dragover
    if (esFranja || e.dataTransfer.types.includes(tipoClaseArrastre('audio'))) {
      if (pistaResaltada !== null) setPistaResaltada(null)
      if (insercionPista !== null) setInsercionPista(null)
      const junta = separacionBajoCursor(e.clientX, e.clientY, 'nivelAudio')
      if (junta !== null || porDebajoDelUltimo(e.clientX, e.clientY, 'nivelAudio')) {
        const ins = junta ?? 0
        if (ins !== insercionAudio) setInsercionAudio(ins)
        if (audioResaltado !== null) setAudioResaltado(null)
      } else {
        const n = nivelBajoCursor(e.clientX, e.clientY, 'nivelAudio')
        if (insercionAudio !== null) setInsercionAudio(null)
        if (n !== null && n !== audioResaltado) setAudioResaltado(n)
        else if (n === null && audioResaltado !== null) setAudioResaltado(null)
      }
      return
    }
    // el resto (video e imagen) van a las pistas de video
    const stack = filasRef.current
    if (!stack) return
    if (audioResaltado !== null) setAudioResaltado(null)
    if (insercionAudio !== null) setInsercionAudio(null)
    // si el cursor se fue lejos de las pistas de video (a la zona de audio o texto),
    // no se enciende ninguna guía ni resalte: la guía de pista nueva solo vive
    // pegada a las pistas de video, no paseando por toda la línea de tiempo
    const rect = stack.getBoundingClientRect()
    if (e.clientY < rect.top - MARGEN_PISTAS || e.clientY > rect.bottom + MARGEN_PISTAS) {
      if (insercionPista !== null) setInsercionPista(null)
      if (pistaResaltada !== null) setPistaResaltada(null)
      return
    }
    const { destino, insercion } = resolverDestinoVertical(stack, e.clientY, numPistas)
    if (insercion !== null) {
      if (insercion !== insercionPista) setInsercionPista(insercion)
      if (pistaResaltada !== null) setPistaResaltada(null)
    } else {
      if (insercionPista !== null) setInsercionPista(null)
      const d = destino ?? 0
      if (pistaResaltada !== d) setPistaResaltada(d)
    }
  }

  // se apaga el resalte solo cuando el cursor abandona de verdad la zona, no al
  // cruzar por encima de un clip o una fila hija (que también disparan dragleave)
  function alSalirMedio(e: React.DragEvent) {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return
    apagarSenales()
  }

  // al soltar el medio aterriza donde la señal prometía: en la fila bajo el cursor
  // o, si se apuntaba a una separación, en una fila o pista nueva abierta ahí mismo
  function alSoltar(e: React.DragEvent) {
    e.preventDefault()
    // una franja de volumen arrastrada desde el panel de audio: nace en el instante donde se soltó,
    // en la fila de audio bajo el cursor o en una nueva si se apuntaba a una separación
    if (e.dataTransfer.types.includes(TIPO_FRANJA)) {
      const zona = contenidoRef.current
      const inicio = zona ? Math.max(0, (e.clientX - zona.getBoundingClientRect().left) / pxPorSegundo) : undefined
      const junta = separacionBajoCursor(e.clientX, e.clientY, 'nivelAudio')
      const debajo = porDebajoDelUltimo(e.clientX, e.clientY, 'nivelAudio')
      apagarSenales()
      const st = useEditorStore.getState()
      if (junta !== null || debajo) {
        const nuevo = st.agregarRegionAudio({ inicio })
        useEditorStore.getState().insertarNivelAudio(junta ?? 0, nuevo)
      } else {
        const n = nivelBajoCursor(e.clientX, e.clientY, 'nivelAudio')
        st.agregarRegionAudio({ inicio, nivel: n ?? 0 })
      }
      return
    }
    const id = e.dataTransfer.getData(TIPO_ARRASTRE)
    const asset = id ? medios.find((m) => m.id === id) : undefined

    // los audios se resuelven contra el carril de audio, igual que en el arrastre
    if (asset?.clase === 'audio') {
      const junta = separacionBajoCursor(e.clientX, e.clientY, 'nivelAudio')
      const debajo = porDebajoDelUltimo(e.clientX, e.clientY, 'nivelAudio')
      apagarSenales()
      if (junta !== null || debajo) agregarDesdeAsset(asset, { insertarAudioEn: junta ?? 0 })
      else {
        const n = nivelBajoCursor(e.clientX, e.clientY, 'nivelAudio')
        agregarDesdeAsset(asset, { audioNivel: n ?? 0 })
      }
      return
    }

    const stack = filasRef.current
    let v = stack
      ? resolverDestinoVertical(stack, e.clientY, numPistas)
      : { destino: 0, insercion: null }
    // soltado lejos de las pistas de video (sobre audio o texto): no se abre una
    // pista nueva, el medio cae en la pista de video más baja
    if (stack) {
      const rect = stack.getBoundingClientRect()
      if (e.clientY < rect.top - MARGEN_PISTAS || e.clientY > rect.bottom + MARGEN_PISTAS) {
        v = { destino: 0, insercion: null }
      }
    }
    apagarSenales()
    if (!asset) return
    if (v.insercion !== null) agregarDesdeAsset(asset, { insertarEn: v.insercion })
    else agregarDesdeAsset(asset, { pista: v.destino ?? 0 })
  }

  return { pistaResaltada, audioResaltado, alArrastrarMedioEncima, alSalirMedio, alSoltar }
}
