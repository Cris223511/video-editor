// definiciones de los filtros svg de cada clip (tono, nitidez y brillo, curvatura de lente y
// aberración cromática). los videos y el lienzo de transiciones los enlazan por su id

import { createElement, Fragment, ReactElement } from 'react'
import { Clip } from '../../../types/timeline'
import { matrizTono, usaMatriz, usaNitidez, nodosNitidez, tablasColor, hayEfectoFiltro, stdDeviationsDesenfoque } from '../../../lib/color/tono'
import { paramsNB, nodosFiltroNB, NodoFiltro } from '../../../lib/efectos/nitidezBrillo'
import { paramsGoPro, nodosFiltroGoPro } from '../../../lib/efectos/goPro'
import { paramsCromatico, nodosFiltroCromatico } from '../../../lib/efectos/cromatico'
import { mezclarTono, mezclarEfectos, mixEntradaEfecto } from '../../../lib/color/mezcla'

// pinta un nodo del filtro de nitidez y brillo (y sus hijos) como elemento svg.
// la receta viene en datos desde el helper, la misma que usa la exportación, así
// que el visor y el archivo salen idénticos
function pintarNodoNB(n: NodoFiltro, clave: number): ReactElement {
  return createElement(
    n.tag,
    { key: clave, ...n.attrs },
    n.children?.map((h, i) => pintarNodoNB(h, i)),
  )
}

interface Props {
  clipsOrdenados: Clip[]
  phVista: number
}

export default function ClipFilterDefs({ clipsOrdenados, phVista }: Props) {
  // clips que necesitan el filtro svg: los que corrigen color y también los que
  // llevan algún efecto de desenfoque, aunque no toquen el color
  // un clip lleva def de filtro svg si su color usa matriz o tiene un efecto de
  // filtro. con la aparición progresiva se evalúa sobre el tono ya mezclado en el
  // instante actual, así la def está lista justo cuando empieza a hacer falta
  const filtrosClip = clipsOrdenados
    .map((c) => {
      const mix = mixEntradaEfecto(c.inicio, c.transicionEfecto, phVista)
      return { clip: c, tono: mezclarTono(c.tono, mix), efectos: mezclarEfectos(c.efectos ?? [], mix) }
    })
    .filter(
      (x) =>
        usaMatriz(x.tono) ||
        usaNitidez(x.tono) ||
        hayEfectoFiltro(x.efectos) ||
        paramsNB(x.efectos) ||
        paramsGoPro(x.efectos) ||
        paramsCromatico(x.efectos),
    )
  if (filtrosClip.length === 0) return null
  return (
    <svg className="absolute h-0 w-0">
      <defs>
        {filtrosClip.map(({ clip: c, tono, efectos }) => {
          const tablas = tablasColor(tono)
          const desenfoques = stdDeviationsDesenfoque(efectos)
          const nb = paramsNB(efectos)
          const gopro = paramsGoPro(efectos)
          const cromatico = paramsCromatico(efectos)
          return (
            <Fragment key={c.id}>
            {nb && (
              <filter id={`nb-${c.id}`} colorInterpolationFilters="sRGB">
                {nodosFiltroNB(nb).map((n, i) => pintarNodoNB(n, i))}
              </filter>
            )}
            {gopro && (
              // primitiveUnits en fracción del elemento: la curvatura se ve
              // igual en el visor pequeño y en el archivo a resolución completa
              <filter id={`gopro-${c.id}`} primitiveUnits="objectBoundingBox">
                {nodosFiltroGoPro(gopro).map((n, i) => pintarNodoNB(n, i))}
              </filter>
            )}
            {cromatico && (
              // el corrimiento de canales va en fracción del elemento, como la curvatura,
              // para verse igual en el visor y en el archivo
              <filter id={`cromatico-${c.id}`} primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
                {nodosFiltroCromatico(cromatico).map((n, i) => pintarNodoNB(n, i))}
              </filter>
            )}
            <filter id={`tono-${c.id}`} colorInterpolationFilters="sRGB">
              {usaMatriz(tono) && (
                <feColorMatrix type="matrix" values={matrizTono(tono)} />
              )}
              {/* las ruedas se aplican como curva por canal: cada zona
                  tonal empuja su tramo y deja el resto en su sitio */}
              {tablas && (
                <feComponentTransfer>
                  <feFuncR type="table" tableValues={tablas[0]} />
                  <feFuncG type="table" tableValues={tablas[1]} />
                  <feFuncB type="table" tableValues={tablas[2]} />
                </feComponentTransfer>
              )}
              {/* el desenfoque de movimiento va después del color y con
                  stdDeviation en dos ejes queda direccional. cada efecto
                  encadenado se apoya en el resultado del anterior */}
              {desenfoques.map((sd, i) => (
                <feGaussianBlur key={i} stdDeviation={sd} edgeMode="duplicate" />
              ))}
              {/* la nitidez del tono cierra la cadena: afila o ablanda lo ya corregido */}
              {usaNitidez(tono) && nodosNitidez(tono).map((n, i) => pintarNodoNB(n, i))}
            </filter>
            </Fragment>
          )
        })}
      </defs>
    </svg>
  )
}
