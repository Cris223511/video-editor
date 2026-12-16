// panel de ajustes y medios de la demostración de montaje. va aparte porque son
// casi cien líneas de maquetación en porcentajes que no dependen del resto de la
// escena, salvo por el medio que el cursor acaba de coger.

import { AJUSTES, ATAJOS_AJUSTE, CLIPS } from './montageData'

// panel de medios. cada bloque va posicionado en porcentaje del propio
// panel, igual que el resto de la pieza, para que las coordenadas de
// MEDIOS y RUTA se puedan calcular con la misma regla en vez de
// depender de cómo reparta el espacio un flex. los ajustes quedan
// arriba con aire entre el rótulo y cada barra, y las tres cajitas de
// medios bajan apiladas a todo lo ancho, del mismo tamaño entre sí,
// hasta llenar el panel sin dejar hueco al final
export function MontageMediaPanel({ t, medioTocado }: { t: number; medioTocado: number }) {
  return (
    <div
      className="absolute bottom-[35%] left-[8%] top-[2%] w-[19%] overflow-hidden rounded-lg"
      style={{ background: 'rgb(var(--border) / 0.09)' }}
    >
      <p
        className="absolute inset-x-[10%] text-[7px] font-bold uppercase tracking-wider sm:text-[8px]"
        style={{ top: '4%', color: 'var(--muted)' }}
      >
        Ajustes
      </p>
      {AJUSTES.map((a, i) => (
        <span
          key={a.nombre}
          className="absolute inset-x-[10%] flex items-center gap-1.5"
          // el reparto va desde justo debajo del rótulo hasta poco antes de
          // los atajos, con la misma distancia entre una barra y la siguiente
          style={{ top: `${12 + i * 6.2}%` }}
        >
          <span
            className="w-[42%] shrink-0 truncate text-[6px] sm:text-[7px]"
            style={{ color: 'var(--muted)' }}
          >
            {a.nombre}
          </span>
          <span
            className="relative h-[3px] flex-1 rounded-full"
            style={{ background: 'rgb(var(--border) / 0.22)' }}
          >
            <span
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${a.valor}%`, background: 'rgb(var(--accent) / 0.7)' }}
            />
          </span>
        </span>
      ))}

      <span className="absolute inset-x-[10%] flex gap-1" style={{ top: '43%' }}>
        {ATAJOS_AJUSTE.map((a) => (
          <span
            key={a.nombre}
            className="flex-1 truncate rounded px-1 py-[2px] text-center text-[5px] font-semibold sm:text-[6px]"
            style={{
              background: a.activo ? 'rgb(var(--accent) / 0.18)' : 'rgb(var(--border) / 0.12)',
              color: a.activo ? 'rgb(var(--accent))' : 'var(--muted)',
            }}
          >
            {a.nombre}
          </span>
        ))}
      </span>

      <p
        className="absolute inset-x-[10%] text-[7px] font-bold uppercase tracking-wider sm:text-[8px]"
        style={{ top: '50%', color: 'var(--muted)' }}
      >
        Medios
      </p>
      {CLIPS.map((c, i) => (
        <span
          key={i}
          className="absolute inset-x-[8%] flex flex-col gap-0.5 rounded-md p-1 transition-all duration-300"
          style={{
            // las tres cajitas miden lo mismo y guardan la misma separación,
            // así el panel se ve parejo. los topes y la altura coinciden con
            // el centro que se usó para calcular MEDIOS, con la caja 1 de 58% a
            // 70%, la 2 de 72.5% a 84.5% y la 3 de 87% a 99% del panel
            top: `${[58, 72.5, 87][i]}%`,
            height: '12%',
            background:
              medioTocado === i ? 'rgb(var(--accent) / 0.18)' : 'rgb(var(--border) / 0.12)',
            outline: medioTocado === i ? '1px solid rgb(var(--accent))' : 'none',
            opacity: t > c.entra ? 0.3 : 1,
          }}
        >
          <span
            className="w-full flex-1 rounded"
            style={{ background: `linear-gradient(120deg, ${c.de}, ${c.a})` }}
          />
          <span
            className="truncate text-[6px] leading-tight sm:text-[7px]"
            style={{ color: 'var(--muted)' }}
          >
            {c.nombre}
          </span>
        </span>
      ))}
    </div>
  )
}
