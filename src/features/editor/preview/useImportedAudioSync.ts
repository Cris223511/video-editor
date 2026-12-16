// sincroniza los audios importados con el cabezal: suenan mientras el cabezal cae en su tramo y
// callan fuera de él. no depende del grafo de los videos, así que va en su propio hook

import { RefObject, useEffect } from 'react'
import { useEditorStore } from '../../../store/useEditorStore'
import { fundidoAudioEn } from '../../../lib/audio/ganancia'

export function useImportedAudioSync({
  audios,
  audiosRef,
  playhead,
  reproduciendo,
  volumenGlobal,
  volumenPreview,
}: {
  audios: ReturnType<typeof useEditorStore.getState>['audios']
  audiosRef: RefObject<Map<string, HTMLAudioElement>>
  playhead: number
  reproduciendo: boolean
  volumenGlobal: number
  volumenPreview: number
}) {
  // los audios importados siguen al cabezal: cada uno suena mientras el cabezal
  // cae en su tramo, colocado en el segundo de su fuente que le toca, y calla
  // fuera de él. el volumen combina el del clip con el general del proyecto. se
  // resincroniza en cada cambio de cabezal, que durante la reproducción llega
  // fotograma a fotograma
  useEffect(() => {
    audios.forEach((a) => {
      const el = audiosRef.current.get(a.id)
      if (!el) return
      const dentro = playhead >= a.inicio && playhead < a.inicio + a.duracion
      // el fundido del audio se aplica sobre su volumen, igual que en la exportación
      el.volume = Math.max(
        0,
        Math.min(
          1,
          a.volumen *
            volumenGlobal *
            volumenPreview *
            fundidoAudioEn(playhead, a.inicio, a.duracion, a.fundidoEntrada, a.fundidoSalida),
        ),
      )
      if (!dentro) {
        if (!el.paused) el.pause()
        return
      }
      const objetivo = a.recorteInicio + (playhead - a.inicio)
      if (reproduciendo) {
        if (Math.abs(el.currentTime - objetivo) > 0.25) el.currentTime = objetivo
        if (el.paused) el.play().catch(() => {})
      } else {
        if (Math.abs(el.currentTime - objetivo) > 0.05) {
          try {
            el.currentTime = objetivo
          } catch {
            // sin metadatos todavía, se ignora
          }
        }
        if (!el.paused) el.pause()
      }
    })
  }, [playhead, reproduciendo, audios, volumenGlobal, volumenPreview])
}
