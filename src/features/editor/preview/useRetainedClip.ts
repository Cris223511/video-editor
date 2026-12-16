// retención del clip visible mientras el nuevo todavía no tiene fotograma, para no mostrar negro.
// solo actúa en pausa, y devuelve el id del clip que de verdad se pinta opaco

import { RefObject, useEffect, useState } from 'react'
import { Clip } from '../../../types/timeline'
import { CruceCentrado } from '../../../lib/transiciones/pintar'

  // id del clip cuyo video ya tiene un fotograma decodificado y se puede mostrar sin riesgo
  // de negro. al pausar en la junta o al arrastrar el cabezal a otro punto, el video del clip
  // nuevo hace un seek a su recorte; mientras decodifica, algunos navegadores (chrome con
  // decodificación por hardware) pintan ese cuadro en NEGRO en vez de conservar el último. para
  // evitar ese parpadeo se mantiene visible el clip anterior hasta que el nuevo confirma cuadro.
  // OJO: esto SOLO se hace en pausa. durante la reproducción manda la fluidez: retener el cuadro
  // anterior mientras el nuevo hace un seek lento congelaba la imagen un momento en la junta, y
  // ahí el clip que entra ya viene pre-posicionado por el bucle de reproducción, así que aparece
  // a tiempo sin necesidad de retención
export function useRetainedClip({
  activo,
  phVista,
  cruce,
  reproduciendo,
  videosRef,
  clipsOrdenados,
}: {
  activo: Clip | null
  phVista: number
  cruce: CruceCentrado | null
  reproduciendo: boolean
  videosRef: RefObject<Map<string, HTMLVideoElement>>
  clipsOrdenados: Clip[]
}): string | null {
  const [clipListoId, setClipListoId] = useState<string | null>(null)
  useEffect(() => {
    // reproduciendo o sin clip: no se retiene nada, el activo se muestra de una vez
    if (!activo || reproduciendo) {
      setClipListoId(activo ? activo.id : null)
      return
    }
    // en un cruce, sus opacidades las maneja el cruce, pero OJO con qué clip se marca como "listo":
    // con el solape, el clip ACTIVO es el que SALE (queda debajo) y el que se ve por encima es el que
    // ENTRA. si se marcara el activo (el que sale), al pasar el final del cruce el visor lo retendría
    // un instante mientras el que entra confirma su cuadro, y aparecía un mini-fragmento del primer
    // clip. se marca el que ENTRA, que es el que se ve arriba y quedará activo al cerrar el cruce
    if (cruce) {
      setClipListoId(cruce.entra.id)
      return
    }
    const v = videosRef.current.get(activo.id)
    // sin elemento todavía, o con un cuadro ya listo y sin seek en curso, se muestra de una vez
    if (!v || (v.readyState >= 2 && !v.seeking)) {
      setClipListoId(activo.id)
      return
    }
    // aún decodificando: se avanza al clip nuevo recién cuando su video tiene cuadro
    const marcar = () => {
      if (v.readyState >= 2 && !v.seeking) setClipListoId(activo.id)
    }
    v.addEventListener('seeked', marcar)
    v.addEventListener('loadeddata', marcar)
    v.addEventListener('canplay', marcar)
    return () => {
      v.removeEventListener('seeked', marcar)
      v.removeEventListener('loadeddata', marcar)
      v.removeEventListener('canplay', marcar)
    }
  }, [activo?.id, phVista, cruce, reproduciendo])

  // clip que de verdad se pinta opaco en un corte seco: normalmente el activo, pero si estando
  // en pausa su video todavía no tiene cuadro se sigue enseñando el anterior (clipListoId) para
  // no dejar un negro. solo fuera de un cruce, en pausa, y con el clip retenido aún existente
  const idMostrado =
    !cruce &&
    !reproduciendo &&
    activo &&
    clipListoId &&
    clipListoId !== activo.id &&
    clipsOrdenados.some((c) => c.id === clipListoId)
      ? clipListoId
      : activo?.id ?? null
  return idMostrado
}
