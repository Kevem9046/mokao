import { useEffect } from 'react'
import { Check, Contrast, Moon, Sun, X } from 'lucide-react'

const themes = [
  { id: 'mono', label: 'Preto e branco', description: 'Tema escuro monocromatico', icon: Contrast },
  { id: 'light', label: 'Claro', description: 'Tema claro em tons neutros', icon: Sun },
  { id: 'blue', label: 'Azul', description: 'Tema escuro com detalhes azuis', icon: Moon },
]

export default function SettingsPanel({ close, theme, setTheme }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [close])

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) close()
    }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="modal-card"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="settings-title" className="text-lg font-bold text-white">Configuracoes</h2>
            <p className="mt-1 text-sm text-slate-400">Personalize a aparencia do Mokao.</p>
          </div>
          <button type="button" onClick={close} className="icon-button" aria-label="Fechar configuracoes">
            <X size={18} />
          </button>
        </div>

        <fieldset>
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Tema</legend>
          <div role="radiogroup" aria-label="Tema de aparencia" className="space-y-2">
            {themes.map(({ id, label, description, icon: Icon }) => {
              const selected = theme === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTheme(id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    selected
                      ? 'border-blue-400/40 bg-blue-500/[0.08]'
                      : 'border-white/[0.07] bg-white/[0.02] hover:border-white/[0.15]'
                  }`}
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${selected ? 'bg-blue-500/15 text-blue-300' : 'bg-white/[0.05] text-slate-400'}`}>
                    <Icon size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">{label}</span>
                    <span className="mt-0.5 block text-xs text-slate-400">{description}</span>
                  </span>
                  {selected && <Check size={17} className="shrink-0 text-blue-300" />}
                </button>
              )
            })}
          </div>
        </fieldset>
      </section>
    </div>
  )
}
