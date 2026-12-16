// mide el área disponible para dibujar el marco del lienzo con su proporción. escucha tanto el
// observador de tamaño como el resize de la ventana, porque el zoom del navegador no siempre dispara el primero

import { RefObject, useEffect } from 'react'

export function useMeasureArea(
  areaRef: RefObject<HTMLDivElement | null>,
  setAreaTam: (t: { w: number; h: number }) => void,
  clipsLength: number,
  hayCapas: boolean,
) {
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
  }, [clipsLength, hayCapas])
}
