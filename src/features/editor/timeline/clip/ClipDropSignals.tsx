// avisos visuales de que se está soltando algo encima de un clip (una bolita de impacto, una
// transición o un efecto). son solo pintura sin comportamiento, así que salen del bloque para que
// este quede en lo esencial
interface Props {
  impactoEncima: boolean
  ladoTrans: 'entrada' | 'salida' | null
  efectoEncima: boolean
}

export default function ClipDropSignals({ impactoEncima, ladoTrans, efectoEncima }: Props) {
  return (
    <>
      {/* aviso de que se va a soltar una bolita de impacto encima */}
      {impactoEncima && (
        <div className="pointer-events-none absolute inset-0 z-20 rounded-lg ring-2 ring-inset ring-sky-400" />
      )}

      {/* señal de que se está soltando una transición encima: un aro azul y una franja
          en el borde donde va a caer, el de entrada si el cursor está en la mitad
          izquierda o el de salida si está en la derecha. así se ve de antemano si la
          transición abrirá el plano o lo cerrará */}
      {ladoTrans && (
        <div className="pointer-events-none absolute inset-0 z-20 rounded-lg ring-2 ring-inset ring-brand">
          <div
            className={`absolute top-0 h-full w-8 ${ladoTrans === 'salida' ? 'right-0' : 'left-0'}`}
            style={{
              background:
                ladoTrans === 'salida'
                  ? 'linear-gradient(255deg, rgb(24 97 255 / 0.75) 0%, rgb(24 97 255 / 0.25) 60%, transparent 100%)'
                  : 'linear-gradient(105deg, rgb(24 97 255 / 0.75) 0%, rgb(24 97 255 / 0.25) 60%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* señal de que se suelta un efecto encima: un aro azul lleno que abarca todo
          el clip, ya que el efecto se aplica al plano entero, no a un borde */}
      {efectoEncima && (
        <div className="pointer-events-none absolute inset-0 z-20 rounded-lg bg-brand/15 ring-2 ring-inset ring-brand" />
      )}
    </>
  )
}
