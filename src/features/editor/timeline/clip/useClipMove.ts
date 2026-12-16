// arrastre de un clip tomándolo por el cuerpo. vive aparte del bloque porque es el gesto más largo
// de toda la línea de tiempo (mover con imantado, duplicar con alt, llevar un conjunto, cambiar de
// nivel o abrir una pista nueva) y mezclarlo con el dibujo del clip hacía el archivo inabarcable.
// el estado que necesita el bloque (el suavizado) se recibe por el setter, tal cual antes
import { PointerEvent as ReactPointerEvent } from 'react'
import { Clip } from '../../../../types/timeline'
import { useEditorStore } from '../../../../store/useEditorStore'
import { resolverDestinoVertical } from '../destinoVertical'
import { imantarMover, UMBRAL_IMAN_PX } from '../../../../lib/timeline/imantar'
import { origenesDe } from '../../../../lib/timeline/bloques'

interface Opciones {
  clip: Clip
  nombre: string
  bloqueada: boolean
  pxPorSegundo: number
  puntos: number[]
  setInteractuando: (v: boolean) => void
}

export function useClipMove({ clip, nombre, bloqueada, pxPorSegundo, puntos, setInteractuando }: Opciones) {
  const alternarBloque = useEditorStore((s) => s.alternarBloque)
  const moverBloquesDesde = useEditorStore((s) => s.moverBloquesDesde)
  const seleccionar = useEditorStore((s) => s.seleccionar)
  const moverClip = useEditorStore((s) => s.moverClip)
  const duplicarClipEn = useEditorStore((s) => s.duplicarClipEn)
  const duplicarClipEnNuevaPista = useEditorStore((s) => s.duplicarClipEnNuevaPista)
  const moverClipAPistaEmpujando = useEditorStore((s) => s.moverClipAPistaEmpujando)
  const setFantasmaDup = useEditorStore((s) => s.setFantasmaDup)
  const moverClipAPista = useEditorStore((s) => s.moverClipAPista)
  const insertarPistaEn = useEditorStore((s) => s.insertarPistaEn)
  const insertarPistasGrupo = useEditorStore((s) => s.insertarPistasGrupo)
  const setInsercionPista = useEditorStore((s) => s.setInsercionPista)
  const setGuiaImantado = useEditorStore((s) => s.setGuiaImantado)
  const finGesto = useEditorStore((s) => s.finGesto)

  function iniciarMover(e: ReactPointerEvent) {
    // solo el botón izquierdo arrastra. el derecho abre el menú, y si de paso
    // arrancaba un gesto de movimiento el bloque se iba con el cursor
    if (e.button !== 0) return
    e.stopPropagation()
    // este gesto nace en el cuerpo del clip; los tiradores de borde tienen su
    // propio manejador con stopPropagation, así que alt aquí nunca es el de la
    // velocidad. con alt pulsado se crea una copia y es ella la que sigue al
    // cursor, dejando el original quieto en su sitio
    // shift suma o quita el clip del conjunto marcado y ahí acaba el gesto: sirve
    // para ir juntando bloques y luego borrarlos o moverlos todos de una vez
    if (e.shiftKey) {
      alternarBloque(clip.id)
      return
    }
    const st = useEditorStore.getState()
    // grupos fijos: al presionar un miembro se marca TODO el grupo, para arrastrarlo junto con un
    // solo gesto sin tener que reseleccionar. si no está en un grupo, vale la selección múltiple normal
    const grupoFijo = st.grupoDe(clip.id)
    if (grupoFijo && !grupoFijo.miembros.every((m) => st.bloquesSeleccionados.includes(m))) {
      st.marcarBloques(grupoFijo.miembros)
    }
    const bsel = grupoFijo ? grupoFijo.miembros : st.bloquesSeleccionados
    // si el clip forma parte de un conjunto de varios, el arrastre los lleva a todos
    const enGrupo = bsel.includes(clip.id) && bsel.length > 1
    const grupo = enGrupo ? [...bsel] : []
    // posiciones ORIGINALES de cada bloque del conjunto al empezar el gesto: el arrastre las usa
    // para colocar cada uno en origen + desplazamiento, sin acumular fotograma a fotograma
    const origenesGrupo = origenesDe(st, grupo)
    // el arrastre vertical de un grupo (abrir una franja de pistas nuevas para él) solo tiene sentido
    // si TODO el grupo vive en el carril de video: clips o figuras e imágenes. si mezcla audio o texto,
    // el conjunto se mueve solo en horizontal, como hasta ahora
    const idsVideo = new Set([
      ...st.pista.clips.map((c) => c.id),
      ...st.capas.filter((c) => c.tipo === 'figura' || c.tipo === 'imagen').map((c) => c.id),
    ])
    const grupoSoloVideo = enGrupo && grupo.every((id) => idsVideo.has(id))
    // arrastrando un conjunto: se avisa para que TODOS los bloques del grupo apaguen su suavizado
    // de posición y sigan al cursor a la par (se apaga al soltar)
    if (enGrupo) st.setArrastreBloques(true)
    // con alt la copia ya no nace al pulsar sino al empezar a mover. así un alt y
    // clic seco, sin arrastrar, sirve para sumar el clip al conjunto sin duplicar nada
    const conAlt = e.altKey && !bloqueada
    let idGesto = clip.id
    let movido = false
    // arrastrando un conjunto no se reduce la selección a este clip: seleccionar lo
    // desmarcaría (limpia el grupo). fuera de un grupo, el clic sí selecciona este clip
    if (!conAlt && !enGrupo) seleccionar(clip.id)
    // en un nivel bloqueado el gesto termina en la selección: no se mueve nada
    if (bloqueada) return
    setInteractuando(true)
    const startX = e.clientX
    const startY = e.clientY
    // cuánto hay que subir o bajar el cursor para que el gesto se tome como vertical
    // (cambiar de nivel o abrir uno nuevo). por debajo de esto el arrastre es solo
    // horizontal y no se toca la pista ni sale la guía de nivel, que era lo que
    // aparecía sin querer al mover un clip a los lados
    const UMBRAL_VERT = 14
    const inicioOriginal = clip.inicio
    const umbral = UMBRAL_IMAN_PX / pxPorSegundo
    // bordes de partida del propio clip: se excluyen del imantado para que no se
    // enganche a sí mismo ni pinte una guía sobre su sitio actual
    const propios = [inicioOriginal, inicioOriginal + clip.duracion]

    // contenedor real de los niveles de video en el dom. sus filas, medidas en
    // vivo, dicen dónde está cada pista y dónde caen las separaciones entre ellas.
    // trabajar con la geometría real evita descuadres cuando cambian los altos
    const stack = (e.currentTarget as HTMLElement).closest('[data-tracks]') as HTMLElement | null

    // qué nivel manda ahora mismo el arrastre y qué separación (si alguna) se
    // está señalando. se guardan aparte para no repetir llamadas idénticas al
    // store en cada fotograma del movimiento
    let pistaActual = clip.pista
    let insercionActual: number | null = null
    // nivel sobre el que está el cursor y al que el clip todavía no pudo mudarse porque no cabe
    // sin tocar a otros. al soltar, se muda empujando hacia la derecha a los que estorban
    let destinoPendiente: number | null = null

    // el criterio de a qué nivel o separación apunta el gesto vive en un ayudante
    // compartido: el mismo que usa el arrastre de un medio desde el panel, para
    // que soltar un clip o traer un video se comporten igual. sin filas medibles
    // (por ejemplo si aún no montó el dom) no hay destino que decidir
    const decidirVertical = (clientY: number) => {
      if (!stack) return
      return resolverDestinoVertical(stack, clientY, useEditorStore.getState().numPistas)
    }

    let ultimoX = e.clientX
    const mover = (ev: globalThis.PointerEvent) => {
      ultimoX = ev.clientX
      // la etiqueta que sigue al cursor solo aparece cuando el gesto es vertical (se
      // está cambiando de nivel o abriendo uno nuevo). moviendo el bloque a los lados
      // no viene a cuento y estorbaba
      if (Math.abs(ev.clientY - startY) > UMBRAL_VERT) {
        useEditorStore.getState().setArrastreVivo({ etiqueta: nombre, x: ev.clientX, y: ev.clientY })
      } else {
        useEditorStore.getState().setArrastreVivo(null)
      }

      // el primer desplazamiento de verdad es el que decide si el gesto era un arrastre o un simple
      // clic con alt. cuenta el movimiento en CUALQUIER eje: un arrastre recto hacia arriba (subir un
      // grupo a una pista nueva, por ejemplo) no lleva movimiento horizontal y antes no arrancaba
      if (!movido) {
        if (Math.abs(ev.clientX - startX) < 3 && Math.abs(ev.clientY - startY) < 3) return
        movido = true
      }
      // con Alt el original no se toca: se rastrea dónde caería una copia y se pinta su
      // silueta fantasma siguiendo al cursor. la copia no nace hasta soltar, y solo si
      // el sitio está libre; si se suelta sobre otro clip o fuera de las pistas, no pasa
      // nada. así el clip duplicado sigue el cursor y hay que sacarlo del original para
      // colocarlo, en vez de plantarse de golpe a la derecha
      if (conAlt) {
        const dx = (ev.clientX - startX) / pxPorSegundo
        const bruto = Math.max(0, inicioOriginal + dx)
        // se imanta contra todos los clips, incluido el propio original, porque la copia
        // tampoco puede pisarlo
        const { inicio, guia } = imantarMover(bruto, clip.duracion, puntos, umbral, [])
        setGuiaImantado(guia)
        let pistaDest = clip.pista
        const v = Math.abs(ev.clientY - startY) > UMBRAL_VERT ? decidirVertical(ev.clientY) : undefined
        if (v && v.destino !== null) pistaDest = v.destino
        // apuntando a una separación entre niveles, la copia abrirá uno nuevo ahí: se enciende la
        // misma guía celeste que con un arrastre normal y el fantasma se oculta
        const nuevaDestino = v && v.insercion !== null ? v.insercion : null
        if (nuevaDestino !== insercionActual) {
          insercionActual = nuevaDestino
          setInsercionPista(nuevaDestino)
        }
        if (nuevaDestino !== null) {
          setFantasmaDup(null)
          useEditorStore.getState().setArrastreVivo({ etiqueta: nombre, x: ev.clientX, y: ev.clientY })
          return
        }
        const st2 = useEditorStore.getState()
        const enPista = st2.pista.clips.filter((c) => c.pista === pistaDest)
        const choca = enPista.some(
          (c) => c.inicio < inicio + clip.duracion - 0.001 && c.inicio + c.duracion > inicio + 0.001,
        )
        const valido = !choca && pistaDest >= 0 && pistaDest < st2.numPistas
        setFantasmaDup({ inicio, pista: pistaDest, duracion: clip.duracion, valido })
        useEditorStore.getState().setArrastreVivo({ etiqueta: nombre, x: ev.clientX, y: ev.clientY })
        return
      }
      // con varios bloques marcados el arrastre los lleva a todos a la vez en horizontal. si además el
      // conjunto es de video y el cursor sube o baja de verdad, se ofrece abrir una franja de pistas
      // nuevas para él (la guía de "nueva pista aquí"); mover el grupo a filas existentes se deja aparte
      if (grupo.length) {
        const dxg = (ev.clientX - startX) / pxPorSegundo
        moverBloquesDesde(grupo, dxg, origenesGrupo)
        if (grupoSoloVideo && Math.abs(ev.clientY - startY) > UMBRAL_VERT) {
          const v = decidirVertical(ev.clientY)
          if (v && v.insercion !== null) {
            if (v.insercion !== insercionActual) {
              insercionActual = v.insercion
              setInsercionPista(v.insercion)
            }
          } else if (insercionActual !== null) {
            insercionActual = null
            setInsercionPista(null)
          }
        } else if (insercionActual !== null) {
          insercionActual = null
          setInsercionPista(null)
        }
        return
      }
      // primero se mueve en el tiempo (horizontal) y luego se resuelve el nivel. así
      // la comprobación de si la pista destino está libre mira el instante NUEVO del
      // clip, no el viejo: arrastrar un clip en diagonal hasta un hueco de otra pista
      // funciona al momento aunque su posición de partida solapara al de arriba
      const dx = (ev.clientX - startX) / pxPorSegundo
      const bruto = Math.max(0, inicioOriginal + dx)
      // imantado: si el inicio o el fin del clip caen cerca de un anclaje, se
      // pegan a él para que sea fácil unir clips sin huecos ni solapes. cuando
      // engancha, se enciende la línea guía en ese instante
      const { inicio, guia } = imantarMover(bruto, clip.duracion, puntos, umbral, propios)
      setGuiaImantado(guia)
      moverClip(idGesto, inicio)

      // solo se resuelve el destino vertical si el cursor subió o bajó de verdad. en
      // un arrastre horizontal el clip se queda en su nivel y no asoma la guía de
      // pista, aunque el cursor roce la separación entre filas
      const v = Math.abs(ev.clientY - startY) > UMBRAL_VERT ? decidirVertical(ev.clientY) : undefined
      if (v) {
        if (v.insercion !== null) {
          // apuntando a una separación: se pinta la guía y el clip se queda donde
          // esté hasta que se suelte
          if (v.insercion !== insercionActual) {
            insercionActual = v.insercion
            setInsercionPista(v.insercion)
          }
        } else {
          if (insercionActual !== null) {
            insercionActual = null
            setInsercionPista(null)
          }
          if (v.destino !== null && v.destino !== pistaActual) {
            // si el clip cabe tal cual en el nivel de destino se muda al instante. si no cabe, se
            // anota como destino pendiente y al soltar se muda empujando a los que estorban
            const st3 = useEditorStore.getState()
            const actual = st3.pista.clips.find((c) => c.id === idGesto)
            const ini = actual ? actual.inicio : inicio
            const durC = actual ? actual.duracion : clip.duracion
            const destinoV = v.destino
            const cabe = !st3.pista.clips.some(
              (c) => c.id !== idGesto && c.pista === destinoV && c.inicio < ini + durC - 0.001 && c.inicio + c.duracion > ini + 0.001,
            )
            if (cabe) {
              destinoPendiente = null
              moverClipAPista(idGesto, destinoV)
              const real = useEditorStore.getState().pista.clips.find((c) => c.id === idGesto)
              if (real) pistaActual = real.pista
            } else {
              destinoPendiente = destinoV
            }
          } else if (v.destino !== null && v.destino === pistaActual) {
            destinoPendiente = null
          }
        }
      } else if (insercionActual !== null) {
        // el gesto volvió a ser horizontal: se apaga la guía de pista
        insercionActual = null
        setInsercionPista(null)
      }
    }
    const soltar = () => {
      useEditorStore.getState().setArrastreVivo(null)
      // se acabó el gesto del conjunto: los bloques vuelven a su suavizado normal
      if (enGrupo) useEditorStore.getState().setArrastreBloques(false)
      // alt y clic seco, sin llegar a arrastrar: el clip entra o sale del conjunto
      if (!movido && conAlt) alternarBloque(clip.id)
      // alt con arrastre: la copia recién nace ahora, en el sitio del fantasma, y solo
      // si ese hueco estaba libre. si no, el gesto se cancela y no se crea nada
      if (conAlt && movido) {
        const f = useEditorStore.getState().fantasmaDup
        if (insercionActual !== null) {
          // soltado sobre una separación: la copia nace en una pista nueva, en el instante donde
          // estaba el original más el recorrido horizontal del gesto
          const dxFinal = (ultimoX - startX) / pxPorSegundo
          const { inicio: iniCopia } = imantarMover(
            Math.max(0, inicioOriginal + dxFinal), clip.duracion, puntos, umbral, [],
          )
          duplicarClipEnNuevaPista(clip.id, iniCopia, insercionActual)
        } else if (f && f.valido) {
          duplicarClipEn(clip.id, f.inicio, f.pista)
        }
        setInsercionPista(null)
        setFantasmaDup(null)
        setGuiaImantado(null)
        setInteractuando(false)
        finGesto()
        window.removeEventListener('pointermove', mover)
        window.removeEventListener('pointerup', soltar)
        return
      }
      // si el gesto acabó sobre una separación, se abre allí el nivel nuevo. con un grupo se crea una
      // franja entera (tantas pistas como filas ocupa) y el conjunto aterriza dentro conservando su
      // forma; con un clip suelto, un solo nivel. comparte el mismo paso de historial que el arrastre
      if (insercionActual !== null) {
        if (grupo.length && grupoSoloVideo) insertarPistasGrupo(insercionActual, grupo)
        else insertarPistaEn(insercionActual, idGesto)
      } else if (destinoPendiente !== null && !grupo.length) {
        // el clip no cabía en el nivel señalado: se muda empujando hacia la derecha lo que estorba
        moverClipAPistaEmpujando(idGesto, destinoPendiente)
      }
      setInsercionPista(null)
      // al soltar, la guía desaparece: el clip ya quedó encajado en su sitio
      setGuiaImantado(null)
      setInteractuando(false)
      // si mover el clip dejó su antigua pista sin nada, esa fila se poda sola
      // (salvo que el gesto haya abierto una pista nueva: entonces se deja para que se vea)
      if (movido && insercionActual === null) useEditorStore.getState().podarPistasVacias()
      finGesto()
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  return iniciarMover
}
