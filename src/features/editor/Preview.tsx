import { MouseEvent as ReactMouseEvent, useEffect, useMemo, useRef, useState } from 'react'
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
  const limpiarSeleccion = useEditorStore((s) => s.limpiarSeleccion)
  const seleccionarCapa = useEditorStore((s) => s.seleccionarCapa)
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
  // acercamiento manual del visor. arranca en 1, que es el lienzo entero, y de ahí
  // solo sube: alejarse más allá del lienzo no aporta nada
  const [zoomVisor, setZoomVisor] = useState({ z: 1, x: 0, y: 0 })
  // con el visor acercado se puede estar en dos modos: "mover" (arrastrar para pasear el encuadre)
  // o "editar" (seleccionar y mover figuras, textos, censuras... como sin zoom, pero acercado). se
  // alterna con los botones de arriba a la izquierda o con la tecla V. arranca en "mover"
  const [modoVisor, setModoVisor] = useState<'editar' | 'mover'>('mover')
  // la tecla V alterna entre mover y editar mientras hay zoom. se ignora si se está escribiendo en un
  // campo o si lleva Ctrl/Cmd (que es pegar). sin zoom no hace nada, para no interferir con la edición
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'v' && e.key !== 'V') || e.ctrlKey || e.metaKey || e.altKey) return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (zoomVisor.z <= 1.01) return
      setModoVisor((m) => (m === 'mover' ? 'editar' : 'mover'))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoomVisor.z])
  // estado del pellizco de dos dedos en curso: la separación inicial y el zoom de arranque
  const pellizco = useRef<{ dist: number; z: number } | null>(null)
  // aplica un factor de acercamiento anclando el punto (clientX, clientY) de la pantalla, para que
  // eso que hay bajo el cursor o el centro del pellizco no se mueva mientras el resto crece. el
  // rango es 1 (encaje, no se aleja más) a 8; al volver a 1 se olvida el desplazamiento
  const anclar = (objetivo: number, clientX: number, clientY: number, caja: DOMRect) =>
    setZoomVisor((prev) => {
      const z = Math.min(8, Math.max(1, objetivo))
      if (z === prev.z) return prev
      const cx = clientX - caja.left - caja.width / 2
      const cy = clientY - caja.top - caja.height / 2
      const k = z / prev.z
      const x = cx - (cx - prev.x) * k
      const y = cy - (cy - prev.y) * k
      return z === 1 ? { z: 1, x: 0, y: 0 } : { z, x, y }
    })
  // la rueda multiplica el zoom actual por un factor; el pellizco fija un objetivo absoluto
  const acercarVisor = (factor: number, clientX: number, clientY: number, caja: DOMRect) =>
    setZoomVisor((prev) => {
      const z = Math.min(8, Math.max(1, prev.z * factor))
      if (z === prev.z) return prev
      const cx = clientX - caja.left - caja.width / 2
      const cy = clientY - caja.top - caja.height / 2
      const k = z / prev.z
      const x = cx - (cx - prev.x) * k
      const y = cy - (cy - prev.y) * k
      return z === 1 ? { z: 1, x: 0, y: 0 } : { z, x, y }
    })

  // la rueda y el pellizco van por listeners NO pasivos (React los pone pasivos y ahí
  // preventDefault falla y ensucia la consola). así el zoom no arrastra además la página
  useEffect(() => {
    const el = visorRef.current
    if (!el) return
    const alRodar = (e: WheelEvent) => {
      e.preventDefault()
      acercarVisor(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY, el.getBoundingClientRect())
    }
    const alMoverDedos = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pellizco.current) return
      e.preventDefault()
      const [a, b] = [e.touches[0], e.touches[1]]
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      const objetivo = pellizco.current.z * (dist / pellizco.current.dist)
      anclar(objetivo, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, el.getBoundingClientRect())
    }
    el.addEventListener('wheel', alRodar, { passive: false })
    el.addEventListener('touchmove', alMoverDedos, { passive: false })
    return () => {
      el.removeEventListener('wheel', alRodar)
      el.removeEventListener('touchmove', alMoverDedos)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null)

  // arrastrar desde una zona vacía dibuja un recuadro azul; al soltar, se
  // seleccionan todas las capas que toca. si no se arrastra (un clic seco), se
  // suelta lo que hubiera seleccionado, como antes
  function iniciarMarquee(e: ReactMouseEvent) {
    const cont = visorRef.current
    if (!cont) return
    // con el visor acercado, arrastrar MUEVE el encuadre (paneo), no hace recuadro ni selecciona:
    // así se lleva el zoom a donde se quiera. se limita para que la imagen no se salga del marco
    if (zoomVisor.z > 1) {
      const px0 = e.clientX
      const py0 = e.clientY
      const base = { x: zoomVisor.x, y: zoomVisor.y }
      const maxX = (lienzoRect.w * (zoomVisor.z - 1)) / 2
      const maxY = (lienzoRect.h * (zoomVisor.z - 1)) / 2
      const panear = (ev: globalThis.MouseEvent) =>
        setZoomVisor((p) => ({
          ...p,
          x: Math.max(-maxX, Math.min(maxX, base.x + (ev.clientX - px0))),
          y: Math.max(-maxY, Math.min(maxY, base.y + (ev.clientY - py0))),
        }))
      const soltarPan = () => {
        window.removeEventListener('mousemove', panear)
        window.removeEventListener('mouseup', soltarPan)
        document.body.style.cursor = ''
      }
      document.body.style.cursor = 'grabbing'
      window.addEventListener('mousemove', panear)
      window.addEventListener('mouseup', soltarPan)
      return
    }
    const r = cont.getBoundingClientRect()
    const x0 = e.clientX
    const y0 = e.clientY
    let movido = false
    const mover = (ev: globalThis.MouseEvent) => {
      if (Math.abs(ev.clientX - x0) > 3 || Math.abs(ev.clientY - y0) > 3) movido = true
      setMarquee({
        x: Math.min(x0, ev.clientX) - r.left,
        y: Math.min(y0, ev.clientY) - r.top,
        w: Math.abs(ev.clientX - x0),
        h: Math.abs(ev.clientY - y0),
      })
    }
    const soltar = (ev: globalThis.MouseEvent) => {
      window.removeEventListener('mousemove', mover)
      window.removeEventListener('mouseup', soltar)
      setMarquee(null)
      if (!movido) {
        limpiarSeleccion()
        return
      }
      // caja del recuadro en pantalla, contra la que se cruzan las capas visibles
      const mx0 = Math.min(x0, ev.clientX)
      const my0 = Math.min(y0, ev.clientY)
      const mx1 = Math.max(x0, ev.clientX)
      const my1 = Math.max(y0, ev.clientY)
      const ids: string[] = []
      cont.querySelectorAll('[data-capa-id]').forEach((el) => {
        const b = el.getBoundingClientRect()
        const cruza = !(b.right < mx0 || b.left > mx1 || b.bottom < my0 || b.top > my1)
        const id = el.getAttribute('data-capa-id')
        if (cruza && id && !ids.includes(id)) ids.push(id)
      })
      limpiarSeleccion()
      ids.forEach((id) => seleccionarCapa(id, true))
    }
    window.addEventListener('mousemove', mover)
    window.addEventListener('mouseup', soltar)
  }

  const audio = useAudioGraph(audioRegiones, volumenGlobal, volumenPreview)

  // mide el área disponible para dibujar el marco del lienzo con su proporción
  useEffect(() => {
    const el = areaRef.current
    if (!el) return
    const medir = () => setAreaTam({ w: el.clientWidth, h: el.clientHeight })
    const observar = new ResizeObserver(medir)
    observar.observe(el)
    medir()
    // el zoom del navegador (Ctrl +/-) no siempre dispara el ResizeObserver de forma
    // fiable, y el visor se quedaba con el tamaño viejo y descolocado. escuchar el
    // resize de la ventana, que sí salta con el zoom, y remedir además en el
    // siguiente cuadro asegura que el lienzo se reacomode a su tamaño real
    const alRedimensionar = () => {
      medir()
      requestAnimationFrame(medir)
    }
    window.addEventListener('resize', alRedimensionar)
    return () => {
      observar.disconnect()
      window.removeEventListener('resize', alRedimensionar)
    }
  }, [clips.length, hayCapas])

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

  // el lienzo mantiene la proporción del proyecto dentro del área disponible;
  // su fondo se ve en las bandas cuando el video no lo cubre
  const lienzoRect = rectContenido(areaTam.w, areaTam.h, resolucion.ancho / resolucion.alto)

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
