// los dos botones discretos de la esquina del clip (propiedades y silencio). son controles
// pequeños con su propia lógica de visibilidad, así que viven aparte del bloque
import { Info, Volume2, VolumeX } from 'lucide-react'
import { Clip } from '../../../../types/timeline'
import { useEditorStore } from '../../../../store/useEditorStore'
import Tooltip from '../../../../components/ui/Tooltip'

interface Props {
  clip: Clip
  seleccionado: boolean
  verPropiedades: boolean
  onVerPropiedades: () => void
}

export default function ClipActionButtons({ clip, seleccionado, verPropiedades, onVerPropiedades }: Props) {
  const alternarSilencioClip = useEditorStore((s) => s.alternarSilencioClip)

  return (
    <>
      {/* botón discreto para abrir las propiedades del clip. va al inicio del
          bloque, arriba a la izquierda, y solo asoma al pasar el cursor o cuando
          el clip está seleccionado, para no tapar la tira. lleva su propio
          stopPropagation en el mousedown y en el click, así que ni arranca el
          arrastre del cuerpo ni interfiere con los tiradores de recorte. el
          tooltip explica qué hace sin necesidad de abrirlo */}
      <Tooltip texto="Ver propiedades del clip">
        <button
          type="button"
          aria-label="Ver propiedades del clip"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            onVerPropiedades()
          }}
          className={[
            'absolute left-1 top-1 z-30 grid h-5 w-5 place-items-center rounded-md bg-black/60 text-white transition-opacity duration-200 hover:bg-black/80',
            verPropiedades || seleccionado ? 'opacity-100' : 'opacity-0 group-hover/bloque:opacity-100',
          ].join(' ')}
        >
          <Info size={12} />
        </button>
      </Tooltip>

      {/* silencio del propio clip, pegado al botón de propiedades. si su audio ya
          se separó a la pista de sonido el clip queda mudo por otro motivo, así que
          el botón se muestra apagado y no deja liarla volviendo a darle sonido */}
      <Tooltip texto={clip.mudo ? 'Su audio está en la pista de sonido' : clip.silenciado ? 'Quitar el silencio' : 'Silenciar este video'}>
        <button
          type="button"
          aria-label={clip.silenciado ? 'Quitar el silencio del clip' : 'Silenciar el clip'}
          disabled={clip.mudo}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            alternarSilencioClip(clip.id)
          }}
          className={[
            'absolute left-7 top-1 z-30 grid h-5 w-5 place-items-center rounded-md transition-opacity duration-200',
            clip.mudo || clip.silenciado
              ? 'bg-black/75 text-white/90'
              : 'bg-black/60 text-white hover:bg-black/80',
            clip.mudo ? 'cursor-default' : '',
            verPropiedades || seleccionado || clip.silenciado || clip.mudo
              ? 'opacity-100'
              : 'opacity-0 group-hover/bloque:opacity-100',
          ].join(' ')}
        >
          {clip.mudo || clip.silenciado ? <VolumeX size={12} /> : <Volume2 size={12} />}
        </button>
      </Tooltip>
    </>
  )
}
