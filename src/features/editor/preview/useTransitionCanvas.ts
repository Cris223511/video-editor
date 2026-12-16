// lienzo de las transiciones que mueven o recortan la imagen (barridos, puertas, empujes, velos entre
// dos clips). se apoya en el mismo motor que la exportación, y por eso lo que se ve aquí sale igual

import { RefObject, useEffect, useRef } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { clipEnTiempo } from '../../../lib/timeline/clips'
import { encuadreDe, rectClip } from '../../../lib/timeline/encuadre'
import { Clip } from '../../../types/timeline'
import { usaMatriz, usaNitidez, hayEfectoFiltro } from '../../../lib/color/tono'
import { anterior, posterior, pintarTransicion, progreso, progresoSalida, cruceCentradoEn } from '../../../lib/transiciones/pintar'
import { cssEfectos } from '../../../lib/efectos/catalogo'
import { paramsNB } from '../../../lib/efectos/nitidezBrillo'
import { paramsGoPro } from '../../../lib/efectos/goPro'
import { paramsCromatico } from '../../../lib/efectos/cromatico'
import { efectoAnimado, pintarAnimado } from '../../../lib/efectos/animados'
import { mezclarTono, mezclarEfectos, mixEntradaEfecto } from '../../../lib/color/mezcla'
import { aplicarTransformCanvas } from '../../../lib/layers/transform'
import { esGeometrica } from './transitionKinds'

// deja listo un lienzo auxiliar del tamaño pedido (lo crea la primera vez y lo redimensiona
// si hace falta). lo usan las pasadas de graduación del plano durante una transición
function prepararScratch(ref: React.MutableRefObject<HTMLCanvasElement | null>, w: number, h: number): HTMLCanvasElement {
  if (!ref.current) ref.current = document.createElement('canvas')
  if (ref.current.width !== w) ref.current.width = w
  if (ref.current.height !== h) ref.current.height = h
  return ref.current
}

export function useTransitionCanvas({
  conLienzo,
  activo,
  clipsOrdenados,
  resolucion,
  colorFondo,
  transRef,
  videosRef,
}: {
  conLienzo: boolean
  activo: Clip | null
  clipsOrdenados: Clip[]
  resolucion: { ancho: number; alto: number }
  colorFondo: string
  transRef: RefObject<HTMLCanvasElement | null>
  videosRef: RefObject<Map<string, HTMLVideoElement>>
}) {
  // dos lienzos auxiliares para graduar cada plano de la transición en pasadas (color,
  // efectos y filtros svg), del mismo modo que la exportación. sin esto, el plano se
  // dibujaba crudo y en pleno cruce se veía su color original, sin la edición del clip
  const scratchA = useRef<HTMLCanvasElement | null>(null)
  const scratchB = useRef<HTMLCanvasElement | null>(null)

  // dibuja la transición fotograma a fotograma mientras dura. se apoya en el
  // mismo motor que la exportación, así que lo que se ve aquí es lo que saldrá
  useEffect(() => {
    if (!conLienzo || !activo) return
    const lienzo = transRef.current
    const ctx = lienzo?.getContext('2d')
    if (!lienzo || !ctx) return
    // referencia al lienzo real del visor. pintar() suele componer aquí, pero puede recibir un
    // lienzo aparte (la estela de movimiento compone el clip una vez y repite copias baratas)
    const ctxVisor = ctx

    let raf = 0
    const paso = () => {
      const st = useEditorStore.getState()
      const ocultasSt = new Set<number>()
      st.pistasMeta.forEach((m, i) => {
        if (m.oculta) ocultasSt.add(i)
      })
      const act = clipEnTiempo(clipsOrdenados, st.playhead, ocultasSt)
      if (!act) {
        raf = requestAnimationFrame(paso)
        return
      }
      const p = progreso(act, st.playhead)
      const sal = p < 1 ? anterior(act, clipsOrdenados) : null

      lienzo.width = resolucion.ancho
      lienzo.height = resolucion.alto
      ctx.clearRect(0, 0, lienzo.width, lienzo.height)
      ctx.fillStyle = colorFondo
      ctx.fillRect(0, 0, lienzo.width, lienzo.height)

      const pintar = (clip: Clip, alfa: number, destino?: CanvasRenderingContext2D) => {
        // por defecto compone en el lienzo del visor; un destino aparte lo usa la estela de
        // movimiento, que compone el clip una vez y luego repite copias baratas
        const ctx = destino ?? ctxVisor
        const v = videosRef.current.get(clip.id)
        if (!v || !v.videoWidth) return
        // durante una transición geométrica el video también respeta su encuadre,
        // para que reencuadrar un clip se vea igual dentro y fuera de la transición
        const enc = encuadreDe(clip)
        const W = lienzo.width
        const H = lienzo.height
        const { dx, dy, dw, dh } = rectClip(v.videoWidth, v.videoHeight, W, H, enc)
        ctx.save()
        ctx.globalAlpha = alfa
        // giro y espejo alrededor del centro del clip, para que se vean también
        // mientras dura la transición
        aplicarTransformCanvas(ctx, dx + dw / 2, dy + dh / 2, {
          rotacion: enc.rotacion,
          espejoH: enc.espejoH,
          espejoV: enc.espejoV,
        })

        // el plano se dibuja con su MISMA graduación que fuera de la transición (color,
        // efectos css, desenfoque de movimiento, nitidez, curvatura y textura animada), no
        // crudo. antes se pintaba el video tal cual y por eso en pleno cruce el clip mostraba
        // su color original sin editar, y al terminar la transición saltaba de golpe a como
        // estaba corregido. se resuelve en pasadas, igual que la exportación, porque mezclar
        // funciones nativas con un filtro svg en el mismo ctx.filter deja el cuadro en negro.
        // cada url() apunta al mismo <filter> que usa el <video> del DOM, así el visor y el
        // archivo exportado coinciden
        const mixEf = mixEntradaEfecto(clip.inicio, clip.transicionEfecto, st.playhead)
        const tonoEf = mezclarTono(clip.tono, mixEf)
        const efectos = mezclarEfectos(clip.efectos ?? [], mixEf)
        const nativo = `brightness(${1 + tonoEf.exposicion / 100}) contrast(${1 + tonoEf.contraste / 100}) saturate(${1 + tonoEf.saturacion / 100})`
        const css = cssEfectos(efectos)
        const usaTonoUrl = usaMatriz(tonoEf) || usaNitidez(tonoEf) || hayEfectoFiltro(efectos)
        const conNB = !!paramsNB(efectos)
        const conGoPro = !!paramsGoPro(efectos)
        const conCromatico = !!paramsCromatico(efectos)

        if (!usaTonoUrl && !conNB && !conGoPro && !conCromatico) {
          // solo funciones nativas (o nada): caben en una pasada directa sobre el lienzo
          const cadena = `${nativo} ${css}`.trim()
          if (cadena && cadena !== 'brightness(1) contrast(1) saturate(1)') ctx.filter = cadena
          ctx.drawImage(v, dx, dy, dw, dh)
          ctx.filter = 'none'
        } else {
          // hay filtros svg: se encadenan en pasadas separadas sobre lienzos auxiliares
          const sa = prepararScratch(scratchA, W, H)
          const aCtx = sa.getContext('2d')
          if (aCtx) {
            aCtx.setTransform(1, 0, 0, 1, 0, 0)
            aCtx.clearRect(0, 0, W, H)
            aCtx.filter = `${nativo} ${css}`.trim() || 'none'
            aCtx.drawImage(v, dx, dy, dw, dh)
            aCtx.filter = 'none'
            let fuente: HTMLCanvasElement = sa
            const pasarUrl = (id: string) => {
              const destino = prepararScratch(fuente === scratchA.current ? scratchB : scratchA, W, H)
              const dCtx = destino.getContext('2d')
              if (!dCtx) return
              dCtx.setTransform(1, 0, 0, 1, 0, 0)
              dCtx.clearRect(0, 0, W, H)
              dCtx.filter = `url(#${id})`
              dCtx.drawImage(fuente, 0, 0)
              dCtx.filter = 'none'
              fuente = destino
            }
            if (usaTonoUrl) pasarUrl(`tono-${clip.id}`)
            if (conNB) pasarUrl(`nb-${clip.id}`)
            if (conGoPro) pasarUrl(`gopro-${clip.id}`)
            if (conCromatico) pasarUrl(`cromatico-${clip.id}`)
            ctx.drawImage(fuente, 0, 0)
          }
        }

        // textura animada (grano, vhs, cromático, etc.) por encima del plano, recortada a su
        // recuadro y con el tiempo del cabezal. se pinta en un lienzo transparente aparte para
        // que su modo de fusión actúe contra el transparente y no contra el propio video, igual
        // que en la exportación, y luego se vuelca
        const anim = efectoAnimado(clip.efectos ?? [])
        if (anim) {
          const sc = prepararScratch(scratchB, W, H)
          const cCtx = sc.getContext('2d')
          if (cCtx) {
            cCtx.setTransform(1, 0, 0, 1, 0, 0)
            cCtx.clearRect(0, 0, W, H)
            cCtx.save()
            cCtx.beginPath()
            cCtx.rect(dx, dy, dw, dh)
            cCtx.clip()
            pintarAnimado(cCtx, anim, st.playhead, { dx, dy, dw, dh }, mixEf)
            cCtx.restore()
            ctx.drawImage(sc, 0, 0)
          }
        }
        ctx.restore()
      }

      // un cruce geométrico entre dos clips pegados manda sobre todo: se pinta centrado en el
      // corte, con los dos planos, igual que en la exportación. si no hay cruce, se cae a la
      // transición de salida del clip (si está cerrando) o a la de entrada de siempre
      const cruceVivo = cruceCentradoEn(clipsOrdenados, st.playhead, esGeometrica)
      const q = progresoSalida(act, st.playhead)
      if (cruceVivo) {
        pintarTransicion(ctx, lienzo.width, lienzo.height, cruceVivo.entra, cruceVivo.sale, cruceVivo.p, pintar, cruceVivo.entra.transicion.tipo)
      } else if (q < 1 && act.transicionSalida) {
        const sig = posterior(act, st.pista.clips)
        pintarTransicion(ctx, lienzo.width, lienzo.height, sig, act, q, pintar, act.transicionSalida.tipo)
      } else if (!sal) {
        // solo una entrada contra el fondo (sin plano anterior) se pinta como entrada suelta; si
        // hay anterior es un cruce centrado y ya lo cubre cruceVivo dentro de su ventana. sin este
        // filtro, en el borde de la ventana se colaba un fotograma de la entrada no centrada
        pintarTransicion(ctx, lienzo.width, lienzo.height, act, sal, p, pintar)
      }
      raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [conLienzo, activo, clipsOrdenados, resolucion, colorFondo])
}
