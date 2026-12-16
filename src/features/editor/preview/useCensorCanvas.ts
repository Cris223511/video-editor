// dibuja la censura de las capas sobre el video activo. va en un lienzo propio y solo toca la región
// de cada máscara, por eso se puede mover con soltura y se separa del resto del render

import { RefObject, useEffect } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { clipEnTiempo, duracionProyecto, resolverSolapes } from '../../../lib/timeline/clips'
import { encuadreDe, rectClip } from '../../../lib/timeline/encuadre'
import { rectContenido } from '../../../lib/layers/rect'
import { posicionCapa } from '../../../lib/layers/motion'
import { CapaCensura } from '../../../types/layers'
import { Encuadre } from '../../../types/timeline'

export function useCensorCanvas(
  hayCensura: boolean,
  censuraCanvasRef: RefObject<HTMLCanvasElement | null>,
  videosRef: RefObject<Map<string, HTMLVideoElement>>,
) {
  // render de la censura: por fotograma se muestrea solo la región de cada
  // máscara del video activo y se le aplica pixelado o desenfoque. al tocar
  // únicamente esas zonas, el navegador lo mueve con soltura
  useEffect(() => {
    if (!hayCensura) {
      const c = censuraCanvasRef.current
      const ctx = c?.getContext('2d')
      if (c && ctx) ctx.clearRect(0, 0, c.width, c.height)
      return
    }
    let raf = 0
    let cancelado = false
    const off = document.createElement('canvas')
    const offCtx = off.getContext('2d')

    const dibujarUna = (
      ctx: CanvasRenderingContext2D,
      video: HTMLVideoElement,
      rect: { w: number; h: number; ox: number; oy: number },
      c: CapaCensura,
      ph: number,
      colorFondo: string,
      enc: Encuadre,
    ) => {
      const pos = posicionCapa(c, ph)
      const vw = video.videoWidth
      const vh = video.videoHeight
      // el rectángulo donde de verdad se dibuja el video dentro del lienzo (con su
      // encuadre y el encaje "contener"), en píxeles del lienzo. de aquí sale cuántos
      // píxeles de video hay por cada píxel de pantalla y dónde arranca el video, para
      // que la censura muestree la zona correcta sin ampliarla
      const vr = rectClip(vw, vh, rect.w, rect.h, enc)
      const escX = vw / vr.dw
      const escY = vh / vr.dh
      // origen del video en pantalla, contando el desplazamiento del área de contenido
      const oxV = rect.ox + vr.dx
      const oyV = rect.oy + vr.dy

      // se arma la figura de la máscara y se calcula su caja envolvente
      let dx = 0
      let dy = 0
      let w = 0
      let h = 0
      ctx.save()
      ctx.beginPath()
      if (c.forma === 'pincel') {
        const radio = c.grosorPincel * rect.h
        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity
        for (const trazo of c.trazos) {
          for (const p of trazo) {
            const px = rect.ox + (pos.x + p.x) * rect.w
            const py = rect.oy + (pos.y + p.y) * rect.h
            ctx.moveTo(px + radio, py)
            ctx.arc(px, py, radio, 0, Math.PI * 2)
            if (px - radio < minX) minX = px - radio
            if (py - radio < minY) minY = py - radio
            if (px + radio > maxX) maxX = px + radio
            if (py + radio > maxY) maxY = py + radio
          }
        }
        if (!isFinite(minX)) {
          ctx.restore()
          return
        }
        dx = minX
        dy = minY
        w = maxX - minX
        h = maxY - minY
      } else {
        w = c.anchoRel * rect.w
        h = c.altoRel * rect.h
        const cx = rect.ox + pos.x * rect.w
        const cy = rect.oy + pos.y * rect.h
        dx = cx - w / 2
        dy = cy - h / 2
        if (c.forma === 'circulo') ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2)
        else if (c.forma === 'redondeado') ctx.roundRect(dx, dy, w, h, Math.min(w, h) * 0.2)
        else ctx.rect(dx, dy, w, h)
      }
      ctx.clip()

      if (c.efecto === 'transparente') {
        ctx.fillStyle = colorFondo
        ctx.fillRect(dx, dy, w, h)
      } else if (c.efecto === 'difuminar') {
        const m = c.intensidad
        ctx.filter = `blur(${Math.max(1, c.intensidad * 0.5)}px)`
        ctx.drawImage(
          video,
          (dx - oxV - m) * escX,
          (dy - oyV - m) * escY,
          (w + 2 * m) * escX,
          (h + 2 * m) * escY,
          dx - m,
          dy - m,
          w + 2 * m,
          h + 2 * m,
        )
        ctx.filter = 'none'
      } else if (offCtx) {
        const bloque = Math.max(3, c.intensidad)
        const pw = Math.max(1, Math.round(w / bloque))
        const phx = Math.max(1, Math.round(h / bloque))
        off.width = pw
        off.height = phx
        offCtx.imageSmoothingEnabled = false
        offCtx.drawImage(
          video,
          (dx - oxV) * escX,
          (dy - oyV) * escY,
          w * escX,
          h * escY,
          0,
          0,
          pw,
          phx,
        )
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(off, 0, 0, pw, phx, dx, dy, w, h)
        ctx.imageSmoothingEnabled = true
      }
      ctx.restore()
    }

    // se recuerda lo último dibujado para no repetir el trabajo caro (muestrear el
    // video y aplicar pixelado o desenfoque) cuando nada ha cambiado
    let firmaPrev = ''
    let capasPrev: unknown = null
    const render = () => {
      if (cancelado) return
      const canvas = censuraCanvasRef.current
      const stage = canvas?.parentElement
      const ctx = canvas?.getContext('2d')
      if (canvas && stage && ctx) {
        const dpr = window.devicePixelRatio || 1
        const w = stage.clientWidth
        const h = stage.clientHeight

        const st = useEditorStore.getState()
        const ordenados = resolverSolapes(st.pista.clips).sort((a, b) => a.inicio - b.inicio)
        // se usa el mismo recorte del tiempo que el video (total - 0.001): así en el último
        // instante exacto la censura sigue mostrándose sobre el último fotograma en vez de
        // desaparecer, igual que el clip. antes leía el cabezal crudo y en el final se perdía
        const totalCap = duracionProyecto(ordenados, st.capas, st.audios, st.audioRegiones)
        const ph = totalCap > 0 ? Math.min(st.playhead, Math.max(0, totalCap - 0.001)) : st.playhead
        const ocultasSt = new Set<number>()
        st.pistasMeta.forEach((m, i) => {
          if (m.oculta) ocultasSt.add(i)
        })
        const activoClip = clipEnTiempo(ordenados, ph, ocultasSt)
        const video = activoClip ? videosRef.current.get(activoClip.id) : null

        // la censura sigue la misma opacidad que el video: si el clip está en un fundido
        // (de entrada o de salida) o lo tapa una transición, el propio <video> ya se
        // atenúa o desaparece, y la mancha de censura tiene que atenuarse igual leyendo
        // ese valor. antes se quedaba flotando a plena opacidad sobre un cuadro que ya
        // casi no se veía. se aplica siempre, incluso cuando el contenido no se redibuja,
        // porque en un fundido la opacidad cambia aunque el fotograma sea el mismo
        const opv = video ? parseFloat(video.style.opacity || '1') : 1
        canvas.style.opacity = Number.isFinite(opv) ? String(opv) : '1'

        // en reproducción se redibuja siempre, porque el fotograma del video cambia.
        // en pausa solo se rehace si algo se movió: el cabezal, el fotograma, las
        // capas o el tamaño del lienzo. así una censura quieta no quema gpu sin
        // parar, que es lo que pasaba antes al dejar el editor detenido.
        // el estado del video (readyState y ancho) entra en la firma a propósito: al
        // recargar la página el primer fotograma se dibuja con el video todavía sin
        // cargar, así que la censura no se pintaba; sin este dato la firma no cambiaba
        // al terminar de cargar el video y la censura quedaba invisible hasta moverla
        const firma = [
          ph,
          video ? Math.round(video.currentTime * 1000) : -1,
          video ? video.readyState : -1,
          video ? video.videoWidth : -1,
          w,
          h,
          dpr,
        ].join('|')
        if (!st.reproduciendo && firma === firmaPrev && st.capas === capasPrev) {
          raf = requestAnimationFrame(render)
          return
        }
        firmaPrev = firma
        capasPrev = st.capas

        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr)
          canvas.height = Math.round(h * dpr)
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, w, h)

        const rect = rectContenido(w, h, st.resolucion.ancho / st.resolucion.alto)
        if (video && video.videoWidth > 0 && activoClip) {
          // el video no llena siempre el lienzo: uno vertical en un lienzo apaisado
          // entra con bandas a los lados, y el encuadre puede moverlo y escalarlo. la
          // censura necesita ese rectángulo real para muestrear justo lo que se ve
          // debajo, en su sitio y a su tamaño, y no una zona más ancha que salía ampliada
          const enc = encuadreDe(activoClip)
          for (const capa of st.capas) {
            if (capa.tipo !== 'censura') continue
            if (ph < capa.inicio || ph >= capa.inicio + capa.duracion) continue
            dibujarUna(ctx, video, rect, capa, ph, st.colorFondo, enc)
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
  }, [hayCensura])
}
