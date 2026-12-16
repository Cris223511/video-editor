// un elemento de video por clip, con su encuadre, recorte, filtros y opacidad ya resueltos. la
// reproducción y la sincronía los manejan los hooks por el mapa de refs, aquí solo se pintan

import { Fragment, RefObject } from 'react'
import { useProjectStore } from '../../../store/useProjectStore'
import { MediaAsset } from '../../../types/media'
import { encuadreDe, encuadreNeutro, factorLlenado } from '../../../lib/timeline/encuadre'
import { Clip } from '../../../types/timeline'
import { esTonoNeutro, filtroCss, hayEfectoFiltro } from '../../../lib/color/tono'
import { cssEfectos } from '../../../lib/efectos/catalogo'
import { paramsNB } from '../../../lib/efectos/nitidezBrillo'
import { paramsGoPro } from '../../../lib/efectos/goPro'
import { paramsCromatico } from '../../../lib/efectos/cromatico'
import { mezclarTono, mezclarEfectos, mixEntradaEfecto } from '../../../lib/color/mezcla'
import { estiloRecorte, cajaContain } from '../../../lib/layers/recorteMascara'
import { sufijoTransformCss } from '../../../lib/layers/transform'

interface Props {
  clipsOrdenados: Clip[]
  assetPorId: Map<string, MediaAsset>
  phVista: number
  activo: Clip | null
  conLienzo: boolean
  opacidadDe: (clip: Clip) => number
  resolucion: { ancho: number; alto: number }
  recortando: boolean
  clipSeleccionado: string | null
  videosRef: RefObject<Map<string, HTMLVideoElement>>
  urlRehecha: RefObject<Set<string>>
}

export default function ClipVideos({
  clipsOrdenados,
  assetPorId,
  phVista,
  activo,
  conLienzo,
  opacidadDe,
  resolucion,
  recortando,
  clipSeleccionado,
  videosRef,
  urlRehecha,
}: Props) {
  return (
    <>
      {clipsOrdenados.map((c) => {
        const asset = assetPorId.get(c.assetId)
        // aparición progresiva del color y los efectos, si el clip la lleva
        const mixEf = mixEntradaEfecto(c.inicio, c.transicionEfecto, phVista)
        const mezclaEfecto = {
          tono: mezclarTono(c.tono, mixEf),
          efectos: mezclarEfectos(c.efectos ?? [], mixEf),
          animando: !!c.transicionEfecto && mixEf < 1,
        }
        if (!asset || asset.faltante) return null
        // el encuadre se aplica como transformación del elemento: se
        // escala respecto al centro y luego se lleva a su posición, en
        // fracción del lienzo. coincide con lo que dibuja el compositor
        const enc = encuadreDe(c)
        // el reencuadre da el translate y la escala; el espejo se anexa
        // aparte, porque un clip solo volteado (sin mover ni escalar) tiene
        // el encuadre "neutro" y aun así debe voltearse
        const base = encuadreNeutro(enc)
          ? ''
          : `translate(${(enc.x - 0.5) * 100}%, ${(enc.y - 0.5) * 100}%) scale(${enc.escala})`
        const giro = sufijoTransformCss({
          rotacion: enc.rotacion,
          espejoH: enc.espejoH,
          espejoV: enc.espejoV,
        })
        // el video del visor se coloca con object-contain, que encaja sin
        // saber del giro. al girar el clip se le suma el mismo factor de llenado
        // que usa el compositor, para que ya girado cubra el lienzo sin esquinas
        // vacías. así el visor y la exportación muestran lo mismo
        const factorGiro = factorLlenado(asset.ancho, asset.alto, resolucion.ancho, resolucion.alto, enc.rotacion)
        const escalaGiro = factorGiro !== 1 ? ` scale(${factorGiro.toFixed(4)})` : ''
        const transform = `${base} ${giro}${escalaGiro}`.trim() || undefined
        // el recorte se aplica al propio elemento: el rectángulo con un
        // clip-path duro y el óvalo con una máscara radial que, difuminada,
        // deja el borde suave y transparente. la viñeta blanca opcional va
        // en una capa aparte encima, recortada por la misma silueta
        // mientras la herramienta de recortar está abierta sobre este clip,
        // el recorte duro no se aplica al video: se ve entero y la parte de
        // fuera la oscurece la sombra del overlay, para poder cuadrar viendo
        // lo que se descarta. pero si el recorte lleva borde difuminado o
        // viñeta, sí se aplica la máscara mientras se edita, porque solo así
        // se ve en vivo cómo va quedando ese difuminado al mover sus mandos
        const recorteSuave = !!(c.recorte && (c.recorte.difuminado ?? 0) > 0)
        const editandoRecorte =
          recortando &&
          clipSeleccionado === c.id &&
          !recorteSuave
        // el video se pinta con object-contain, así que si su proporción no
        // coincide con la del lienzo queda encajado con bandas. la máscara del
        // recorte tiene que caer sobre esa caja real del video (no sobre todo
        // el elemento), o el óvalo se deforma y asoma el borde duro como un corte
        const cajaVideo = cajaContain(asset.ancho, asset.alto, resolucion.ancho, resolucion.alto)
        const recEstilo = editandoRecorte
          ? { clipPath: undefined, maskImage: undefined, WebkitMaskImage: undefined }
          : estiloRecorte(c.recorte, cajaVideo)
        const clipPath = recEstilo.clipPath
        return (
          <Fragment key={c.id}>
          <video
            data-clip-id={c.id}
            ref={(el) => {
              if (el) videosRef.current.set(c.id, el)
              else videosRef.current.delete(c.id)
            }}
            src={asset.url}
            playsInline
            preload="auto"
            // si el cargador de preparación seguía encendido, se apaga en
            // cuanto el primer video tiene datos listos para mostrarse
            onLoadedData={() => {
              if (useProjectStore.getState().preparando)
                useProjectStore.setState({ preparando: false })
            }}
            // el blob del medio dejó de cargar (se revocó, o el navegador perdió
            // su copia del archivo). se comprueba si el archivo aún se puede leer:
            // si sí, se rehace la dirección una vez y el video se recupera solo; si
            // no, se marca faltante para mostrar "no encontrado" y que nada vuelva a
            // pedir ese blob roto en cada autoguardado, que es lo que llenaba la
            // consola de errores de red
            onError={() => {
              const pr = useProjectStore.getState()
              const a = pr.medios.find((m) => m.id === c.assetId)
              if (!a || a.faltante) return
              a.file
                .slice(0, 1)
                .arrayBuffer()
                .then(() => {
                  if (urlRehecha.current.has(a.id)) {
                    pr.marcarFaltante(a.id)
                    return
                  }
                  urlRehecha.current.add(a.id)
                  pr.refrescarUrl(a.id)
                })
                .catch(() => pr.marcarFaltante(a.id))
            }}
            className="absolute inset-0 h-full w-full object-contain"
            style={{
              // durante la transición por canvas se ocultan los videos del DOM y pinta
              // el lienzo; pero el clip activo se deja visible por DEBAJO para tapar el
              // instante en que el canvas todavía no dibujó su primer cuadro (si no, se
              // veía un parpadeo negro justo al empezar la transición)
              opacity: conLienzo ? (activo?.id === c.id ? 1 : 0) : opacidadDe(c),
              transform,
              transformOrigin: 'center',
              clipPath,
              maskImage: recEstilo.maskImage,
              WebkitMaskImage: recEstilo.WebkitMaskImage,
              // el filtro de color nunca se suaviza: al arrastrar un
              // deslizador de tono (exposición, contraste, temperatura...) o
              // regular un efecto, el cambio tiene que verse pegado al cursor,
              // no arrastrarse un tercio de segundo por detrás. el único
              // suavizado que queda es el del transform, y solo durante la
              // aparición progresiva del clip, que es una animación automática
              // suya. cuando el usuario mueve, gira o escala el elemento a mano
              // (desde el visor o desde un deslizador) responde uno a uno
              transition: mezclaEfecto.animando
                ? 'transform 320ms cubic-bezier(0.34, 1.2, 0.64, 1)'
                : undefined,
              filter: (() => {
                const partes: string[] = []
                // color y desenfoque de movimiento van juntos en el filtro
                // svg del clip; sin ellos no hace falta esa parte
                if (!esTonoNeutro(mezclaEfecto.tono) || hayEfectoFiltro(mezclaEfecto.efectos)) {
                  partes.push(filtroCss(mezclaEfecto.tono, `tono-${c.id}`, mezclaEfecto.efectos))
                }
                const css = cssEfectos(mezclaEfecto.efectos)
                if (css) partes.push(css)
                // la nitidez y el brillo se enganchan al final, en su propio
                // filtro, para que afilen y hagan resplandecer lo ya corregido
                if (paramsNB(mezclaEfecto.efectos)) partes.push(`url(#nb-${c.id})`)
                // la curvatura de lente va la última: dobla el resultado ya
                // corregido y afilado, como haría el cristal de la cámara
                if (paramsGoPro(mezclaEfecto.efectos)) partes.push(`url(#gopro-${c.id})`)
                // la aberración cromática cierra la cadena: corre los canales de color
                // sobre lo que ya salió de todo lo anterior
                if (paramsCromatico(mezclaEfecto.efectos)) partes.push(`url(#cromatico-${c.id})`)
                return partes.join(' ') || undefined
              })(),
            }}
          />
          </Fragment>
        )
      })}
    </>
  )
}
