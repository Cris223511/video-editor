// columna de herramientas de la demostración de montaje, pegada al borde como en
// la aplicación. se separó para dejar el componente principal solo con el reloj y
// el reparto de paneles.

import { HERRAMIENTAS, HERRAMIENTA_TEXTO } from './montageData'

export function MontageToolColumn({
  herramientaActiva,
  pulsandoTexto,
}: {
  herramientaActiva: number
  pulsandoTexto: boolean
}) {
  return (
    <div
      className="absolute bottom-[35%] left-[1.5%] top-[2%] flex w-[5%] flex-col items-center justify-start gap-[3%] rounded-lg py-[3%]"
      style={{ background: 'rgb(var(--border) / 0.09)' }}
    >
      {HERRAMIENTAS.map((Icono, i) => (
        <span
          key={i}
          className="grid aspect-square w-[62%] place-items-center rounded-md transition-all duration-300"
          style={{
            background: i === herramientaActiva ? 'rgb(var(--accent-boton))' : 'transparent',
            color: i === herramientaActiva ? '#fff' : 'rgb(var(--border) / 0.55)',
            // el instante del clic se marca con un anillo, el mismo recurso
            // que avisa de qué medio acaba de coger el cursor
            outline:
              pulsandoTexto && i === HERRAMIENTA_TEXTO.indice
                ? '2px solid rgb(var(--accent))'
                : 'none',
            outlineOffset: '1px',
            transform:
              pulsandoTexto && i === HERRAMIENTA_TEXTO.indice ? 'scale(1.15)' : 'scale(1)',
          }}
        >
          <Icono size={11} />
        </span>
      ))}
    </div>
  )
}
