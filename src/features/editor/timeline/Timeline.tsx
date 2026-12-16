import { useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useEditorStore } from '../../../store/useEditorStore'
import { duracionProyecto, resolverSolapes } from '../../../lib/timeline/clips'
import TimeRuler from './TimeRuler'
import FantasmaArrastre from './FantasmaArrastre'
import { DESLIZA, SEP_SECCION, ALTO_REGLA, MIN, calcularHuecos } from './board/constants'
import { useJuntaResalte } from './board/useJuntaResalte'
import { useFollowPlayhead } from './board/useFollowPlayhead'
import { useTimelineZoom } from './board/useTimelineZoom'
import { useMediaDrop } from './board/useMediaDrop'
import { useMeasureWidth } from './board/useMeasureWidth'
import { useContentWidth } from './board/useContentWidth'
import { useResizeHandles } from './board/useResizeHandles'
import { usePlayheadDrag } from './board/usePlayheadDrag'
import { useMarquee } from './board/useMarquee'
import TimelineToolbar from './board/TimelineToolbar'
import HeadersColumn from './board/HeadersColumn'
import VideoLanes from './board/VideoLanes'
import TextLane from './board/TextLane'
import AudioLane from './board/AudioLane'
import GuideOverlays from './board/GuideOverlays'
import PlayheadOverlay from './board/PlayheadOverlay'

// línea de tiempo con dos pistas: la de video (clips) y la de capas (texto y,
// más adelante, imagen y censura). permite mover el cabezal por la regla,
// dividir clips en el cabezal, y acercar o alejar
export default function Timeline({
  onOcultarMedios,
  mediosVisibles = true,
}: {
  onOcultarMedios?: () => void
  mediosVisibles?: boolean
}) {
  const clips = useEditorStore((s) => s.pista.clips)
  const capas = useEditorStore((s) => s.capas)
  const audioRegiones = useEditorStore((s) => s.audioRegiones)
  const audios = useEditorStore((s) => s.audios)
  const anchoCabeceras = useEditorStore((s) => s.anchoCabeceras)
  const congelarLayout = useEditorStore((s) => s.congelarLayout)
  const ordenCarriles = useEditorStore((s) => s.ordenCarriles)
  const playhead = useEditorStore((s) => s.playhead)
  const reproduciendo = useEditorStore((s) => s.reproduciendo)
  const pxPorSegundo = useEditorStore((s) => s.pxPorSegundo)
  const numPistas = useEditorStore((s) => s.numPistas)

  // único contenedor con desplazamiento: lleva el scroll horizontal y, cuando
  // hacen falta muchos niveles, también el vertical. dentro conviven la columna
  // de cabeceras (pegada a la izquierda) y la zona de filas
  const scrollRef = useRef<HTMLDivElement>(null)
  // zona de las filas propiamente dicha, la que se desplaza en horizontal. sus
  // coordenadas de pantalla ya incluyen el desplazamiento, así que sirve de
  // origen para traducir la posición del cursor a segundos sin sumar scrollLeft
  const contenidoRef = useRef<HTMLDivElement>(null)
  // contenedor de las filas de video; su distancia al borde del contenido sitúa
  // la guía de inserción a la altura exacta de cada separación entre niveles
  const filasRef = useRef<HTMLDivElement>(null)
  // contenedor de las filas de audio; sirve para situar la guía de inserción de
  // audio cuando se arrastra un audio desde el panel de medios
  const filasAudioRef = useRef<HTMLDivElement>(null)
  // ancho visible del contenedor con desplazamiento. se mide en vivo para que la
  // regla y las filas cubran todo el ancho disponible aunque el proyecto sea
  // corto o esté vacío, y no se corten a media pista
  const [anchoVisible, setAnchoVisible] = useState(0)

  // junta (corte entre dos clips pegados) sobre la que se está arrastrando una transición.
  // se pinta una sombra centrada ahí, que monta sobre los dos clips, para que se vea que la
  // transición irá al medio y no al borde de uno solo. al terminar cualquier arrastre se apaga
  const { resalteJunta, setResalteJunta } = useJuntaResalte()
  // los clips con los solapes de transición resueltos: cada cruce solapa D segundos su clip anterior
  // y todo lo que sigue se recorre, acortando el total. el estado guardado sigue con los clips
  // pegados (la edición trabaja sobre él); esto es solo para PINTAR la línea a la escala real y para
  // saber cuánto desplazar cada bloque hacia la izquierda
  const resueltos = useMemo(() => resolverSolapes(clips), [clips])
  // cuánto corre a la izquierda cada clip respecto a su posición guardada, por id. es el
  // acumulado de las duraciones de cruce anteriores; lo usan los bloques para pintarse en su sitio
  // real sin tocar sus datos de edición
  const desfase = useMemo(() => {
    const porId = new Map(resueltos.map((r) => [r.id, r.inicio]))
    const m = new Map<string, number>()
    for (const c of clips) m.set(c.id, c.inicio - (porId.get(c.id) ?? c.inicio))
    return m
  }, [clips, resueltos])
  const total = duracionProyecto(resueltos, capas, audios, audioRegiones)

  // ancho del contenido, que no mengua mientras se recorta y se retiene un instante al soltar
  const { anchoContenido, alDesplazar } = useContentWidth(scrollRef, total, pxPorSegundo, anchoVisible)

  // instantes a los que se imantan clips y capas: el cero, el cabezal y los
  // bordes de todos los elementos
  const puntos = useMemo(() => {
    const p = [0, playhead]
    clips.forEach((c) => p.push(c.inicio, c.inicio + c.duracion))
    capas.forEach((c) => p.push(c.inicio, c.inicio + c.duracion))
    audioRegiones.forEach((r) => p.push(r.inicio, r.inicio + r.duracion))
    audios.forEach((a) => p.push(a.inicio, a.inicio + a.duracion))
    return p
  }, [clips, capas, audioRegiones, audios, playhead])

  // durante la reproducción el desplazamiento sigue al cabezal
  useFollowPlayhead(scrollRef, playhead, reproduciendo, pxPorSegundo)

  const puedeDividir = clips.some(
    (c) => playhead > c.inicio + MIN && playhead < c.inicio + c.duracion - MIN,
  )

  // filas dibujadas de arriba a abajo: el nivel más alto encabeza la lista, como
  // en cualquier editor donde lo de arriba tapa lo de abajo
  const filas = useMemo(
    () => Array.from({ length: numPistas }, (_, i) => numPistas - 1 - i),
    [numPistas],
  )

  // clips y huecos de cada nivel, recalculados solos al mover, recortar o
  // cambiar un clip de pista
  const porPista = useMemo(() => {
    const mapa = new Map<number, { clips: typeof clips; huecos: ReturnType<typeof calcularHuecos> }>()
    for (let p = 0; p < numPistas; p++) {
      const propios = clips.filter((c) => c.pista === p)
      mapa.set(p, { clips: propios, huecos: calcularHuecos(propios) })
    }
    return mapa
  }, [clips, numPistas])

  // zoom con la rueda y congelado momentáneo de las animaciones de posición
  const congelarLayoutUnInstante = useTimelineZoom(scrollRef, contenidoRef)

  // arrastre de medios desde el panel: resaltes, guías de pista nueva y soltado
  const { pistaResaltada, audioResaltado, alArrastrarMedioEncima, alSalirMedio, alSoltar } = useMediaDrop({
    filasRef,
    contenidoRef,
  })

  // el ancho útil de la pista se sigue con un observador
  useMeasureWidth(scrollRef, anchoCabeceras, setAnchoVisible)

  // arrastres de medidas (ancho de cabeceras y alto de los carriles)
  const { estirarCabeceras, estirarCarril } = useResizeHandles()

  // cabezal arrastrable, regla y scrubber
  const { cabezalActivo, hoverSeg, arrastrarCabezal, alPresionarRegla, seguirScrubber, salirScrubber } =
    usePlayheadDrag(contenidoRef, total)

  // recuadro de selección múltiple
  const { marquee, iniciarMarquee } = useMarquee(contenidoRef)

  return (
    <div className="flex h-full flex-col">
      <FantasmaArrastre />
      <TimelineToolbar
        onOcultarMedios={onOcultarMedios}
        mediosVisibles={mediosVisibles}
        total={total}
        puedeDividir={puedeDividir}
        congelarLayoutUnInstante={congelarLayoutUnInstante}
      />

      {/* un solo contenedor con desplazamiento para toda la línea de tiempo:
          lleva el scroll horizontal y, cuando se acumulan muchos niveles, el
          vertical. antes había un overflow anidado que sacaba dos barras y
          descuadraba las columnas; ahora la columna de cabeceras va pegada a la
          izquierda y acompaña el mismo scroll, así que nunca se desalinean */}
      <div
        ref={scrollRef}
        onScroll={() => {
          // en cuanto la persona se desplaza por su cuenta, el ancho retenido tras un recorte ya no hace falta
          alDesplazar()
        }}
        className="min-h-0 flex-1 overflow-auto"
      >
        <div className="flex w-max gap-3">
          <HeadersColumn filas={filas} estirarCabeceras={estirarCabeceras} estirarCarril={estirarCarril} />

          <div
            ref={contenidoRef}
            onDragOver={alArrastrarMedioEncima}
            onDragLeave={alSalirMedio}
            onDrop={alSoltar}
            onPointerDown={iniciarMarquee}
            onMouseMove={seguirScrubber}
            onMouseLeave={salirScrubber}
            className="relative shrink-0 rounded-lg"
            style={{ width: anchoContenido }}
          >
            <div onPointerDown={alPresionarRegla}>
              <TimeRuler total={total} pxPorSegundo={pxPorSegundo} ancho={anchoContenido} alto={ALTO_REGLA} />
            </div>

            {/* las filas siguen el mismo orden que la columna de cabeceras, para que
                cada sección quede enfrente de su rótulo pase lo que pase */}
            {ordenCarriles.map((carril, i) => (
              <motion.div
                key={carril}
                layout={congelarLayout || reproduciendo ? false : 'position'}
                transition={DESLIZA}
                style={{ marginTop: i === 0 ? 8 : SEP_SECCION }}
              >
                {carril === 'video' && (
                  <VideoLanes
                    filasRef={filasRef}
                    filas={filas}
                    porPista={porPista}
                    desfase={desfase}
                    puntos={puntos}
                    pistaResaltada={pistaResaltada}
                    resalteJunta={resalteJunta}
                    setResalteJunta={setResalteJunta}
                  />
                )}
                {carril === 'texto' && <TextLane puntos={puntos} />}
                {carril === 'audio' && (
                  <AudioLane
                    filasAudioRef={filasAudioRef}
                    puntos={puntos}
                    anchoContenido={anchoContenido}
                    audioResaltado={audioResaltado}
                  />
                )}
              </motion.div>
            ))}

            <GuideOverlays filasRef={filasRef} anchoContenido={anchoContenido} marquee={marquee} />
            <PlayheadOverlay hoverSeg={hoverSeg} cabezalActivo={cabezalActivo} arrastrarCabezal={arrastrarCabezal} />
          </div>
        </div>
      </div>
    </div>
  )
}
