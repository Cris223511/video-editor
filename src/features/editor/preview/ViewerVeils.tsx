// avisos y velos que van por encima de todo el lienzo. aquí caben el aviso de video no encontrado, el
// velo del impacto y el de una transición que abre o cierra un clip contra el fondo

import Icon from '../../../components/ui/Icon'
import { estadoImpactosEn } from '../../../lib/impactos/catalogo'

interface Props {
  activoFaltante: boolean
  imp: ReturnType<typeof estadoImpactosEn>
  veloTransOpacidad: number
  veloTransColor: string
}

export default function ViewerVeils({ activoFaltante, imp, veloTransOpacidad, veloTransColor }: Props) {
  return (
    <>
      {/* el video del clip visible ya no está en el equipo: en lugar de dejar el
          lienzo en negro (y llenar la consola de errores intentando cargarlo), se
          avisa claro de que hay que volver a importarlo */}
      {activoFaltante && (
        <div
          className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 px-6 text-center"
          style={{ background: 'rgb(9 14 24 / 0.82)' }}
        >
          <Icon name="alerta" size={30} className="text-amber-400" />
          <p className="text-sm font-semibold text-white">Video no encontrado</p>
          <p className="max-w-xs text-[12px] leading-relaxed text-white/70">
            El archivo se borró de tu equipo. Vuelve a importarlo desde el panel de medios para verlo.
          </p>
        </div>
      )}

      {/* velo del impacto (flash a negro, a blanco o de color) por encima de
          todo lo que se ve, incluidas las imágenes y textos de delante */}
      {imp.veloOpacidad > 0 && (
        <div
          className="pointer-events-none absolute inset-0 z-40"
          style={{ background: imp.veloColor, opacity: imp.veloOpacidad }}
        />
      )}

      {/* velo de una transición que abre o cierra un clip contra el fondo (fundido
          a negro o a blanco, flash): va por encima de TODO, así que tapa también la
          censura, el texto y las figuras, no solo el video */}
      {veloTransOpacidad > 0 && (
        <div
          className="pointer-events-none absolute inset-0 z-40"
          style={{ background: veloTransColor, opacity: veloTransOpacidad }}
        />
      )}
    </>
  )
}
