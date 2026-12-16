import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon'
import Vacio from '../../components/ui/Vacio'
import CapasOverlay from './overlays/CapasOverlay'
import ClipOverlay from './overlays/ClipOverlay'
import RecorteOverlay from './overlays/RecorteOverlay'
import CuentaRegresiva from './overlays/CuentaRegresiva'
import MarcoOverlay from './overlays/MarcoOverlay'
import { useEditorStore } from '../../store/useEditorStore'
import { useProjectStore } from '../../store/useProjectStore'
import { MediaAsset } from '../../types/media'
import { clipEnTiempo, duracionProyecto, resolverSolapes } from '../../lib/timeline/clips'
import { rectContenido } from '../../lib/layers/rect'
import { CapaCensura, CapaFigura } from '../../types/layers'
import { cruceCentradoEn } from '../../lib/transiciones/pintar'
import { TIPO_FIGURA } from './panels/FiguraPanel'
import { TIPO_CENSURA } from './panels/CensuraPanel'
import { esDisolucion, esGeometrica } from './preview/transitionKinds'
import ViewerControls from './preview/ViewerControls'
import BlurBackdrop from './preview/BlurBackdrop'
import ClipVideos from './preview/ClipVideos'
import LayerCanvases from './preview/LayerCanvases'
import ClipFilterDefs from './preview/ClipFilterDefs'
import ViewerVeils from './preview/ViewerVeils'
import ImportedAudioElements from './preview/ImportedAudioElements'
import { opacidadDe } from './preview/clipOpacity'
import { estadoTransicion, velosTransicion, estadoImpacto } from './preview/viewerState'
import { useRetainedClip } from './preview/useRetainedClip'
import { useRenderFlags } from './preview/useRenderFlags'
import { useTransitionCanvas } from './preview/useTransitionCanvas'
import { useCensorCanvas } from './preview/useCensorCanvas'
import { useOutlineCanvas, useBlobsCanvas } from './preview/useImpactCanvases'
import { useAnimatedCanvas } from './preview/useAnimatedCanvas'
import { usePlaybackLoop } from './preview/usePlaybackLoop'
import { usePausedFrameSync } from './preview/usePausedFrameSync'
import { useImportedAudioSync } from './preview/useImportedAudioSync'
import { useAudioGraph } from './preview/useAudioGraph'
import { useViewerZoom } from './preview/useViewerZoom'
import { useMeasureArea } from './preview/useMeasureArea'

// visor central. monta un video por clip y solo deja visible y sonando el que
// corresponde al cabezal. la reproducción se apoya en el tiempo nativo de cada
// video para que salga fluida, y el cabezal se deriva de ese tiempo
export default function Preview() {
  const clips = useEditorStore((s) => s.pista.clips)
  const playhead = useEditorStore((s) => s.playhead)
  const previsualizacion = useEditorStore((s) => s.previsualizacion)
  const impactos = useEditorStore((s) => s.impactos)
  const reproduciendo = useEditorStore((s) => s.reproduciendo)
  // mientras se edita el recorte de un clip, ese clip se muestra entero (sin
  // aplicar todavía el recorte al video), para poder ver lo que se va a dejar fuera
  // y ajustarlo; la sombra del overlay de recorte es la que oscurece esa parte
  const herramienta = useEditorStore((s) => s.herramienta)
  const categoriaClip = useEditorStore((s) => s.categoriaClip)
  const recorteRapido = useEditorStore((s) => s.recorteRapido)
  const clipSeleccionado = useEditorStore((s) => s.clipSeleccionado)
  const irA = useEditorStore((s) => s.irA)
  const pausar = useEditorStore((s) => s.pausar)
  const seleccionar = useEditorStore((s) => s.seleccionar)
  const agregarFigura = useEditorStore((s) => s.agregarFigura)
  const agregarCensura = useEditorStore((s) => s.agregarCensura)
  const { hayCapas, hayCensura, hayContorno, hayManchas, hayAnimado, hayZoomBlur, hayImpactoZoom } = useRenderFlags()
  const resolucion = useEditorStore((s) => s.resolucion)
  const colorFondo = useEditorStore((s) => s.colorFondo)
  const fondo = useEditorStore((s) => s.fondo)
  const desenfoqueFondo = useEditorStore((s) => s.desenfoqueFondo)
  const fondoGiro = useEditorStore((s) => s.fondoGiro)
  const audioRegiones = useEditorStore((s) => s.audioRegiones)
  const audios = useEditorStore((s) => s.audios)
  const capasTodas = useEditorStore((s) => s.capas)
  const volumenGlobal = useEditorStore((s) => s.volumenGlobal)
  // volumen de monitorización: multiplica lo que suena en el visor sin tocar el
  // proyecto ni la exportación
  const volumenPreview = useEditorStore((s) => s.volumenPreview)
  const pistasMeta = useEditorStore((s) => s.pistasMeta)
  const medios = useProjectStore((s) => s.medios)

  const videosRef = useRef<Map<string, HTMLVideoElement>>(new Map())
  // medios a los que ya se les rehízo la dirección tras un fallo de carga, para no
  // entrar en un bucle si el blob nuevo también fallara: al segundo tropiezo se acepta
  // que el archivo no está y se marca como faltante
  const urlRehecha = useRef<Set<string>>(new Set())
  const phRef = useRef(playhead)
  const censuraCanvasRef = useRef<HTMLCanvasElement>(null)
  // lienzo del impacto de contorno de neón
  const contornoCanvasRef = useRef<HTMLCanvasElement>(null)
  // lienzo del impacto de manchas: va con mix-blend-mode:difference, así los blobs invierten el
  // color de lo que tienen debajo (video y capas), igual que la exportación lo hace por diferencia
  const manchasCanvasRef = useRef<HTMLCanvasElement>(null)
  // lienzo de las texturas animadas del clip (grano, cine viejo, vhs, destellos). se
  // pinta por cuadro encima del video, con el mismo tiempo del cabezal
  const animCanvasRef = useRef<HTMLCanvasElement>(null)
  // lienzo que solo se enciende mientras dura una transición con geometría
  const transRef = useRef<HTMLCanvasElement>(null)
  // videos del relleno borroso, uno por clip (igual que los principales) para que el
  // del clip siguiente ya esté cargado y no haya un fotograma en negro al cambiar de
  // clip. solo se ve el del clip activo; el resto queda a opacidad cero, listo
  const fondosRef = useRef<Map<string, HTMLVideoElement>>(new Map())
  // elementos de sonido de los audios importados, uno por clip de audio
  const audiosRef = useRef<Map<string, HTMLAudioElement>>(new Map())
  const areaRef = useRef<HTMLDivElement>(null)
  const [areaTam, setAreaTam] = useState({ w: 0, h: 0 })
  // contenedor del visor y el recuadro de selección que se dibuja al arrastrar por
  // una zona vacía (incluidas las bandas de los lados), al estilo del escritorio
  const visorRef = useRef<HTMLDivElement>(null)
  // el lienzo mantiene la proporción del proyecto dentro del área disponible;
  // su fondo se ve en las bandas cuando el video no lo cubre
  const lienzoRect = rectContenido(areaTam.w, areaTam.h, resolucion.ancho / resolucion.alto)
  const { zoomVisor, setZoomVisor, modoVisor, setModoVisor, marquee, iniciarMarquee, pellizco } = useViewerZoom(
    visorRef,
    lienzoRect,
  )

  const audio = useAudioGraph(audioRegiones, volumenGlobal, volumenPreview)

  useMeasureArea(areaRef, setAreaTam, clips.length, hayCapas)

  // los clips que consume la reproducción y el render llevan los SOLAPES de transición ya resueltos:
  // cada cruce se vuelve un solape real donde el que sale (su cola) y el que entra (su cabeza) corren
  // a la vez. el estado guardado sigue con los clips pegados; esto es solo la vista resuelta
  const clipsOrdenados = useMemo(
    () => resolverSolapes(clips).sort((a, b) => a.inicio - b.inicio),
    [clips],
  )
  // niveles escondidos, en forma de conjunto para consultarlos rápido al elegir
  // el clip visible. esconder el de arriba deja aflorar el de debajo
  const ocultas = useMemo(() => {
    const set = new Set<number>()
    pistasMeta.forEach((m, i) => {
      if (m.oculta) set.add(i)
    })
    return set
  }, [pistasMeta])
  // el total usa los clips con los solapes resueltos: como cada cruce acorta la línea, la duración
  // real es menor que la suma de los clips pegados
  const total = useMemo(
    () => duracionProyecto(clipsOrdenados, capasTodas, audios, audioRegiones),
    [clipsOrdenados, capasTodas, audios, audioRegiones],
  )
  const assetPorId = useMemo(() => {
    const mapa = new Map<string, MediaAsset>()
    medios.forEach((a) => mapa.set(a.id, a))
    return mapa
  }, [medios])

  // instante que usa el visor para elegir y colocar lo que se ve. es el cabezal, pero
  // recortado justo por debajo del final del montaje: en el último instante exacto el
  // rango de un clip [inicio, fin) ya no lo incluye y el visor se quedaba en negro al
  // terminar. con este recorte, el final enseña el último fotograma del último clip
  // mientras se recorta un clip, el visor muestra el fotograma del borde que se arrastra en vez del
  // cabezal, para saber desde dónde se recorta. al soltar (previsualizacion vuelve a null) manda el
  // cabezal otra vez. como es el mismo tiempo que usa todo el visor, el fotograma sale con toda su
  // edición (color, efectos, capas), no crudo
  const baseTiempo = previsualizacion ?? playhead
  const phVista = total > 0 ? Math.min(baseTiempo, Math.max(0, total - 0.001)) : baseTiempo
  const activo = clipEnTiempo(clipsOrdenados, phVista, ocultas)
  // el archivo del clip visible ya no está: se avisa en el lienzo en vez de dejarlo negro
  const activoFaltante = !!(activo && assetPorId.get(activo.assetId)?.faltante)
  // mientras se edita el recorte de un clip se deja ver el video ENTERO aunque se salga del lienzo,
  // para saber qué se descarta y hasta dónde se puede estirar el recuadro. lo de fuera lo oscurece
  // el propio recuadro de recorte. al cerrar la herramienta el lienzo vuelve a cortar como siempre
  const recortando = herramienta === 'recortar' || categoriaClip === 'recortar' || recorteRapido
  const verCompletoRecortando = recortando && !!clipSeleccionado

  // en pausa, el cabezal manda: phRef lo sigue para arrancar donde toca
  useEffect(() => {
    if (!reproduciendo) phRef.current = playhead
  }, [playhead, reproduciendo])

  usePausedFrameSync({ reproduciendo, phVista, clipsOrdenados, ocultas, videosRef, fondosRef })

  useImportedAudioSync({ audios, audiosRef, playhead, reproduciendo, volumenGlobal, volumenPreview })

  usePlaybackLoop({ reproduciendo, clipsOrdenados, total, irA, pausar, phRef, videosRef, fondosRef, audio })

  // lienzos que se dibujan por cuadro encima del video, cada uno con su propio bucle
  useCensorCanvas(hayCensura, censuraCanvasRef, videosRef)
  useOutlineCanvas(hayContorno, contornoCanvasRef, videosRef)
  useBlobsCanvas(hayManchas, manchasCanvasRef)
  useAnimatedCanvas({ hayAnimado, hayZoomBlur, hayImpactoZoom }, animCanvasRef, videosRef)

  // una disolución entre dos clips se resuelve como un cruce centrado en el corte: la
  // mitad se come la cola del que sale y la otra la cabeza del que entra. si el instante
  // cae dentro de uno, el que entra sube su opacidad y el que sale se queda entero por
  // debajo, dando un fundido limpio sin bajón al centro. las demás técnicas siguen su
  // camino de siempre
  const cruce = cruceCentradoEn(clipsOrdenados, phVista, esDisolucion)
  // el cruce centrado cuando la transición es geométrica o de velo (no una disolución): ese
  // se pinta en el canvas, no con la opacidad del DOM
  const cruceGeom = cruceCentradoEn(clipsOrdenados, phVista, esGeometrica)

  const idMostrado = useRetainedClip({ activo, phVista, cruce, reproduciendo, videosRef, clipsOrdenados })

  // transición del clip activo y si pide el lienzo de dibujo (las que mueven o recortan la imagen)
  const transicion = estadoTransicion(activo, clipsOrdenados, phVista, cruceGeom)
  const { conLienzo } = transicion

  useTransitionCanvas({ conLienzo, activo, clipsOrdenados, resolucion, colorFondo, transRef, videosRef })

  const hayContenido = clipsOrdenados.length > 0 || hayCapas

  // velo y desenfoque de una transición que abre o cierra un clip aislado, ya calculado
  // en píxeles del lienzo. se aplican sobre toda la composición (video y capas), no solo
  // sobre el video. entre dos clips la transición sigue por el canvas
  const { veloTransOpacidad, veloTransColor, blurTrans } = velosTransicion(activo, transicion, lienzoRect)

  // efecto combinado de los impactos activos en este instante: deforma el cuadro
  // entero (clip y lo que tenga delante) y puede echarle un velo
  const { imp, impBlurX, impBlurY, impDireccional, impactoActivo, impactoTransform, impactoFiltro } = estadoImpacto(
    impactos,
    phVista,
    lienzoRect,
  )

  return (
    // el fondo oscuro solo tiene sentido cuando hay video: rodear la imagen de
    // negro ayuda a juzgar el color. sin nada que mostrar, ese mismo fondo deja
    // el texto de aviso en gris sobre gris y no se lee
    <div
      className={[
        // el relleno es más generoso a los lados que arriba y abajo. el alto es lo
        // que decide el tamaño del lienzo, porque casi todo lo que se edita es
        // apaisado: cada píxel que se quita de arriba y de abajo se convierte en
        // lienzo, mientras que quitarlo de los lados no cambia nada
        'relative flex min-h-0 flex-1 items-center justify-center px-4 py-2 transition-colors duration-300',
      ].join(' ')}
      // las bandas alrededor del lienzo toman el color del marco del visor, claro en
      // modo claro y casi negro en oscuro; sin contenido se usa la superficie suave
      style={{ background: hayContenido ? 'rgb(var(--marco-visor))' : 'rgb(var(--surface-2))' }}
      // marca para poder apagar ese fondo desde el css cuando el visor va a pantalla
      // completa: ahí las bandas deben fundirse con el fondo oscuro en vez de dibujar
      // un marco claro alrededor del video
      data-visor
      ref={visorRef}
      // arrastrar por el fondo del visor (o las bandas de los lados) dibuja un
      // recuadro de selección; un clic seco suelta lo que hubiera seleccionado. el
      // lienzo y las capas cortan la propagación, así que esto solo salta fuera de
      // la imagen
      onMouseDown={iniciarMarquee}
      // el acercar con la rueda y con el pellizco va por listeners no pasivos (arriba). aquí solo
      // se apunta el arranque del pellizco de dos dedos: la separación inicial y el zoom de partida
      onTouchStart={(e) => {
        if (e.touches.length === 2) {
          const [a, b] = [e.touches[0], e.touches[1]]
          pellizco.current = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoomVisor.z }
        }
      }}
      onTouchEnd={(e) => {
        if (e.touches.length < 2) pellizco.current = null
      }}
    >
      <ViewerControls
        marquee={marquee}
        hayContenido={hayContenido}
        zoomVisor={zoomVisor}
        modoVisor={modoVisor}
        setModoVisor={setModoVisor}
        setZoomVisor={setZoomVisor}
        iniciarMarquee={iniciarMarquee}
      />
      {!hayContenido ? (
        <div className="w-full max-w-sm">
          <Vacio compacto icono={<Icon name="video" size={24} />} titulo="Aún no hay nada en el lienzo">
            Importa un video desde el panel de <b>Medios</b>, abajo a la izquierda, y arrástralo
            hasta la línea de tiempo para empezar a editar.
          </Vacio>
        </div>
      ) : (
        <div ref={areaRef} className="flex h-full w-full items-center justify-center overflow-hidden">
          <div
            className="relative shadow-2xl"
            data-zoom-visor={zoomVisor.z > 1 ? '1' : undefined}
            style={{
              width: lienzoRect.w,
              height: lienzoRect.h,
              background: colorFondo,
              // aquí solo va la lupa del visor. el impacto ya no se aplica al contenedor
              // entero (eso deformaba también el relleno borroso de las bandas): ahora se
              // aplica a un envoltorio interno que deja el fondo fuera. el desenfoque de
              // una transición que difumina todo el lienzo sí va aquí, sobre todo
              transform:
                zoomVisor.z > 1
                  ? `translate(${zoomVisor.x}px, ${zoomVisor.y}px) scale(${zoomVisor.z})`
                  : undefined,
              filter: blurTrans > 0 ? `blur(${blurTrans.toFixed(2)}px)` : undefined,
              transition: impactoActivo ? 'none' : 'transform 140ms ease-out',
            }}
            // un clic sobre la imagen elige el clip que hay bajo el cabezal para
            // poder reencuadrarlo. se corta la propagación para que no llegue al
            // fondo y deseleccione. las capas cortan el pointerdown, pero el
            // navegador dispara además un mousedown de compatibilidad que sí burbujea
            // hasta aquí: si nació dentro de una capa (censura, figura, texto), esa
            // capa ya se seleccionó sola y reencuadrar el clip le robaría la selección
            onMouseDown={(e) => {
              e.stopPropagation()
              if ((e.target as HTMLElement).closest('[data-capa-id]')) return
              if (activo) seleccionar(activo.id)
            }}
            // aceptar el soltar de una forma arrastrada desde el panel de figuras o de censura.
            // solo se admite si el arrastre trae uno de esos tipos, para no interferir con
            // otros arrastres del editor
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(TIPO_FIGURA) || e.dataTransfer.types.includes(TIPO_CENSURA)) e.preventDefault()
            }}
            onDrop={(e) => {
              const figura = e.dataTransfer.getData(TIPO_FIGURA) as CapaFigura['forma']
              const censura = e.dataTransfer.getData(TIPO_CENSURA) as CapaCensura['forma']
              if (!figura && !censura) return
              e.preventDefault()
              // el propio div del lienzo ya tiene la proporción exacta, así que su
              // rectángulo basta para pasar el cursor a fracción 0..1 acotada
              const r = e.currentTarget.getBoundingClientRect()
              const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
              const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
              if (censura) agregarCensura(censura, x, y)
              else agregarFigura(figura, x, y)
            }}
          >
            <BlurBackdrop
              fondo={fondo}
              clipsOrdenados={clipsOrdenados}
              assetPorId={assetPorId}
              activo={activo}
              cruce={cruce}
              fondosRef={fondosRef}
              desenfoqueFondo={desenfoqueFondo}
              fondoGiro={fondoGiro}
              resolucion={resolucion}
            />
            {/* filtro de barrido del impacto de Movimiento: un desenfoque gaussiano SOLO en el eje
                elegido, que deja estelas en el sentido del movimiento (no un blur redondo). la
                desviación se calcula por fotograma y se aplica al envoltorio de abajo por su id */}
            {impDireccional && (
              <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden>
                <filter id="ve-imp-mov" x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
                  <feGaussianBlur stdDeviation={`${impBlurX.toFixed(2)} ${impBlurY.toFixed(2)}`} edgeMode="duplicate" />
                </filter>
              </svg>
            )}
            {/* envoltorio del impacto: aquí va lo que el impacto SÍ debe deformar (el
                video y lo que lleva delante: censura, texto, figuras). el relleno borroso
                de las bandas quedó en la capa de arriba, fuera de este transform, para que
                no se sacuda ni se difumine con el golpe */}
            <div
              className="absolute inset-0"
              style={{
                transform: impactoTransform || undefined,
                filter: impactoFiltro,
                transition: impactoActivo ? 'none' : 'transform 140ms ease-out',
              }}
            >
            <div className={`absolute inset-0 ${verCompletoRecortando ? 'overflow-visible' : 'overflow-hidden'}`}>
              <ClipVideos
                clipsOrdenados={clipsOrdenados}
                assetPorId={assetPorId}
                phVista={phVista}
                activo={activo}
                conLienzo={conLienzo}
                opacidadDe={(c) => opacidadDe(c, { cruce, idMostrado, activo, clipsOrdenados, phVista })}
                resolucion={resolucion}
                recortando={recortando}
                clipSeleccionado={clipSeleccionado}
                videosRef={videosRef}
                urlRehecha={urlRehecha}
              />

              <LayerCanvases
                conLienzo={conLienzo}
                transRef={transRef}
                censuraCanvasRef={censuraCanvasRef}
                animCanvasRef={animCanvasRef}
                contornoCanvasRef={contornoCanvasRef}
                manchasCanvasRef={manchasCanvasRef}
              />
            </div>

            <ClipFilterDefs clipsOrdenados={clipsOrdenados} phVista={phVista} />
            {/* los overlays quedan por encima del recorte: así se puede agarrar un
                tirador aunque el clip esté medio fuera del lienzo */}
            <ClipOverlay />
            <CapasOverlay />
            <RecorteOverlay />
            <MarcoOverlay alturaLienzo={lienzoRect.h} />
            <CuentaRegresiva />

            <ViewerVeils
              activoFaltante={activoFaltante}
              imp={imp}
              veloTransOpacidad={veloTransOpacidad}
              veloTransColor={veloTransColor}
            />

            <ImportedAudioElements audios={audios} assetPorId={assetPorId} audiosRef={audiosRef} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
