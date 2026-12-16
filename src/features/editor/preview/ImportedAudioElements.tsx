// elementos de sonido de los audios importados. no se ven, solo suenan sincronizados con el
// cabezal desde su hook

import { RefObject } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { MediaAsset } from '../../../types/media'

interface Props {
  audios: ReturnType<typeof useEditorStore.getState>['audios']
  assetPorId: Map<string, MediaAsset>
  audiosRef: RefObject<Map<string, HTMLAudioElement>>
}

export default function ImportedAudioElements({ audios, assetPorId, audiosRef }: Props) {
  return (
    <>
      {/* elementos de sonido de los audios importados. no se ven; solo
          suenan, sincronizados con el cabezal por el efecto de arriba */}
      {audios.map((a) => {
        const asset = assetPorId.get(a.assetId)
        if (!asset || asset.faltante) return null
        return (
          <audio
            key={a.id}
            ref={(el) => {
              if (el) audiosRef.current.set(a.id, el)
              else audiosRef.current.delete(a.id)
            }}
            src={asset.url}
            preload="auto"
          />
        )
      })}
    </>
  )
}
