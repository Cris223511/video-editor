// lienzo de las texturas animadas del clip y del desenfoque radial. se pinta por cuadro con el tiempo
// del cabezal, con el mismo dibujo que usa la exportación

import { RefObject, useEffect, useRef } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { clipEnTiempo, resolverSolapes } from '../../../lib/timeline/clips'
import { encuadreDe, rectClip } from '../../../lib/timeline/encuadre'
import { rectContenido } from '../../../lib/layers/rect'
import { cruceCentradoEn } from '../../../lib/transiciones/pintar'
import { efectoAnimado, pintarAnimado } from '../../../lib/efectos/animados'
import { pintarZoomBlur } from '../../../lib/efectos/zoomBlur'
import { estadoImpactosEn } from '../../../lib/impactos/catalogo'
import { mixEntradaEfecto } from '../../../lib/color/mezcla'
import { esDisolucion, esGeometrica } from './transitionKinds'

export function useAnimatedCanvas(
  { hayAnimado, hayZoomBlur, hayImpactoZoom }: { hayAnimado: boolean; hayZoomBlur: boolean; hayImpactoZoom: boolean },
  animCanvasRef: RefObject<HTMLCanvasElement | null>,
  videosRef: RefObject<Map<string, HTMLVideoElement>>,
) {
  // lienzo de trabajo del desenfoque radial: acumula las copias escaladas antes de volcarlas.
  // vive en un ref para no crear uno nuevo en cada cuadro
  const zoomBlurTmp = useRef<HTMLCanvasElement | null>(null)

  // render de las texturas animadas: mientras el clip activo tenga un efecto de este
  // tipo (grano, cine viejo, vhs, destellos), se pinta por cuadro sobre el recuadro de
  // su video, con el tiempo del cabezal. es el mismo dibujo que usa la exportación, así
  // que lo que se ve aquí es lo que sale en el archivo
  useEffect(() => {
    if (!hayAnimado && !hayZoomBlur && !hayImpactoZoom) {
      const c = animCanvasRef.current
      const ctx = c?.getContext('2d')
      if (c && ctx) ctx.clearRect(0, 0, c.width, c.height)
      return
    }
    let raf = 0
    let cancelado = false
    const render = () => {
      if (cancelado) return
      const canvas = animCanvasRef.current
      const stage = canvas?.parentElement
      const ctx = canvas?.getContext('2d')
      if (canvas && stage && ctx) {
        const dpr = window.devicePixelRatio || 1
        const w = stage.clientWidth
        const h = stage.clientHeight
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr)
          canvas.height = Math.round(h * dpr)
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, w, h)
        const st = useEditorStore.getState()
        const ph = st.playhead
        const ordenados = resolverSolapes(st.pista.clips).sort((a, b) => a.inicio - b.inicio)
        const ocultasSt = new Set<number>()
        st.pistasMeta.forEach((m, i) => {
          if (m.oculta) ocultasSt.add(i)
        })
        const activoClip = clipEnTiempo(ordenados, ph, ocultasSt)
        const anim = activoClip ? efectoAnimado(activoClip.efectos ?? []) : null
        const zoom = activoClip
          ? (activoClip.efectos ?? []).find((e) => e.tipo === 'zoomblur' && e.intensidad > 0)
          : undefined
        // el zoom veloz como IMPACTO aporta su propia fuerza en este instante (0..~0.85)
        const impZoom = estadoImpactosEn(st.impactos, ph).zoomBlur
        if (activoClip && (anim || zoom || impZoom > 0)) {
          const video = videosRef.current.get(activoClip.id)
          if (video && video.videoWidth > 0) {
            const rect = rectContenido(w, h, st.resolucion.ancho / st.resolucion.alto)
            const enc = encuadreDe(activoClip)
            const vr = rectClip(video.videoWidth, video.videoHeight, rect.w, rect.h, enc)
            const dst = { dx: rect.ox + vr.dx, dy: rect.oy + vr.dy, dw: vr.dw, dh: vr.dh }
            const mix = mixEntradaEfecto(activoClip.inicio, activoClip.transicionEfecto, ph)
            // el desenfoque radial va primero: reencuadra el propio video en copias escaladas
            // sobre este mismo lienzo, dejando el centro transparente para que se vea el video
            // nítido de debajo. la textura animada (grano, vhs...) se pinta después, encima.
            // mientras dura una transición el clip se pinta por el lienzo del cruce, que no lleva
            // este efecto (igual que la exportación), así que ahí se salta para no descuadrarse ni
            // diferir del archivo: el zoom se pausa durante el cruce y vuelve al terminar
            const enCruce =
              !!cruceCentradoEn(ordenados, ph, esDisolucion) || !!cruceCentradoEn(ordenados, ph, esGeometrica)
            // la fuerza del zoom suma el efecto de clip (si lo hay, con su aparición progresiva) y
            // el golpe del impacto. si solo actúa el impacto, la forma es circular
            const fEfecto = zoom && zoom.tipo === 'zoomblur' ? zoom.intensidad * Math.max(0, Math.min(1, mix)) : 0
            const fuerzaZoom = Math.min(100, fEfecto + impZoom * 100)
            if (fuerzaZoom > 0 && !enCruce) {
              if (!zoomBlurTmp.current) zoomBlurTmp.current = document.createElement('canvas')
              const forma = zoom && zoom.tipo === 'zoomblur' ? zoom.forma : 'circular'
              pintarZoomBlur(ctx, video, dst, zoomBlurTmp.current, { intensidad: fuerzaZoom, forma })
            }
            if (anim) pintarAnimado(ctx, anim, ph, dst, mix)
          }
        }
      }
      raf = requestAnimationFrame(render)
    }
    raf = requestAnimationFrame(render)
    return () => {
      cancelado = true
      cancelAnimationFrame(raf)
    }
  }, [hayAnimado, hayZoomBlur, hayImpactoZoom])
}
