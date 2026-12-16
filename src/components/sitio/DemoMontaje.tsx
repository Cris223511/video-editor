import { useEffect, useRef, useState } from 'react'
import { useInView } from 'framer-motion'
import { CLIPS, HERRAMIENTA_TEXTO } from './demos/montageData'
import { posicion } from './demos/montageRoute'
import { ACCION, GUION, RETORNO, RITMO, TOTAL } from './demos/montageTiming'
import { MontageCursor } from './demos/MontageCursor'
import { MontageMediaPanel } from './demos/MontageMediaPanel'
import { MontageTimeline } from './demos/MontageTimeline'
import { MontageToolColumn } from './demos/MontageToolColumn'
import { MontageViewer } from './demos/MontageViewer'

// montaje completo reproducido con la misma disposición que tiene la aplicación,
// con herramientas en columna, panel de medios al lado, visor grande arriba y la
// línea de tiempo cruzando abajo. antes las piezas flotaban sueltas y sobraba
// espacio por el centro. los paneles, los datos y el guion del cursor viven en
// src/components/sitio/demos y aquí quedan el reloj y el reparto
export default function DemoMontaje() {
  const caja = useRef<HTMLDivElement>(null)
  const visible = useInView(caja, { amount: 0.3 })
  const [bruto, setBruto] = useState(0)

  useEffect(() => {
    if (!visible) return
    let raf = 0
    const inicio = performance.now()
    const paso = () => {
      // el tiempo real se divide por RITMO antes de entrar en el ciclo. el reloj
      // interno sigue recorriendo de 0 a TOTAL, así que el guion y el recorrido
      // del cursor cuadran igual, pero cada vuelta tarda más en pantalla. es la
      // forma de ralentizarlo sin recolocar cada tiempo a mano
      const t = (performance.now() - inicio) / 1000 / RITMO
      setBruto(t % TOTAL)
      raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [visible])

  // pasada ACCION el reloj de la escena se planta en su fotograma final. el
  // montaje se queda quieto, terminado y a la vista, hasta que la vuelta empieza
  const t = Math.min(bruto, ACCION)

  const cursor = posicion(t)
  const pasoActual = GUION.find((g) => bruto < g.hasta) ?? GUION[GUION.length - 1]
  const arrastrando = (t > 0.96 && t < 1.86) || (t > 2.66 && t < 3.66) || (t > 4.83 && t < 5.68)
  // mientras el puntero está posado sobre una cajita se marca cuál, para que el
  // medio se ilumine y se entienda que lo acaba de coger
  const medioTocado = t > 0.5 && t < 1.0 ? 0 : t > 2.26 && t < 2.7 ? 1 : t > 4.43 && t < 4.88 ? 2 : -1
  const estirando = t > 6.13 && t < 7.03
  // el rótulo ya no se materializa solo. el cursor va a la columna, se posa
  // sobre el botón de texto igual que se posa sobre un medio, y lo que sale de
  // ese clic viaja colgado del puntero hasta soltarse encima del plano
  const pulsandoTexto = t > 8.28 && t < 8.78
  const llevandoRotulo = t > 8.73 && t < 9.88
  const conRotulo = t > 9.88
  const reproduciendo = t > 9.88

  // el primer clip se alarga mientras el cursor tira de su borde derecho
  const estirado = t < 6.13 ? 0 : t > 7.03 ? 1 : (t - 6.13) / 0.9
  const anchoPrimero = CLIPS[0].ancho + estirado * 8

  const avance = reproduciendo ? (t - 9.88) / (ACCION - 9.88) : 0
  // qué clip se ve según dónde esté el cabezal
  const enPantalla = avance < 0.45 ? 0 : avance < 0.75 ? 1 : 2
  const clip = CLIPS[enPantalla]
  // de qué medio va colgado el puntero. los cortes son los mismos instantes en
  // los que cada clip aterriza en la pista, si no el color que se lleva en la
  // mano deja de coincidir con el que acaba de coger
  const cogido = CLIPS[t < CLIPS[0].entra ? 0 : t < CLIPS[1].entra ? 1 : 2]

  // la herramienta encendida acompaña al paso, con el puntero al mover y el
  // tirador al estirar. la de texto se prende en cuanto el cursor llega a su
  // botón y sigue encendida mientras el rótulo está en el aire, como haría el editor
  const herramientaActiva = estirando
    ? 1
    : t > 8.28 && t < 10.6
      ? HERRAMIENTA_TEXTO.indice
      : 0

  // el enlace entre la última vuelta y la siguiente. en lugar de cortar en seco
  // cuando el reloj vuelve a cero, los últimos y los primeros instantes se
  // atenúan con una curva suave, así el ojo lee un fundido y no un salto. el cursor
  // acaba a un palmo de donde arrancó, y ese trecho lo recorre con la capa casi
  // apagada, así que no se ve saltar
  const margen = Math.min(bruto, TOTAL - bruto) / RETORNO
  const f = Math.min(1, Math.max(0, margen))
  const opacidadEscena = 0.1 + 0.9 * (f * f * (3 - 2 * f))

  return (
    <div
      ref={caja}
      className="relative overflow-hidden rounded-3xl p-4 shadow-lg sm:p-6"
      style={{
        background: 'rgb(var(--surface))',
        border: '1px solid rgb(var(--border) / 0.1)',
      }}
    >
      <div
        className="relative aspect-16/10 w-full overflow-hidden rounded-2xl sm:aspect-[16/9]"
        style={{ background: 'rgb(var(--border) / 0.05)' }}
      >
        {/* todo el montaje vive dentro de esta capa, que es la que se funde al
            cerrar el bucle sin arrastrar consigo el fondo del recuadro */}
        <div className="absolute inset-0" style={{ opacity: opacidadEscena }}>
          {/* columna de herramientas, pegada al borde como en la aplicación */}
          <MontageToolColumn herramientaActiva={herramientaActiva} pulsandoTexto={pulsandoTexto} />

          <MontageMediaPanel t={t} medioTocado={medioTocado} />

          <MontageViewer
            clip={clip}
            conRotulo={conRotulo}
            avance={avance}
            reproduciendo={reproduciendo}
          />

          <MontageTimeline
            t={t}
            anchoPrimero={anchoPrimero}
            reproduciendo={reproduciendo}
            enPantalla={enPantalla}
            conRotulo={conRotulo}
            avance={avance}
          />

          {/* cursor, con lo que lleva en la mano según el momento */}
          <MontageCursor
            cursor={cursor}
            arrastrando={arrastrando}
            estirando={estirando}
            llevandoRotulo={llevandoRotulo}
            cogido={cogido}
          />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <span className="flex gap-1">
          {GUION.map((g) => (
            <span
              key={g.texto}
              className="h-1 rounded-full transition-all duration-300"
              style={{
                width: g === pasoActual ? 22 : 7,
                background: g === pasoActual ? 'rgb(var(--accent))' : 'rgb(var(--border) / 0.22)',
              }}
            />
          ))}
        </span>
        <p className="text-sm font-medium text-(--muted)">{pasoActual.texto}</p>
      </div>
    </div>
  )
}
