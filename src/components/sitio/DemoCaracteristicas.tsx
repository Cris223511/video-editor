import { ReactNode, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView } from 'framer-motion'
import { Pause, Play } from 'lucide-react'
import Tooltip from '../ui/Tooltip'
import { AZUL } from './demos/sceneStyles'
import { CICLO, PERIODO, SALIDA, ACCION } from './demos/sceneTiming'
import { suave } from './demos/sceneMath'
import { EscenaRecorte } from './demos/TrimScene'
import { EscenaCensura } from './demos/CensorScene'
import { EscenaTexto } from './demos/TextScene'
import { EscenaVelocidad } from './demos/SpeedScene'
import { EscenaLienzo } from './demos/CanvasScene'
import { EscenaAudio } from './demos/AudioScene'
import { EscenaAtajos } from './demos/ShortcutsScene'

export interface Caracteristica {
  id: string
  icono: ReactNode
  titulo: string
  texto: string
}

// el reparto de escenas y el reloj viven en este archivo. cada escena y sus datos
// están en src/components/sitio/demos, junto a los tiempos y ayudantes comunes.

function Escena({ id, t }: { id: string; t: number }) {
  // el reposo del final se resuelve aquí y no dentro de cada escena. pasado
  // ACCION el reloj que ven las escenas deja de avanzar, así que todas se quedan
  // congeladas en su último fotograma. lo único que sigue corriendo es el
  // desvanecido de cierre, que en los últimos instantes vacía el lienzo de la
  // escena de texto para que la vuelta arranque igual que la primera vez
  const a = Math.min(t, ACCION)
  const cierre = t > CICLO - SALIDA ? 1 - suave((t - (CICLO - SALIDA)) / SALIDA) : 1

  if (id === 'censura') return <EscenaCensura t={a} />
  if (id === 'texto') return <EscenaTexto t={a} salida={cierre} />
  if (id === 'velocidad') return <EscenaVelocidad t={a} />
  if (id === 'lienzo') return <EscenaLienzo t={a} />
  if (id === 'audio') return <EscenaAudio t={a} />
  if (id === 'atajos') return <EscenaAtajos t={a} />
  return <EscenaRecorte t={a} />
}

// lista de características a la izquierda y, a la derecha, una demostración
// animada de la que esté elegida. antes era una rejilla de tarjetas con una foto
// fija al lado, que no contaba nada de lo que hace el editor
export default function DemoCaracteristicas({ items }: { items: Caracteristica[] }) {
  const caja = useRef<HTMLDivElement>(null)
  const visible = useInView(caja, { amount: 0.25 })
  const [activo, setActivo] = useState(items[0].id)
  const [auto, setAuto] = useState(true)
  const [t, setT] = useState(0)
  const reloj = useRef(0)

  // al cambiar de característica la demostración se ve desde el principio
  useEffect(() => {
    reloj.current = 0
    setT(0)
  }, [activo])

  // el estado del pase se lee desde una referencia porque el bucle de dibujo lo
  // consulta en cada fotograma. teniéndolo como dependencia habría que rehacer el
  // bucle entero cada vez que se pausa, y el reloj daría un tirón
  const pasando = useRef(auto)
  useEffect(() => {
    pasando.current = auto
  }, [auto])

  // el reloj solo corre con la pieza a la vista. antes había dos tiempos por su
  // cuenta, el de la animación y un temporizador aparte que cambiaba de pestaña,
  // así que el salto caía en cualquier punto de la escena, casi nunca al final.
  // ahora manda uno solo. cuando la vuelta se completa, o se pasa a la siguiente
  // característica o se repite esta misma si el pase está detenido
  useEffect(() => {
    if (!visible) return
    let raf = 0
    let anterior = performance.now()
    const paso = (ahora: number) => {
      const avance = reloj.current + (ahora - anterior) / 1000
      anterior = ahora

      if (avance >= PERIODO) {
        // el reloj se pone a cero aquí mismo y no se espera al efecto del cambio
        // de característica, porque si no los fotogramas de en medio volverían a ver la
        // vuelta cumplida y adelantarían varias pestañas de golpe
        reloj.current = 0
        setT(0)
        if (pasando.current) {
          setActivo((a) => {
            const i = items.findIndex((x) => x.id === a)
            return items[(i + 1) % items.length].id
          })
        }
      } else {
        reloj.current = avance
        setT(avance)
      }
      raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [visible, items])

  const actual = items.find((x) => x.id === activo) ?? items[0]

  const etiquetaPase = auto ? 'Pausar el pase automático' : 'Reanudar el pase automático'

  const elegir = (id: string) => {
    setAuto(false)
    setActivo(id)
  }

  // el solape desapareció porque producía imagen doble en lugar de un enlace suave

  return (
    <div ref={caja}>
      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        {/* la lista se desplaza en horizontal en móvil y se apila en pantalla
            grande, donde hay sitio para el texto de la elegida */}
        <div className="flex gap-2 overflow-x-auto pb-2 lg:h-full lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
          {items.map((it) => {
            const es = it.id === activo
            return (
              <button
                key={it.id}
                onClick={() => elegir(it.id)}
                aria-pressed={es}
                // las filas que no están elegidas reaccionan al pasar el cursor.
                // el fondo se insinúa, el icono se tiñe y la fila sube un pelo, para
                // que se note que se puede elegir. la elegida ya tiene su propio
                // realce, así que ahí el hover no añade nada
                className={[
                  'grupo-item relative shrink-0 rounded-2xl px-4 py-3 text-left transition-all duration-200 lg:w-full lg:shrink',
                  es ? '' : 'hover:-translate-y-0.5',
                ].join(' ')}
                style={{
                  background: es ? 'rgb(var(--surface))' : 'transparent',
                  border: `1px solid rgb(var(--border) / ${es ? '0.14' : '0'})`,
                  boxShadow: es ? '0 8px 24px rgb(21 52 102 / 0.1)' : 'none',
                }}
              >
                {/* la marca azul del borde se enciende en la fila elegida y
                    nada más. antes era un único elemento compartido con layoutId
                    que viajaba de una fila a otra, y como la fila activa crece
                    para dejar sitio a su texto, la marca cambiaba de alto durante
                    el viaje: se veía estirarse y encogerse en diagonal. apareciendo
                    en su sitio no hay deformación que disimular */}
                {es && (
                  <motion.span
                    key={it.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="absolute left-0 top-3 bottom-3 hidden w-[3px] rounded-full lg:block"
                    style={{ background: 'rgb(var(--accent))' }}
                  />
                )}
                <span className="flex items-center gap-3">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white shadow-sm"
                    style={{
                      background: es ? AZUL : 'rgb(var(--border) / 0.22)',
                    }}
                  >
                    {it.icono}
                  </span>
                  <span
                    className="whitespace-nowrap text-sm font-semibold lg:whitespace-normal"
                    style={{ color: es ? 'var(--text)' : 'var(--muted)' }}
                  >
                    {it.titulo}
                  </span>
                </span>

                {/* el texto solo se despliega en la elegida, porque siete párrafos a la
                    vez era justo lo que hacía sosa la sección */}
                <AnimatePresence initial={false}>
                  {es && (
                    <motion.span
                      key="texto"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      className="hidden overflow-hidden lg:block"
                    >
                      {/* el texto va pegado a su título. con más aire en medio, la
                          descripción parecía de otra herramienta y no de la de
                          arriba */}
                      <span className="mt-0.5 block pl-12 text-sm leading-relaxed text-(--muted)">
                        {it.texto}
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            )
          })}
        </div>

        {/* la escena estira hasta el fondo de la fila, que es lo que deja las dos
            columnas terminando a la misma altura */}
        <div className="flex flex-col lg:h-full">
          <div
            className="relative aspect-16/10 w-full overflow-hidden rounded-2xl p-3 shadow-lg sm:aspect-[16/9] sm:p-4 lg:aspect-auto lg:min-h-[22rem] lg:flex-1"
            style={{
              background: 'rgb(var(--surface))',
              border: '1px solid rgb(var(--border) / 0.1)',
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={actual.id}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-3 overflow-hidden rounded-xl sm:inset-4"
                style={{ background: 'rgb(var(--border) / 0.06)' }}
              >
                <div className="absolute inset-0">
                  <Escena id={actual.id} t={t} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* en móvil el texto no cabe en la lista, así que se lee bajo la escena */}
          <p className="mt-3 text-sm leading-relaxed text-(--muted) lg:hidden">
            {actual.texto}
          </p>

          <div className="mt-3 flex justify-end">
            {/* el texto sobraba, ya que el icono dice si se detiene o se reanuda, y
                lo que decía sigue estando para quien navega con lector o deja el
                cursor encima */}
            <Tooltip texto={etiquetaPase}>
              <button
                type="button"
                onClick={() => setAuto((a) => !a)}
                aria-label={etiquetaPase}
                className="interactivo grid h-9 w-9 place-items-center rounded-full"
                style={{
                  background: 'rgb(var(--surface))',
                  border: '1px solid rgb(var(--border) / 0.14)',
                  color: 'var(--muted)',
                }}
              >
                {auto ? <Pause size={16} /> : <Play size={16} />}
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  )
}
