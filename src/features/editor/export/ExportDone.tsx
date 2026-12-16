import Icon from '../../../components/ui/Icon'
import { formatearBytes } from '../../../lib/format/bytes'
import { limpiarNombre } from './exportHelpers'

interface Props {
  titulo: string
  extension: string
  urlSalida: string
  tamanoFinal: number
}

// pantalla de éxito: la descarga ya empezó sola, y este botón permite repetirla con el archivo terminado
export default function ExportDone({ titulo, extension, urlSalida, tamanoFinal }: Props) {
  return (
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        {/* check de éxito animado: el aro aparece con un rebote corto, el visto se DIBUJA solo
            (la línea se traza) y a su alrededor salta un estallido de rayitas suaves que se abren
            y se desvanecen, para que terminar de exportar se sienta como un logro y no un aviso seco */}
        <div className="relative grid h-[76px] w-[76px] place-items-center">
          <span className="exito-chispas" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <i key={i} style={{ ['--r' as string]: `${i * 45}deg` }} />
            ))}
          </span>
          <svg viewBox="0 0 76 76" className="h-[76px] w-[76px]">
            <circle className="exito-aro" cx="38" cy="38" r="34" />
            <path className="exito-tic" d="M24 39.5 l9.5 9.5 L53 28.5" />
          </svg>
        </div>
        <div className="flex flex-col items-center gap-2">
          <h3 className="font-display text-[16px] font-bold">¡Tu video está listo!</h3>
          <p className="text-[13px] leading-relaxed text-(--muted)">
            Ya se armó el archivo y la descarga empezó sola. Si tu navegador no la mostró, guárdalo
            con el botón de abajo.
          </p>
          {/* peso REAL del archivo terminado, para que se vea cuánto ocupó de verdad */}
          {tamanoFinal > 0 && (
            <span
              className="mt-1 rounded-full px-3 py-1 text-[12.5px] font-semibold tabular-nums"
              style={{ background: 'rgb(16 185 129 / 0.14)', color: 'rgb(16 185 129)' }}
            >
              Peso: {formatearBytes(tamanoFinal)}
            </span>
          )}
        </div>
        <a
          href={urlSalida}
          download={`${limpiarNombre(titulo)}.${extension}`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-lg active:translate-y-0 active:scale-95"
        >
          <Icon name="exportar" size={18} /> Descargar de nuevo
        </a>
        {/* sin botón "Cerrar" aparte: para cerrar está la X roja de arriba a la derecha */}
        <style>{`
          .exito-aro {
            fill: rgb(16 185 129 / 0.14);
            stroke: rgb(16 185 129);
            stroke-width: 2.5;
            transform-origin: center;
            animation: exito-pop 0.42s cubic-bezier(0.16, 1, 0.3, 1) both;
          }
          .exito-tic {
            fill: none;
            stroke: rgb(16 185 129);
            stroke-width: 4.2;
            stroke-linecap: round;
            stroke-linejoin: round;
            stroke-dasharray: 44;
            stroke-dashoffset: 44;
            animation: exito-trazo 0.5s 0.24s cubic-bezier(0.65, 0, 0.35, 1) forwards;
          }
          .exito-chispas { position: absolute; inset: 0; }
          .exito-chispas i {
            position: absolute;
            left: 50%; top: 50%;
            width: 2.5px; height: 10px;
            margin: -5px 0 0 -1.25px;
            border-radius: 3px;
            background: rgb(16 185 129 / 0.85);
            transform: rotate(var(--r)) translateY(-8px) scaleY(0.4);
            opacity: 0;
            animation: exito-chispa 0.62s 0.3s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
          @keyframes exito-pop {
            0% { transform: scale(0.5); opacity: 0; }
            60% { transform: scale(1.08); }
            100% { transform: scale(1); opacity: 1; }
          }
          @keyframes exito-trazo { to { stroke-dashoffset: 0; } }
          @keyframes exito-chispa {
            0% { transform: rotate(var(--r)) translateY(-8px) scaleY(0.4); opacity: 0; }
            35% { opacity: 1; }
            100% { transform: rotate(var(--r)) translateY(-34px) scaleY(1); opacity: 0; }
          }
        `}</style>
      </div>
    
  )
}
