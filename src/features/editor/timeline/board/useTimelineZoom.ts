// zoom de la línea de tiempo con la rueda y con los botones. junta el congelado momentáneo de las
// animaciones de posición (que ambos necesitan) y el listener de la rueda, que va a mano porque
// tiene que ser no pasivo
import { RefObject, useCallback, useEffect, useRef } from 'react'
import { useEditorStore } from '../../../../store/useEditorStore'

export function useTimelineZoom(
  scrollRef: RefObject<HTMLDivElement | null>,
  contenidoRef: RefObject<HTMLDivElement | null>,
) {
  const setCongelarLayout = useEditorStore((s) => s.setCongelarLayout)

  // temporizador para reactivar las animaciones de posición un instante después de
  // la última rueda de zoom, de modo que un gesto continuo no las vuelva a encender
  const zoomFreno = useRef<number | null>(null)
  // apaga las animaciones de posición durante un instante: el zoom cambia la escala de
  // golpe, y con las animaciones encendidas los bloques se deslizan a su nuevo sitio en
  // vez de quedar clavados, que se ve mal. sirve tanto para la rueda como para los
  // botones de acercar y alejar
  const congelarLayoutUnInstante = useCallback(() => {
    setCongelarLayout(true)
    if (zoomFreno.current) clearTimeout(zoomFreno.current)
    zoomFreno.current = window.setTimeout(() => setCongelarLayout(false), 180)
  }, [setCongelarLayout])

  // zoom con la rueda mientras se mantiene control, con el cursor sobre la línea
  // de tiempo. el listener se pone a mano y no como propiedad de react porque
  // hace falta declararlo como no pasivo: de lo contrario el navegador ignora la
  // cancelación y la página acaba desplazándose además de acercarse
  useEffect(() => {
    const cont = scrollRef.current
    if (!cont) return

    function alGirar(e: WheelEvent) {
      // la rueda sola sube y baja por los niveles, sin tocar el recorrido a lo
      // ancho. para moverse en el tiempo está la barra de abajo, que se arrastra
      // con el cursor. el control es lo único que cambia el gesto, y lo dedica al
      // acercamiento
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const zona = contenidoRef.current
      if (!zona) return
      // distancia en píxeles desde el borde izquierdo de las filas hasta el
      // cursor. como el rect ya trae aplicado el desplazamiento, no hace falta
      // sumar scrollLeft aparte
      const d = e.clientX - zona.getBoundingClientRect().left
      const st = useEditorStore.getState()
      const pxAntes = st.pxPorSegundo
      // el zoom cambia la escala de golpe, no es un desplazamiento: si las animaciones
      // de posición siguen encendidas, cada paso de rueda hace que los bloques se
      // deslicen hacia su nuevo sitio y, al acercar o alejar rápido, se cruzan entre sí
      // y parece que se reordenan. se congelan mientras dura el gesto y se reactivan un
      // instante después de la última rueda, para que la escala se aplique clavada
      congelarLayoutUnInstante()
      st.aplicarZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15)
      const pxDespues = useEditorStore.getState().pxPorSegundo
      // se conserva bajo el cursor el mismo instante: al crecer la escala, el
      // punto que estaba a d píxeles pasa a estar a d·(nueva/vieja), y el scroll
      // compensa esa diferencia para que el zoom tire hacia donde se mira
      cont!.scrollLeft += d * (pxDespues / pxAntes - 1)
    }

    cont.addEventListener('wheel', alGirar, { passive: false })
    return () => cont.removeEventListener('wheel', alGirar)
  }, [congelarLayoutUnInstante])

  return congelarLayoutUnInstante
}
