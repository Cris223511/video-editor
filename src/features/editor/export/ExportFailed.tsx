import Icon from '../../../components/ui/Icon'

// pantalla de error: dice qué pasó y deja volver a los ajustes para intentarlo otra vez
export default function ExportFailed({ error, onReintentar }: { error: string; onReintentar: () => void }) {
  return (
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-rose-500/15 text-rose-500">
          <Icon name="alerta" size={26} />
        </span>
        <p className="text-sm">{error}</p>
        <button
          onClick={onReintentar}
          className="inline-flex w-full items-center justify-center rounded-xl bg-brand py-2.5 text-sm font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-lg active:translate-y-0 active:scale-95"
        >
          Reintentar
        </button>
      </div>
    
  )
}
