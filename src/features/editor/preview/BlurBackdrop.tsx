// relleno borroso de las bandas del lienzo, hecho con el propio video ampliado. vive aparte del
// envoltorio del impacto para que un golpe no lo sacuda ni lo difumine

import { RefObject } from 'react'
import { MediaAsset } from '../../../types/media'
import { Clip } from '../../../types/timeline'
import { CruceCentrado } from '../../../lib/transiciones/pintar'

interface Props {
  fondo: string
  clipsOrdenados: Clip[]
  assetPorId: Map<string, MediaAsset>
  activo: Clip | null
  cruce: CruceCentrado | null
  fondosRef: RefObject<Map<string, HTMLVideoElement>>
  desenfoqueFondo: number
  fondoGiro: number
  resolucion: { ancho: number; alto: number }
}

// capa del relleno borroso de las bandas, aparte del resto. queda fuera del envoltorio del impacto
// para que un golpe no la sacuda ni la difumine. el overflow oculto recorta su ampliación, igual
// que hace la exportación
export default function BlurBackdrop({
  fondo,
  clipsOrdenados,
  assetPorId,
  activo,
  cruce,
  fondosRef,
  desenfoqueFondo,
  fondoGiro,
  resolucion,
}: Props) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* relleno de las bandas con el propio video, ampliado y borroso,
          para que un video apaisado en un lienzo vertical no deje dos
          franjas planas. va el primero, así queda por debajo del video
          real que se pinta encima; no lleva z negativo porque eso lo
          hundía por detrás del fondo del lienzo y no se veía. no suena,
          que el sonido lo lleva el video de delante */}
      {fondo === 'desenfoque' &&
        clipsOrdenados.map((c) => {
          const asset = assetPorId.get(c.assetId)
          if (!asset || asset.faltante) return null
          // se ve solo el fondo del clip activo; los demás quedan cargados y a
          // opacidad cero, de modo que al pasar al siguiente ya tiene su fotograma
          // listo y no aparece el negro del lienzo entre un clip y otro
          const esActivo = !!activo && activo.id === c.id
          return (
            <video
              key={`fondo-${c.id}`}
              ref={(el) => {
                if (el) fondosRef.current.set(c.id, el)
                else fondosRef.current.delete(c.id)
              }}
              src={asset.url}
              muted
              playsInline
              preload="auto"
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={{
                filter: `blur(${Math.round(desenfoqueFondo * 0.6)}px) brightness(0.72)`,
                // giro del fondo en pasos de 90°. al girar un cuarto de vuelta hay
                // que ampliar más para que el relleno siga cubriendo todo el lienzo
                transform: `scale(${(1.12 * (fondoGiro % 180 === 90 ? Math.max(resolucion.ancho / resolucion.alto, resolucion.alto / resolucion.ancho) : 1)).toFixed(3)})${fondoGiro ? ` rotate(${fondoGiro}deg)` : ''}`,
                // durante un cruce centrado, el fondo del que entra se funde igual
                // que su video y el del que sale se queda entero, para que las
                // bandas crucen a la par que la imagen
                opacity: cruce && cruce.entra.id === c.id ? cruce.p : cruce && cruce.sale.id === c.id ? 1 : esActivo ? 1 : 0,
              }}
            />
          )
        })}
    </div>
  )
}
