// lo que pasa cuando se arrastra algo de las galerías por encima de un clip y se suelta ahí
// (transiciones, efectos y bolitas de impacto). junta los avisos visuales y las reglas de dónde cae
// cada cosa, para que el bloque solo tenga que pintar las señales que este hook le entrega
import { useState } from 'react'
import { Clip } from '../../../../types/timeline'
import { useEditorStore } from '../../../../store/useEditorStore'
import { TIPO_TRANSICION } from '../../GaleriaTransiciones'
import { anterior, posterior } from '../../../../lib/transiciones/pintar'
import { TIPO_EFECTO, crearEfecto } from '../../../../lib/efectos/catalogo'
import { TIPO_IMPACTO } from '../../../../lib/impactos/catalogo'
import { TipoImpacto } from '../../../../types/impacto'

interface Opciones {
  clip: Clip
  pxPorSegundo: number
  // avisa al carril de que se está arrastrando una transición sobre una junta con un clip
  // pegado, con el instante del corte. null cuando el arrastre ya no cae en una junta
  onResaltarJunta?: (corte: number | null) => void
}

export function useClipDrop({ clip, pxPorSegundo, onResaltarJunta }: Opciones) {
  const seleccionar = useEditorStore((s) => s.seleccionar)
  const setTransicion = useEditorStore((s) => s.setTransicion)
  const setTransicionSalida = useEditorStore((s) => s.setTransicionSalida)
  const ponerEfectoEncima = useEditorStore((s) => s.ponerEfectoEncima)
  const agregarImpacto = useEditorStore((s) => s.agregarImpacto)

  // lado del clip donde caería la transición que se arrastra desde la galería, según
  // la mitad del clip sobre la que está el cursor: la izquierda es la entrada y la
  // derecha la salida. null cuando no hay ninguna transición encima. así se puede poner
  // una transición al principio o al final del plano, no solo al principio
  const [ladoTrans, setLadoTrans] = useState<'entrada' | 'salida' | null>(null)
  // se enciende al arrastrar una muestra de efecto sobre el clip, para avisar de que
  // al soltar ese efecto queda en nivel 1, por encima de los demás
  const [efectoEncima, setEfectoEncima] = useState(false)
  // se enciende al arrastrar una bolita de impacto sobre el clip, para avisar de
  // que al soltar quedará puesta ahí
  const [impactoEncima, setImpactoEncima] = useState(false)

  // qué mitad del clip apunta el cursor: la izquierda es la entrada y la derecha la
  // salida. sirve para decidir dónde cae la transición y qué borde se resalta
  function ladoDe(e: React.DragEvent): 'entrada' | 'salida' {
    const rect = e.currentTarget.getBoundingClientRect()
    return e.clientX - rect.left < rect.width / 2 ? 'entrada' : 'salida'
  }

  // el clip que va justo pegado después de este (su inicio coincide con el fin de este,
  // sin hueco). solo entonces el borde derecho es una junta con cruce; si hay un hueco, el
  // borde es la salida de este clip contra el fondo
  function siguientePegado(): Clip | null {
    const sig = posterior(clip, useEditorStore.getState().pista.clips)
    if (sig && Math.abs(sig.inicio - (clip.inicio + clip.duracion)) < 0.05) return sig
    return null
  }

  // el clip que va justo pegado antes de este (su fin coincide con el inicio de este)
  function anteriorPegado(): Clip | null {
    const ant = anterior(clip, useEditorStore.getState().pista.clips)
    if (ant && Math.abs(clip.inicio - (ant.inicio + ant.duracion)) < 0.05) return ant
    return null
  }

  // instante del corte de la junta bajo el cursor durante un arrastre de transición, o
  // null si el borde no cae en una junta (es una salida o entrada contra el fondo). la
  // mitad izquierda mira la junta con el anterior; la derecha, con el siguiente
  function juntaBajoCursor(e: React.DragEvent): number | null {
    if (ladoDe(e) === 'entrada') return anteriorPegado() ? clip.inicio : null
    return siguientePegado() ? clip.inicio + clip.duracion : null
  }

  // al soltar una transición arrastrada desde la galería se aplica sobre el corte más
  // cercano al cursor. la idea es que una transición entre dos clips sea SIEMPRE una sola,
  // guardada como la entrada del que releva (el corte vive en su inicio), sin importar por
  // qué mitad se soltó:
  // - mitad izquierda: el cruce con el clip anterior, o si es el primero, su apertura contra
  //   el fondo. ambos son la entrada de ESTE clip
  // - mitad derecha con un clip pegado después: el cruce con él, que se guarda como la
  //   entrada de ese siguiente (una sola transición en la junta, no la salida de este)
  // - mitad derecha sin nada después: la salida de este clip, que cierra contra el fondo
  function alSoltarTransicion(e: React.DragEvent) {
    const tipo = e.dataTransfer.getData(TIPO_TRANSICION)
    if (!tipo) return
    e.preventDefault()
    e.stopPropagation()
    const lado = ladoDe(e)
    setLadoTrans(null)
    onResaltarJunta?.(null)
    if (lado === 'entrada') {
      setTransicion(clip.id, { tipo })
      seleccionar(clip.id)
      return
    }
    // mitad derecha: si hay un clip PEGADO justo después, la junta entre los dos es un solo
    // cruce, guardado como la entrada de ese siguiente. si el de después está separado (o no
    // hay ninguno), el borde derecho es la salida de este clip contra el fondo
    const sig = siguientePegado()
    if (sig) {
      setTransicion(sig.id, { tipo })
      seleccionar(sig.id)
    } else {
      setTransicionSalida(clip.id, { tipo })
      seleccionar(clip.id)
    }
  }

  // se sueltan dos cosas distintas sobre el clip: una transición de la galería o una
  // muestra de efecto. según el tipo de dato que traiga el arrastre se aplica una u
  // otra. el efecto entra en nivel 1, encima de todos
  function alSoltar(e: React.DragEvent) {
    if (e.dataTransfer.types.includes(TIPO_TRANSICION)) {
      alSoltarTransicion(e)
      return
    }
    // una bolita de impacto soltada sobre el clip: nace en el segundo donde cayó
    // el cursor. se acota al tramo del clip para que no quede fuera de él
    const tipoImpacto = e.dataTransfer.getData(TIPO_IMPACTO)
    if (tipoImpacto) {
      e.preventDefault()
      e.stopPropagation()
      setImpactoEncima(false)
      const rect = e.currentTarget.getBoundingClientRect()
      const dentro = (e.clientX - rect.left) / pxPorSegundo
      const t = Math.min(clip.inicio + clip.duracion - 0.01, Math.max(clip.inicio, clip.inicio + dentro))
      agregarImpacto(t, tipoImpacto as TipoImpacto)
      return
    }
    const idEfecto = e.dataTransfer.getData(TIPO_EFECTO)
    if (idEfecto) {
      e.preventDefault()
      e.stopPropagation()
      setEfectoEncima(false)
      ponerEfectoEncima(clip.id, crearEfecto(idEfecto))
      seleccionar(clip.id)
    }
  }

  // mientras algo de las galerías pasa por encima se decide qué aviso encender según lo que traiga
  // el arrastre, y se acepta el soltado solo para los tipos que este clip sabe recibir
  function alArrastrarEncima(e: React.DragEvent) {
    if (e.dataTransfer.types.includes(TIPO_TRANSICION)) {
      e.preventDefault()
      // si el borde bajo el cursor es una junta con un clip pegado, la sombra la pinta
      // el carril centrada sobre el corte (abarca los dos clips) y aquí no se muestra la
      // banda del borde; si no es junta, va la banda de entrada o salida como siempre
      const junta = juntaBajoCursor(e)
      if (junta !== null) {
        if (ladoTrans) setLadoTrans(null)
        onResaltarJunta?.(junta)
      } else {
        onResaltarJunta?.(null)
        const lado = ladoDe(e)
        if (lado !== ladoTrans) setLadoTrans(lado)
      }
    } else if (e.dataTransfer.types.includes(TIPO_EFECTO)) {
      e.preventDefault()
      if (!efectoEncima) setEfectoEncima(true)
    } else if (e.dataTransfer.types.includes(TIPO_IMPACTO)) {
      e.preventDefault()
      if (!impactoEncima) setImpactoEncima(true)
    }
  }

  // los avisos se apagan solo cuando el cursor se va de verdad del clip, no al cruzar por sus hijos
  function alSalir(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setLadoTrans(null)
      onResaltarJunta?.(null)
      setEfectoEncima(false)
      setImpactoEncima(false)
    }
  }

  return { ladoTrans, efectoEncima, impactoEncima, alArrastrarEncima, alSalir, alSoltar }
}
