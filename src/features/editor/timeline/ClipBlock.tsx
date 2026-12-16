import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Clip } from '../../../types/timeline'
import { useEditorStore } from '../../../store/useEditorStore'
import { useTira } from './useTira'
import FrameStrip from './FrameStrip'
import MedioNoDisponible from '../../../components/ui/MedioNoDisponible'
import PropiedadesClip from './PropiedadesClip'
import TransicionBlock from './TransicionBlock'
import ImpactoDot from './ImpactoDot'
import { useClipMove } from './clip/useClipMove'
import { useClipTrim } from './clip/useClipTrim'
import { useClipDrop } from './clip/useClipDrop'
import ClipAudioFades from './clip/ClipAudioFades'
import ClipDropSignals from './clip/ClipDropSignals'
import ClipActionButtons from './clip/ClipActionButtons'
import ClipTrimHandles from './clip/ClipTrimHandles'


interface Props {
  clip: Clip
  nombre: string
  url?: string
  altoPista?: number
  pxPorSegundo: number
  // cuánto correr el bloque a la IZQUIERDA respecto a su inicio guardado, en segundos. es el
  // solape acumulado de las transiciones anteriores: solo cambia dónde se PINTA, no los datos del
  // clip (la edición sigue trabajando sobre su inicio guardado). así el bloque cae en su sitio real
  // (los cruces se ven solapados y la línea acortada) sin tocar el arrastre ni el recorte
  desfase?: number
  puntos: number[] // instantes a los que imantar el clip al moverlo
  // cuando la transición de entrada es una disolución con el clip anterior, la dibuja el
  // bloque de cruce del carril (que monta sobre los dos), así que aquí se omite su cuña
  sinCuñaEntrada?: boolean
  // avisa al carril de que se está arrastrando una transición sobre una junta con un clip
  // pegado, con el instante del corte, para pintar la sombra centrada que monta sobre los
  // dos. null cuando el arrastre ya no cae en una junta
  onResaltarJunta?: (corte: number | null) => void
}

// separación vertical entre niveles; debe coincidir con la que usa la línea de
// tiempo al apilar las filas, o el clip caería en la pista equivocada al soltarlo
export const HUECO_PISTA = 10

// bloque de un clip en la pista. se puede seleccionar, mover con imantado y
// recortar por sus bordes con los tiradores laterales
export default function ClipBlock({
  clip,
  nombre,
  url,
  altoPista = 64,
  pxPorSegundo,
  desfase = 0,
  puntos,
  sinCuñaEntrada = false,
  onResaltarJunta,
}: Props) {
  const seleccionado = useEditorStore((s) => s.clipSeleccionado === clip.id)
  const congelarLayout = useEditorStore((s) => s.congelarLayout)
  const reproduciendo = useEditorStore((s) => s.reproduciendo)
  const arrastreBloques = useEditorStore((s) => s.arrastreBloques)
  const abrirMenuContextual = useEditorStore((s) => s.abrirMenuContextual)
  const enConjunto = useEditorStore((s) => s.bloquesSeleccionados.includes(clip.id))
  const colorGrupo = useEditorStore((s) => s.grupos.find((g) => g.miembros.includes(clip.id))?.color)
  // los impactos que caen dentro del tramo de este clip: se dibujan encima como
  // bolitas. se filtran por su segundo, que es lo que decide sobre qué clip van
  const impactosDelClip = useEditorStore((s) =>
    s.impactos.filter((im) => im.t >= clip.inicio && im.t < clip.inicio + clip.duracion),
  )
  // un clip de un nivel bloqueado no se puede arrastrar ni recortar; solo
  // seleccionar. la comprobación se hace por su pista
  const bloqueada = useEditorStore((s) => s.pistasMeta[clip.pista]?.bloqueada ?? false)
  const tira = useTira(clip.assetId, url, clip.duracionFuente)

  // mientras se arrastra un borde con alt no se recorta, se cambia la velocidad;
  // este estado enciende la pista visual con el valor resultante en vivo
  const [estirandoVelocidad, setEstirandoVelocidad] = useState(false)
  // mientras dura un gesto propio (mover o recortar) el bloque debe seguir al
  // cursor sin retraso, así que se apaga el suavizado de su posición. en reposo
  // se vuelve a encender para que, al cerrar un hueco, el clip se deslice hasta
  // su nuevo sitio en vez de saltar de golpe
  const [interactuando, setInteractuando] = useState(false)

  // controla la ventana de propiedades del clip, que enseña un resumen de solo
  // lectura de todo lo que se le aplicó (velocidad, color, efectos, transición)
  const [verPropiedades, setVerPropiedades] = useState(false)
  // enciende el fundido de la tira de fotogramas. la extracción tarda unos
  // segundos y antes se veía la miniatura estirada y borrosa como relleno; ahora
  // el clip espera con un fondo sólido tenue y, cuando la tira llega, se pasa a
  // opacidad plena en un solo cuadro de retraso para que el fundido arranque
  // desde cero en vez de aparecer de golpe con el estado roto intermedio
  const [tiraLista, setTiraLista] = useState(false)
  useEffect(() => {
    if (!tira) {
      setTiraLista(false)
      return
    }
    const id = requestAnimationFrame(() => setTiraLista(true))
    return () => cancelAnimationFrame(id)
  }, [tira])

  const ancho = Math.max(clip.duracion * pxPorSegundo, 8)

  // se apaga el suavizado de posición cuando este bloque está en un gesto propio (mover o
  // recortar) O cuando forma parte de un conjunto que se está arrastrando. sin lo segundo, solo el
  // clip que iniciaba el arrastre seguía al cursor al instante y los demás del grupo iban por
  // detrás con la animación, dando la sensación de que se separaban y se volvían a juntar
  const sinSuavizado = interactuando || (arrastreBloques && enConjunto)

  // el gesto de mover el cuerpo del clip, el de recortar por los tiradores y lo que se suelta encima
  // viven en sus propios hooks. aquí solo se enchufan con el estado que comparte el bloque
  const iniciarMover = useClipMove({ clip, nombre, bloqueada, pxPorSegundo, puntos, setInteractuando })
  const iniciarRecorte = useClipTrim({
    clip,
    bloqueada,
    pxPorSegundo,
    puntos,
    setInteractuando,
    setEstirandoVelocidad,
  })
  const { ladoTrans, efectoEncima, impactoEncima, alArrastrarEncima, alSalir, alSoltar } = useClipDrop({
    clip,
    pxPorSegundo,
    onResaltarJunta,
  })

  return (
    <motion.div
      layout={sinSuavizado || congelarLayout || reproduciendo ? false : 'position'}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      layoutDependency={clip.pista}
      data-bloque-id={clip.id}
      onPointerDown={iniciarMover}
      // el botón derecho abre el menú de este bloque en el punto donde se pulsó
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        abrirMenuContextual({ x: e.clientX, y: e.clientY, tipo: 'clip', id: clip.id })
      }}
      onDragOver={alArrastrarEncima}
      onDragLeave={alSalir}
      onDrop={alSoltar}
      className={[
        'group/bloque absolute top-0 flex h-full touch-none items-end overflow-hidden rounded-lg border transition-[border-color]',
        bloqueada ? 'cursor-default' : 'cursor-grab',
        // seleccionado suelto: solo el borde sólido de color, del MISMO grosor que el resto de
        // elementos de la línea de tiempo (capas, audios, franjas), sin el aro tenue de antes que lo
        // hacía verse distinto. en un conjunto sí lleva el aro interior bien visible, para notar de
        // un vistazo qué bloques están marcados al seleccionar varios
        seleccionado
          ? 'border-brand ring-2 ring-inset ring-brand/80'
          : enConjunto
            ? 'border-brand ring-2 ring-inset ring-brand/80'
            : 'border-transparent hover:border-white/30',
      ].join(' ')}
      style={{
        // se pinta corrido a la izquierda por el solape acumulado (desfase); los datos del clip no
        // cambian, solo su posición en pantalla, para que los cruces se vean solapados
        left: (clip.inicio - desfase) * pxPorSegundo,
        width: ancho,
        // en reposo la posición se anima con una curva suave, de modo que al
        // cerrar un hueco los clips se deslizan hasta su nuevo sitio; durante un
        // arrastre propio o de todo el conjunto el suavizado se apaga para no ir por detrás del cursor.
        // en un zoom (congelarLayout) también se apaga: si no, el left animado y el ancho que cambia
        // de golpe hacían que clips pegados se separaran un instante y se volvieran a juntar
        transition: sinSuavizado || congelarLayout ? 'none' : 'left 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        // mientras la tira se extrae, el clip descansa sobre un azul sólido tenue,
        // sin la miniatura estirada que antes se veía borrosa y rota hasta que
        // llegaban los fotogramas de verdad
        backgroundColor: 'rgb(24 97 255 / 0.22)',
        // borde del color de su grupo, para reconocer de un vistazo qué bloques se mueven juntos
        outline: colorGrupo ? `2px solid ${colorGrupo}` : undefined,
        outlineOffset: '-2px',
      }}
    >
      {/* sin dirección de medio, el archivo se perdió: se avisa en el propio
          clip en lugar de dejar un bloque vacío que no explica nada */}
      {!url && (
        <div className="absolute inset-0 z-10 p-1">
          <MedioNoDisponible nombre={nombre} compacto />
        </div>
      )}

      {tira && (
        <div
          className="absolute inset-0 transition-opacity duration-500 ease-out"
          style={{ opacity: tiraLista ? 1 : 0 }}
        >
          <FrameStrip
            tira={tira}
            ancho={ancho}
            alto={altoPista}
            recorteInicio={clip.recorteInicio}
            velocidad={clip.velocidad}
            pxPorSegundo={pxPorSegundo}
          />
        </div>
      )}

      {!sinCuñaEntrada && <TransicionBlock clip={clip} pxPorSegundo={pxPorSegundo} />}
      <TransicionBlock clip={clip} pxPorSegundo={pxPorSegundo} lado="salida" />

      {/* fundidos del SONIDO del clip, como cuñas verdes en la franja de abajo */}
      <ClipAudioFades clip={clip} pxPorSegundo={pxPorSegundo} />

      {/* las bolitas de impacto que caen sobre este clip, encima de todo */}
      {impactosDelClip.map((im) => (
        <ImpactoDot key={im.id} impacto={im} clip={clip} pxPorSegundo={pxPorSegundo} />
      ))}

      {/* avisos de lo que se está soltando encima del clip (impacto, transición o efecto) */}
      <ClipDropSignals impactoEncima={impactoEncima} ladoTrans={ladoTrans} efectoEncima={efectoEncima} />

      <span className="pointer-events-none relative w-full truncate bg-linear-to-t from-black/85 to-transparent px-2 pb-0.5 pt-2 text-[10px] font-medium text-white">
        {nombre}
      </span>

      {clip.velocidad !== 1 && (
        <span className="pointer-events-none absolute right-1 top-1 rounded bg-black/70 px-1 text-[9px] font-medium text-white">
          {Number(clip.velocidad.toFixed(2))}x
        </span>
      )}

      {/* señal clara de que el arrastre con alt no recorta: se ve la velocidad
          resultante en grande y centrada mientras dura el gesto */}
      {estirandoVelocidad && (
        <span className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <span className="rounded-md bg-brand/90 px-2 py-0.5 text-xs font-semibold text-white shadow">
            {Number(clip.velocidad.toFixed(2))}x
          </span>
        </span>
      )}

      {/* botones discretos de propiedades y silencio, que asoman al pasar el cursor */}
      <ClipActionButtons
        clip={clip}
        seleccionado={seleccionado}
        verPropiedades={verPropiedades}
        onVerPropiedades={() => setVerPropiedades(true)}
      />

      {/* se mantiene montado para que la animación de salida se vea; antes se
          quitaba del árbol al cerrar y el modal desaparecía de golpe */}
      <PropiedadesClip
        clip={clip}
        abierto={verPropiedades}
        onCerrar={() => setVerPropiedades(false)}
      />

      {/* los tiradores de recorte solo tienen sentido si la pista deja tocar el
          clip; en un nivel bloqueado desaparecen para no invitar a arrastrar */}
      {!bloqueada && <ClipTrimHandles seleccionado={seleccionado} iniciarRecorte={iniciarRecorte} />}
    </motion.div>
  )
}
