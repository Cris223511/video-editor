// cursor de la demostración de montaje, con lo que lleva en la mano según el
// momento (el clip que arrastra, el tirador al estirar o el rótulo). se separó
// porque su estado visual depende de cuatro banderas del guion.

import { motion } from 'framer-motion'
import { MousePointer2, Type } from 'lucide-react'
import { CLIPS } from './montageData'

export function MontageCursor({
  cursor,
  arrastrando,
  estirando,
  llevandoRotulo,
  cogido,
}: {
  cursor: { x: number; y: number }
  arrastrando: boolean
  estirando: boolean
  llevandoRotulo: boolean
  cogido: (typeof CLIPS)[number]
}) {
  return (
    <span
      className="pointer-events-none absolute z-10"
      style={{
        left: `${cursor.x}%`,
        top: `${cursor.y}%`,
        transform: `translate(-4px, -2px) scale(${arrastrando || estirando || llevandoRotulo ? 0.92 : 1})`,
      }}
    >
      <MousePointer2
        size={19}
        className="text-brand drop-shadow"
        fill="currentColor"
        strokeWidth={1}
      />
      {arrastrando && (
        <span
          className="absolute left-4 top-3 h-4 w-7 rounded"
          style={{
            background: `linear-gradient(120deg, ${cogido.de}, ${cogido.a})`,
            opacity: 0.8,
          }}
        />
      )}
      {estirando && (
        <span className="absolute -left-1 top-4 text-[10px] font-bold text-brand">↔</span>
      )}
      {llevandoRotulo && (
        <motion.span
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 0.9, scale: 1 }}
          className="absolute left-4 top-3 flex items-center gap-1 rounded px-1 py-0.5"
          style={{ background: 'rgb(var(--accent) / 0.85)' }}
        >
          <Type size={8} className="shrink-0 text-white" />
          <span className="whitespace-nowrap text-[7px] font-medium text-white">Rótulo</span>
        </motion.span>
      )}
    </span>
  )
}
