// visor grande de la demostración de montaje, con el fotograma, el rótulo y la
// barra de reproducción. se separó porque es el bloque más vistoso y el único
// que cambia de color según el clip que cruza el cabezal.

import { motion } from 'framer-motion'
import { CLIPS } from './montageData'

// visor, que ocupa todo el resto de la franja superior, que es lo que la
// pieza quiere enseñar
export function MontageViewer({
  clip,
  conRotulo,
  avance,
  reproduciendo,
}: {
  clip: (typeof CLIPS)[number]
  conRotulo: boolean
  avance: number
  reproduciendo: boolean
}) {
  return (
    <div
      className="absolute bottom-[35%] left-[29%] right-[1.5%] top-[2%] overflow-hidden rounded-lg shadow-lg"
      style={{ background: '#0b1424' }}
    >
      {/* el fotograma va centrado en 16/9, con el negro alrededor igual que
          en un visor real */}
      <div className="absolute inset-x-0 top-0 grid h-[86%] place-items-center">
        <div className="relative h-full overflow-hidden" style={{ aspectRatio: '16 / 9' }}>
          <div
            className="absolute inset-0 transition-all duration-700"
            style={{ background: `linear-gradient(160deg, ${clip.de}, ${clip.a})` }}
          />
          <span
            className="absolute inset-x-0 bottom-0 h-[38%]"
            style={{ background: 'rgb(6 12 24 / 0.55)' }}
          />
          {/* dos montañas y un sol, que dan escala y hacen legible el encuadre */}
          <span
            className="absolute bottom-[32%] left-[12%] h-0 w-0"
            style={{
              borderLeft: '26px solid transparent',
              borderRight: '26px solid transparent',
              borderBottom: '34px solid rgb(6 12 24 / 0.45)',
            }}
          />
          <span
            className="absolute bottom-[32%] left-[38%] h-0 w-0"
            style={{
              borderLeft: '38px solid transparent',
              borderRight: '38px solid transparent',
              borderBottom: '50px solid rgb(6 12 24 / 0.6)',
            }}
          />
          <span
            className="absolute right-[18%] top-[14%] h-5 w-5 rounded-full"
            style={{ background: 'rgb(255 255 255 / 0.75)' }}
          />

          {conRotulo && (
            <motion.span
              // cae desde arriba, que era por donde venía colgando del
              // cursor, en vez de aparecer sin más
              initial={{ opacity: 0, y: -10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-x-4 bottom-3 rounded px-2 py-1 text-center text-[11px] font-bold text-white sm:text-sm"
              style={{ background: 'rgb(6 12 24 / 0.6)' }}
            >
              Amanecer en la sierra
            </motion.span>
          )}

          <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[9px] text-white/90">
            00:0{Math.floor(avance * 9)}:{String(Math.floor(avance * 240) % 60).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* barra de reproducción del visor, que avanza con el cabezal */}
      <div className="absolute inset-x-[4%] bottom-[4%] flex items-center gap-2">
        <span
          className="h-0 w-0 shrink-0"
          style={{
            borderTop: '4px solid transparent',
            borderBottom: '4px solid transparent',
            borderLeft: `6px solid ${reproduciendo ? 'rgb(255 255 255 / 0.85)' : 'rgb(255 255 255 / 0.35)'}`,
          }}
        />
        <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/15">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-white/70"
            style={{ width: `${avance * 100}%` }}
          />
        </span>
      </div>
    </div>
  )
}
