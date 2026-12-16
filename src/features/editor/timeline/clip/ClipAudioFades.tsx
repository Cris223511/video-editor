// cuñas de fundido del sonido del clip (entrada y salida). se separan del bloque porque comparten
// los mismos callbacks de selección y ajuste, y dejarlos aquí evita repetirlos dentro del dibujo
import { Clip } from '../../../../types/timeline'
import { useEditorStore } from '../../../../store/useEditorStore'
import FundidoAudioBlock from '../FundidoAudioBlock'

interface Props {
  clip: Clip
  pxPorSegundo: number
}

export default function ClipAudioFades({ clip, pxPorSegundo }: Props) {
  const seleccionar = useEditorStore((s) => s.seleccionar)
  const setFundido = useEditorStore((s) => s.setFundido)
  const setCategoriaClip = useEditorStore((s) => s.setCategoriaClip)

  return (
    <>
      {/* fundidos del SONIDO del clip, como cuñas verdes en la franja de abajo (verde = sonido, para
          no confundir con el azul de las transiciones de imagen). solo si el clip conserva su audio:
          con el sonido separado (mudo) el video ya no suena, así que no tiene fundido que ajustar */}
      {!clip.mudo && (
        <>
          <FundidoAudioBlock
            pxPorSegundo={pxPorSegundo}
            lado="entrada"
            duracion={clip.duracion}
            fundidoEntrada={clip.fundidoEntrada}
            fundidoSalida={clip.fundidoSalida}
            onSetFundido={(l, s) => setFundido(clip.id, l, s)}
            onSetAmbos={(s) => {
              setFundido(clip.id, 'entrada', s)
              setFundido(clip.id, 'salida', s)
            }}
            onSeleccionar={() => {
              seleccionar(clip.id)
              setCategoriaClip('audio')
            }}
          />
          <FundidoAudioBlock
            pxPorSegundo={pxPorSegundo}
            lado="salida"
            duracion={clip.duracion}
            fundidoEntrada={clip.fundidoEntrada}
            fundidoSalida={clip.fundidoSalida}
            onSetFundido={(l, s) => setFundido(clip.id, l, s)}
            onSetAmbos={(s) => {
              setFundido(clip.id, 'entrada', s)
              setFundido(clip.id, 'salida', s)
            }}
            onSeleccionar={() => {
              seleccionar(clip.id)
              setCategoriaClip('audio')
            }}
          />
        </>
      )}
    </>
  )
}
