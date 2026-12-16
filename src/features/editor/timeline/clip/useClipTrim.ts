// recorte de un clip por sus tiradores laterales, con la variante de alt que cambia la velocidad en
// vez de recortar. está separado del bloque porque es un gesto con su propio imantado, su tope en el
// cabezal y su previsualización del borde, y no tiene nada que ver con el dibujo del clip
import { PointerEvent as ReactPointerEvent } from 'react'
import { Clip } from '../../../../types/timeline'
import { useEditorStore } from '../../../../store/useEditorStore'
import { imantarBorde, UMBRAL_IMAN_PX } from '../../../../lib/timeline/snapping'

interface Opciones {
  clip: Clip
  bloqueada: boolean
  pxPorSegundo: number
  puntos: number[]
  setInteractuando: (v: boolean) => void
  setEstirandoVelocidad: (v: boolean) => void
}

export function useClipTrim({
  clip,
  bloqueada,
  pxPorSegundo,
  puntos,
  setInteractuando,
  setEstirandoVelocidad,
}: Opciones) {
  const seleccionar = useEditorStore((s) => s.seleccionar)
  const setGuiaImantado = useEditorStore((s) => s.setGuiaImantado)
  const setPrevisualizacion = useEditorStore((s) => s.setPrevisualizacion)
  const recortarClip = useEditorStore((s) => s.recortarClip)
  const estirarVelocidad = useEditorStore((s) => s.estirarVelocidad)

  function iniciarRecorte(e: ReactPointerEvent, lado: 'inicio' | 'fin') {
    e.stopPropagation()
    e.preventDefault()
    seleccionar(clip.id)
    if (bloqueada) return
    // se recuerda dónde empezó el ratón y cómo estaba el clip en ese instante.
    // cada movimiento aplica el desplazamiento total (ev.clientX menos el inicio)
    // sobre esa base, en lugar de ir sumando el trocito de cada fotograma. así,
    // si el cursor se pasa del límite y regresa, el clip vuelve a seguirlo sin
    // arrastrar el error que acumulaba el método anterior
    const inicioX = e.clientX
    const base = {
      inicio: clip.inicio,
      duracion: clip.duracion,
      recorteInicio: clip.recorteInicio,
      velocidad: clip.velocidad,
      duracionFuente: clip.duracionFuente,
    }
    const umbral = UMBRAL_IMAN_PX / pxPorSegundo
    // los dos bordes de partida del clip se apartan del imantado: el fijo no
    // debe atraer al que se arrastra, y el móvil no debe pegarse a su origen
    const propios = [base.inicio, base.inicio + base.duracion]
    setInteractuando(true)
    setEstirandoVelocidad(e.altKey)
    // deja en el visor el fotograma del borde que se está arrastrando (con toda su edición), para
    // ver desde dónde se recorta. es el primer fotograma del clip si se arrastra el inicio, o el
    // último si se arrastra el final. se lee el clip ya actualizado del store
    const mostrarBorde = () => {
      const c = useEditorStore.getState().pista.clips.find((x) => x.id === clip.id)
      if (!c) return
      const t = lado === 'inicio' ? c.inicio + 0.0005 : c.inicio + c.duracion - 0.0005
      setPrevisualizacion(Math.max(0, t))
    }
    const mover = (ev: globalThis.PointerEvent) => {
      const delta = (ev.clientX - inicioX) / pxPorSegundo
      // con alt el gesto deja de recortar y pasa a repartir el mismo trozo de
      // video en más o menos tiempo, que es tal cual cambiar la velocidad
      if (ev.altKey) {
        setEstirandoVelocidad(true)
        setGuiaImantado(null)
        estirarVelocidad(clip.id, lado, delta, base)
      } else {
        setEstirandoVelocidad(false)
        // posición actual del borde que se arrastra; si roza un anclaje se pega a
        // él ajustando el desplazamiento, y se pinta la guía en ese instante
        const bordeBruto =
          lado === 'inicio' ? base.inicio + delta : base.inicio + base.duracion + delta
        const enganche = imantarBorde(bordeBruto, puntos, umbral, propios)
        let d = delta
        if (enganche) {
          d =
            lado === 'inicio'
              ? enganche.punto - base.inicio
              : enganche.punto - base.inicio - base.duracion
        }
        // cuando el cabezal cae dentro del clip hace de tope: el borde que se arrastra llega hasta la
        // línea azul y ahí se queda, así no se recorta de más ni el contenido se encoge por debajo
        // del cabezal (que era lo que arrastraba la vista al pasarse)
        const cabezal = useEditorStore.getState().playhead
        const dentro = cabezal > base.inicio + 0.0005 && cabezal < base.inicio + base.duracion - 0.0005
        if (dentro) {
          if (lado === 'inicio') d = Math.min(d, cabezal - base.inicio)
          else d = Math.max(d, cabezal - (base.inicio + base.duracion))
        }
        setGuiaImantado(enganche ? enganche.guia : null)
        recortarClip(clip.id, lado, d, base)
      }
      mostrarBorde()
    }
    const soltar = () => {
      setEstirandoVelocidad(false)
      setGuiaImantado(null)
      setInteractuando(false)
      // se acabó el recorte: el visor vuelve a mostrar lo que hay en el cabezal
      setPrevisualizacion(null)
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  return iniciarRecorte
}
