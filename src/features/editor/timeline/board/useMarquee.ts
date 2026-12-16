// recuadro de selección múltiple sobre la línea de tiempo. nace al arrastrar desde una zona libre y
// marca en vivo los bloques que toca. se separa porque es un gesto completo con su propio cálculo
// de intersecciones sobre el dom
import { RefObject, useState } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'

export function useMarquee(contenidoRef: RefObject<HTMLDivElement | null>) {
  const limpiarSeleccion = useEditorStore((s) => s.limpiarSeleccion)
  const marcarBloques = useEditorStore((s) => s.marcarBloques)

  // recuadro de selección múltiple: se dibuja al arrastrar desde una zona vacía de
  // la línea de tiempo y, al soltar, marca todos los bloques que toca. es el mismo
  // gesto que el marquee del visor, pero aquí opera sobre los bloques de tiempo
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null)

  // arrastrar desde una zona vacía de la línea de tiempo dibuja un recuadro y, al
  // soltar, marca todos los bloques que toca. un clic seco (sin arrastrar) suelta
  // la selección, como antes. los clips, capas, audios y franjas cortan la
  // propagación en su propio mousedown, así que este gesto solo nace en zona libre
  function iniciarMarquee(e: React.PointerEvent) {
    if (e.button !== 0) return
    const cont = contenidoRef.current
    if (!cont) return
    const r = cont.getBoundingClientRect()
    const x0 = e.clientX
    const y0 = e.clientY
    let movido = false
    // los bloques que cruza el recuadro ahora mismo, según sus dos esquinas en
    // pantalla. se usa tanto en vivo (mientras se arrastra) como al soltar
    const bloquesEn = (ex: number, ey: number): string[] => {
      const mx0 = Math.min(x0, ex)
      const my0 = Math.min(y0, ey)
      const mx1 = Math.max(x0, ex)
      const my1 = Math.max(y0, ey)
      const ids: string[] = []
      cont.querySelectorAll('[data-bloque-id]').forEach((el) => {
        const b = el.getBoundingClientRect()
        const cruza = !(b.right < mx0 || b.left > mx1 || b.bottom < my0 || b.top > my1)
        const id = (el as HTMLElement).getAttribute('data-bloque-id')
        if (cruza && id && !ids.includes(id)) ids.push(id)
      })
      return ids
    }
    const mover = (ev: globalThis.PointerEvent) => {
      if (Math.abs(ev.clientX - x0) > 3 || Math.abs(ev.clientY - y0) > 3) movido = true
      setMarquee({
        x: Math.min(x0, ev.clientX) - r.left,
        y: Math.min(y0, ev.clientY) - r.top,
        w: Math.abs(ev.clientX - x0),
        h: Math.abs(ev.clientY - y0),
      })
      // el sombreado tiene que verse mientras se arrastra, no solo al soltar: apenas
      // el recuadro toca un bloque ya queda marcado, y si se sale del recuadro se
      // desmarca. así el usuario ve en vivo qué va a seleccionar
      if (movido) marcarBloques(bloquesEn(ev.clientX, ev.clientY))
    }
    const soltar = (ev: globalThis.PointerEvent) => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
      setMarquee(null)
      if (!movido) {
        limpiarSeleccion()
        return
      }
      const ids = bloquesEn(ev.clientX, ev.clientY)
      if (ids.length) marcarBloques(ids)
      else limpiarSeleccion()
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  return { marquee, iniciarMarquee }
}
