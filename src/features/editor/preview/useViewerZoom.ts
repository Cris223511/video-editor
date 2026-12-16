// acercamiento manual del visor y su interacción: zoom con rueda y pellizco anclado al cursor, modo
// mover o editar con la tecla V, paneo del encuadre y recuadro de selección múltiple. todo eso es
// estado de la vista y nada tiene que ver con la reproducción, por eso va separado

import { MouseEvent as ReactMouseEvent, RefObject, useEffect, useRef, useState } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'

export function useViewerZoom(visorRef: RefObject<HTMLDivElement | null>, lienzoRect: { w: number; h: number }) {
  const limpiarSeleccion = useEditorStore((s) => s.limpiarSeleccion)
  const seleccionarCapa = useEditorStore((s) => s.seleccionarCapa)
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
  return { zoomVisor, setZoomVisor, modoVisor, setModoVisor, marquee, iniciarMarquee, pellizco }
}
