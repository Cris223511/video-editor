import { RefObject } from 'react'
import Icon from '../../../components/ui/Icon'
import { useProjectStore } from '../../../store/useProjectStore'
import { FilaInfo } from './ExportControls'
import { PASOS_EXPORT } from './exportHelpers'

interface Props {
  titulo: string
  formato: string
  formatoTexto: string
  cajaVista: RefObject<HTMLDivElement | null>
  ancho: number
  alto: number
  calidad: number
  fps: number
  progreso: number
  barraMostrada: number
  idxPaso: number
  detalle: string
  cuadrosTotales: number
  pesoParcial: string
  restante: string
  onCancelar: () => void
}

// lo que se ve mientras se exporta: el nombre del archivo, la vista del cuadro en curso con su barra, los
// pasos del proceso con sus datos en vivo y el botón para cancelar
export default function ExportRunning({
  titulo,
  formato,
  formatoTexto,
  cajaVista,
  ancho,
  alto,
  calidad,
  fps,
  progreso,
  barraMostrada,
  idxPaso,
  detalle,
  cuadrosTotales,
  pesoParcial,
  restante,
  onCancelar,
}: Props) {
  return (
      <>
        {/* nombre del archivo, editable mientras se exporta. es el mismo título del proyecto:
            lo que se escriba aquí lo renombra en vivo, y al terminar la descarga usa el último
            valor. lleva SIEMPRE un borde y un fondo tenues para que se lea de una que es un campo
            editable (sin ellos, en reposo parecía solo texto suelto), y se marca más al pasar el
            cursor o enfocarlo. el ".mp4" (o ".webm") va FUERA del campo, para dejar claro qué se le
            concatena */}
        <div className="mb-4">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
            Nombre del archivo
          </span>
          <div className="flex items-center gap-2">
            <input
              value={titulo}
              onChange={(e) => useProjectStore.setState({ titulo: e.target.value })}
              placeholder="Nombre del video"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-lg border border-[rgb(var(--border)/0.28)] bg-[rgb(var(--border)/0.04)] px-3 py-2 text-sm font-medium outline-none transition-colors duration-150 hover:border-[rgb(var(--border)/0.5)] hover:bg-[rgb(var(--border)/0.07)] focus:border-brand focus:bg-[rgb(var(--border)/0.09)]"
            />
            <span className="shrink-0 text-sm font-semibold text-(--muted)">
              .{formato}
            </span>
          </div>
        </div>

        <div className="mb-4 flex flex-col gap-4 sm:flex-row">
          {/* izquierda: la vista previa (el lienzo donde se dibuja cada cuadro) y la barra */}
          <div className="sm:flex-1">
            <div
              ref={cajaVista}
              className="mx-auto flex items-center justify-center overflow-hidden rounded-xl bg-black"
              style={{ height: '30vh', minHeight: '9rem', aspectRatio: `${ancho} / ${alto}`, maxWidth: '100%' }}
            />
            {/* el título de abajo dice el PASO en curso (Leyendo el video, Decodificando…), no un
                genérico "Exportando", y la barra avanza con el total; así se ve en todo momento
                qué se está haciendo y cuánto falta */}
            <p className="mb-2 mt-3 text-sm font-medium">
              {progreso >= 1 ? 'Listo' : `${PASOS_EXPORT[idxPaso]?.etiqueta ?? 'Exportando'}…`}{' '}
              {progreso < 1 && (
                <span className="text-(--muted)">{Math.round(barraMostrada * 100)}%</span>
              )}
            </p>
            <div className="h-3 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
              <div
                className="relative h-full min-w-[0.75rem] rounded-full"
                style={{
                  width: `${Math.max(0, Math.min(1, barraMostrada)) * 100}%`,
                  backgroundImage: 'linear-gradient(90deg, #1861ff, #4b83ff)',
                }}
              >
                <span
                  className="absolute inset-0 rounded-full opacity-60"
                  style={{
                    backgroundImage: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)',
                    backgroundSize: '40% 100%',
                    backgroundRepeat: 'no-repeat',
                    animation: 'export-shine 1.4s linear infinite',
                  }}
                />
              </div>
            </div>
          </div>

          {/* derecha: los pasos del proceso, marcando check el hecho, un girito el que va y
              apagado lo que falta. así se entiende qué hace por dentro (leer, decodificar y
              codificar, mezclar audio, empaquetar), no solo un porcentaje suelto */}
          <div
            className="flex shrink-0 flex-col rounded-xl p-3.5 sm:w-80"
            style={{ background: 'rgb(var(--border) / 0.06)' }}
          >
            <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
              Proceso
            </h3>
            <ol className="flex flex-col gap-2.5">
              {PASOS_EXPORT.map((paso, i) => {
                const hecho = progreso >= 1 || i < idxPaso
                const activo = progreso < 1 && i === idxPaso
                return (
                  <li key={paso.id} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center">
                      {hecho ? (
                        <Icon name="check" size={15} className="text-emerald-500" />
                      ) : activo ? (
                        <span
                          className="block h-3.5 w-3.5 rounded-full border-2 border-brand border-t-transparent"
                          style={{ animation: 'export-spin 0.7s linear infinite' }}
                        />
                      ) : (
                        <span className="block h-1.5 w-1.5 rounded-full bg-(--muted) opacity-40" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={[
                          'block text-[12.5px] leading-tight',
                          hecho || activo ? 'font-medium text-(--text)' : 'text-(--muted)',
                        ].join(' ')}
                      >
                        {paso.etiqueta}
                      </span>
                      {/* bajo el paso en curso se muestra el dato en vivo: el segundo y el cuadro */}
                      {activo && detalle && (
                        <span className="mt-0.5 block truncate text-[11px] text-(--muted)">
                          {detalle}
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>

            {/* ficha de datos reales del archivo que se está armando, para que la columna diga
                algo más que los pasos: resolución, calidad, ritmo, formato y por qué cuadro va */}
            <div
              className="mt-4 flex flex-col gap-1.5 border-t pt-3 text-[11.5px]"
              style={{ borderColor: 'rgb(var(--border) / 0.12)' }}
            >
              <FilaInfo etiqueta="Resolución" valor={`${ancho} × ${alto}`} />
              <FilaInfo etiqueta="Calidad" valor={`${calidad}p`} />
              <FilaInfo etiqueta="Ritmo" valor={`${fps} fps`} />
              <FilaInfo etiqueta="Formato" valor={formatoTexto} />
              <FilaInfo
                etiqueta="Fotograma"
                valor={`${Math.min(cuadrosTotales, Math.round(progreso * cuadrosTotales))} / ${cuadrosTotales}`}
              />
              <FilaInfo etiqueta="Tamaño" valor={pesoParcial} />
              <FilaInfo etiqueta="Falta" valor={restante} />
            </div>
            {/* aviso para no perder el progreso: si se minimiza o se cambia de pestaña, el
                navegador frena esta pestaña en segundo plano y la exportación se ralentiza o se
                para hasta volver a ella. mejor dejarla a la vista */}
            <p className="mt-3 text-[11px] leading-relaxed text-(--muted)">
              Conviene dejar esta pestaña abierta y a la vista mientras se exporta. Si la minimizas o cambias de pestaña, el navegador puede frenarla y la exportación tardar más.
            </p>
          </div>
        </div>

        <style>{`
          @keyframes export-shine { 0% { background-position: -40% 0; } 100% { background-position: 140% 0; } }
          @keyframes export-spin { to { transform: rotate(360deg); } }
        `}</style>
        {/* el "Cancelar" va en rojo sólido, igual que el botón de peligro de los modales de
            confirmación (mismo fondo de alerta, texto blanco, mismo tamaño), alineado a la derecha */}
        <div className="flex justify-end">
          <button
            onClick={onCancelar}
            className="rounded-lg px-4 py-2 text-[13px] font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
            style={{ background: 'rgb(var(--alerta))' }}
          >
            Cancelar
          </button>
        </div>
      </>
    
  )
}
