// lienzos de los impactos que se pintan por cuadro encima del video: el contorno de neón y las manchas
// de inversión. cada uno enciende su bucle solo cuando el proyecto tiene un impacto de ese tipo

import { RefObject, useEffect, useRef } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { clipEnTiempo, resolverSolapes } from '../../../lib/timeline/clips'
import { encuadreDe, rectClip } from '../../../lib/timeline/encuadre'
import { rectContenido } from '../../../lib/layers/rect'
import { dibujarContorno, dibujarLineas3d, dibujarRayos, crearLienzosContorno, LienzosContorno } from '../../../lib/impactos/contorno'
import { dibujarManchas } from '../../../lib/impactos/manchas'

export function useOutlineCanvas(
  hayContorno: boolean,
  contornoCanvasRef: RefObject<HTMLCanvasElement | null>,
  videosRef: RefObject<Map<string, HTMLVideoElement>>,
) {
  // lienzos de trabajo que reaprovecha el detector de bordes para no crear basura en cada fotograma
  const contornoLienzos = useRef<LienzosContorno | null>(null)

  // render del impacto de contorno de neón: mientras un impacto de este tipo está
  // dentro de su ventana, se muestrea el video activo, se le detectan los bordes y se
  // pintan como líneas eléctricas del color de la bolita. va en su propio lienzo, por
  // encima del video, y solo se enciende cuando hay un impacto así en el proyecto
  useEffect(() => {
    if (!hayContorno) {
      const c = contornoCanvasRef.current
      const ctx = c?.getContext('2d')
      if (c && ctx) ctx.clearRect(0, 0, c.width, c.height)
      return
    }
    if (!contornoLienzos.current) contornoLienzos.current = crearLienzosContorno()
    let raf = 0
    let cancelado = false
    const render = () => {
      if (cancelado) return
      const canvas = contornoCanvasRef.current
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
        const activos = st.impactos.filter(
          (i) =>
            (i.tipo === 'contorno' || i.tipo === 'lineas3d' || i.tipo === 'rayosObjeto') &&
            ph >= i.t &&
            ph < i.t + i.duracion,
        )
        if (activos.length) {
          const ordenados = resolverSolapes(st.pista.clips).sort((a, b) => a.inicio - b.inicio)
          const ocultasSt = new Set<number>()
          st.pistasMeta.forEach((m, i) => {
            if (m.oculta) ocultasSt.add(i)
          })
          const activoClip = clipEnTiempo(ordenados, ph, ocultasSt)
          const video = activoClip ? videosRef.current.get(activoClip.id) : null
          const rect = rectContenido(w, h, st.resolucion.ancho / st.resolucion.alto)
          const enc = activoClip ? encuadreDe(activoClip) : { x: 0.5, y: 0.5, escala: 1 }
          // los tres impactos de neón muestrean el video (el objeto se aísla por brillo),
          // así que todos necesitan el rectángulo real del video
          const vr = video && video.videoWidth > 0 ? rectClip(video.videoWidth, video.videoHeight, rect.w, rect.h, enc) : null
          const dst = vr ? { dx: rect.ox + vr.dx, dy: rect.oy + vr.dy, dw: vr.dw, dh: vr.dh } : null
          const trans = { rotacion: enc.rotacion, espejoH: enc.espejoH, espejoV: enc.espejoV }
          const lz = contornoLienzos.current!
          if (video && video.videoWidth > 0 && dst) {
            const vw = video.videoWidth
            const vh = video.videoHeight
            for (const im of activos) {
              const p = (ph - im.t) / im.duracion
              const suav = (im.suavidad ?? 50) / 100
              if (im.tipo === 'lineas3d') {
                dibujarLineas3d(ctx, video, vw, vh, dst, im.color, im.intensidad, im.densidad ?? 55, suav, im.direccion ?? 'der', p, ph, lz, trans)
              } else if (im.tipo === 'rayosObjeto') {
                dibujarRayos(ctx, video, vw, vh, dst, im.color, im.intensidad, suav, p, ph, lz, trans)
              } else {
                dibujarContorno(ctx, video, vw, vh, dst, im.color, im.intensidad, suav, p, ph, lz, trans)
              }
            }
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
  }, [hayContorno])
}

export function useBlobsCanvas(hayManchas: boolean, manchasCanvasRef: RefObject<HTMLCanvasElement | null>) {
  // render del impacto de manchas: mientras un impacto de este tipo esté en su ventana, se pintan
  // los blobs del color elegido dentro del recuadro del lienzo, sobre su propio canvas. ese canvas
  // va con mix-blend-mode:difference (en el jsx), así los blobs invierten el color de lo que tienen
  // debajo. las manchas se mueven con el tiempo del cabezal, igual que en la exportación
  useEffect(() => {
    if (!hayManchas) {
      const c = manchasCanvasRef.current
      const ctx = c?.getContext('2d')
      if (c && ctx) ctx.clearRect(0, 0, c.width, c.height)
      return
    }
    let raf = 0
    let cancelado = false
    const render = () => {
      if (cancelado) return
      const canvas = manchasCanvasRef.current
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
        const activos = st.impactos.filter((i) => i.tipo === 'manchas' && ph >= i.t && ph < i.t + i.duracion)
        if (activos.length) {
          // las manchas se quedan dentro del recuadro del lienzo (no de las bandas del fondo)
          const rect = rectContenido(w, h, st.resolucion.ancho / st.resolucion.alto)
          for (const im of activos) {
            const p = (ph - im.t) / im.duracion
            const suav = (im.suavidad ?? 50) / 100
            dibujarManchas(ctx, rect.ox, rect.oy, rect.w, rect.h, im.color, im.intensidad, suav, p, ph)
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
  }, [hayManchas])
}
