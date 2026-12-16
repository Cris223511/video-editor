// línea de tiempo de la demostración de montaje, con las pistas de clips, la de
// rótulos y el cabezal. va aparte porque lleva sus propias animaciones de
// entrada por clip y el cabezal que cruza la pista de punta a punta.

import { motion } from 'framer-motion'
import { Type } from 'lucide-react'
import { CLIPS } from './montageData'

// línea de tiempo, cruzando de lado a lado por debajo de todo
export function MontageTimeline({
  t,
  anchoPrimero,
  reproduciendo,
  enPantalla,
  conRotulo,
  avance,
}: {
  t: number
  anchoPrimero: number
  reproduciendo: boolean
  enPantalla: number
  conRotulo: boolean
  avance: number
}) {
  return (
    <div
      className="absolute inset-x-[1.5%] bottom-[2%] top-[67%] rounded-lg p-[1.2%]"
      style={{ background: 'rgb(var(--border) / 0.09)' }}
    >
      <div className="relative flex h-full flex-col justify-center gap-[3%]">
        {[0, 1].map((pista) => (
          <div
            key={pista}
            className="relative h-[30%] rounded-md"
            style={{ background: 'rgb(var(--border) / 0.1)' }}
          >
            {CLIPS.filter((c) => c.pista === pista).map((c, i) => (
              <motion.span
                key={i}
                className="absolute top-0 h-full overflow-hidden rounded-md"
                style={{
                  left: `${c.izq}%`,
                  width: `${c === CLIPS[0] ? anchoPrimero : c.ancho}%`,
                  background: `linear-gradient(120deg, ${c.de}, ${c.a})`,
                  // el clip que suena se resalta mientras el cabezal lo cruza
                  outline:
                    reproduciendo && c === CLIPS[enPantalla]
                      ? '2px solid rgb(var(--accent))'
                      : 'none',
                }}
                animate={{ opacity: t > c.entra ? 1 : 0, scaleX: t > c.entra ? 1 : 0.4 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="flex h-full">
                  {Array.from({ length: 10 }, (_, k) => (
                    <span
                      key={k}
                      className="h-full flex-1"
                      style={{ background: k % 2 ? 'rgb(255 255 255 / 0.1)' : 'transparent' }}
                    />
                  ))}
                </span>
              </motion.span>
            ))}
          </div>
        ))}

        {/* pista de rótulos, que se enciende al añadir el texto */}
        <div
          className="relative h-[22%] rounded-md transition-opacity duration-500"
          style={{
            background: 'rgb(var(--border) / 0.1)',
            opacity: conRotulo ? 1 : 0.35,
          }}
        >
          {conRotulo && (
            <motion.span
              initial={{ opacity: 0, scaleX: 0.4 }}
              animate={{ opacity: 1, scaleX: 1 }}
              className="absolute top-0 flex h-full items-center gap-1 rounded-md px-1.5"
              style={{ left: '30%', width: '34%', background: 'rgb(var(--accent) / 0.85)' }}
            >
              <Type size={9} className="shrink-0 text-white" />
              <span className="truncate text-[8px] font-medium text-white">Rótulo</span>
            </motion.span>
          )}
        </div>

        {/* el cabezal cruza la pista de punta a punta. antes se plantaba
            sobre el 94% y parecía frenarse antes de terminar. ahora arranca
            pegado al borde izquierdo y llega hasta el final de la línea */}
        <span
          className="pointer-events-none absolute inset-y-0 w-px bg-brand"
          style={{ left: `${avance * 99 + 0.5}%`, opacity: reproduciendo ? 1 : 0.25 }}
        >
          <span className="absolute left-[-5px] top-[-2px] h-2 w-3 rounded-sm bg-brand" />
        </span>
      </div>
    </div>
  )
}
