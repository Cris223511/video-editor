import AyudaExport from '../ExportHelp'
import { Deslizador } from '../../../components/ui/Controls'

// fila de dato con etiqueta a la izquierda y valor a la derecha, la misma
// disposición ordenada que usa la ficha de un medio
export function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div
      className="flex items-baseline justify-between gap-4 py-2"
      style={{ borderBottom: '1px solid rgb(var(--border) / 0.08)' }}
    >
      <dt className="shrink-0 text-[13px] text-(--muted)">{nombre}</dt>
      <dd className="min-w-0 truncate text-right text-[13px] font-medium">{valor}</dd>
    </div>
  )
}

// fila compacta etiqueta-valor para la ficha de datos del panel de proceso
export function FilaInfo({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-(--muted)">{etiqueta}</span>
      <span className="truncate text-right font-medium tabular-nums text-(--text)">{valor}</span>
    </div>
  )
}

// una mejora regulable (nitidez, ruido, grano): etiqueta con su ayuda, el valor a la derecha y un
// deslizador de 0 a 100. en 0 muestra "Desactivada" para dejar claro que no aplica nada
export function SliderMejora({
  label,
  ayuda,
  valor,
  onChange,
}: {
  label: string
  ayuda: string
  valor: number
  onChange: (v: number) => void
}) {
  return (
    <div className="mb-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-(--muted)">
          {label}
          <AyudaExport texto={ayuda} />
        </span>
        <span className="text-[13px] font-semibold tabular-nums">
          {valor === 0 ? 'Desactivada' : `${valor}%`}
        </span>
      </div>
      <Deslizador valor={valor} min={0} max={100} paso={5} onChange={onChange} />
    </div>
  )
}

// una mejora de encender o apagar (desentrelazar, mejorar webcam): etiqueta con su ayuda y un
// interruptor deslizante que se pinta de color de marca cuando está activo
export function ToggleMejora({
  label,
  ayuda,
  activo,
  onToggle,
}: {
  label: string
  ayuda: string
  activo: boolean
  onToggle: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-[13px] font-medium text-(--muted)">
        {label}
        <AyudaExport texto={ayuda} />
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        onClick={onToggle}
        className="relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200"
        style={{ background: activo ? '#1861ff' : 'rgb(var(--border) / 0.35)' }}
      >
        <span
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all duration-200"
          style={{ left: activo ? '1.125rem' : '0.125rem' }}
        />
      </button>
    </div>
  )
}
