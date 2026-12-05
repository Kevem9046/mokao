import { Database, ClipboardCheck, ChartNoAxesCombined, UserCircle, Network, Settings } from 'lucide-react'

export default function Navbar({ view, setView, total, user, openAuth, openSettings }) {
  return (
    <nav className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#080d18]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <button onClick={() => setView('bank')} className="flex items-center gap-2 text-left">
          <span className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
            <Network size={20} />
          </span>
          <span>
            <span className="block text-sm font-bold tracking-[0.16em] text-white">MOKAO</span>
            <span className="block text-[11px] uppercase tracking-[0.12em] text-slate-500">HCIA-Datacom</span>
          </span>
        </button>
        <div className="flex items-center gap-2">
          <button onClick={() => setView('bank')} className={`nav-button ${view === 'bank' ? 'nav-active' : ''}`}>
            <Database size={17} /> <span className="hidden sm:inline">Banco</span>
            <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs">{total}</span>
          </button>
          <button onClick={() => setView('setup')} className={`nav-button ${view === 'setup' ? 'nav-active' : ''}`}>
            <ClipboardCheck size={17} /> <span className="hidden sm:inline">Novo Simulado</span>
          </button>
          <button onClick={() => setView('progress')} className={`nav-button ${view === 'progress' ? 'nav-active' : ''}`}>
            <ChartNoAxesCombined size={17} /> <span className="hidden sm:inline">Evolucao</span>
          </button>
          <button onClick={openSettings} className="nav-button" aria-label="Abrir configuracoes" title="Configuracoes">
            <Settings size={17} /> <span className="hidden md:inline">Configuracoes</span>
          </button>
          <button onClick={openAuth} className="nav-button" title={user ? 'Minha conta' : 'Entrar ou criar conta'}>
            <UserCircle size={18} /> <span className="hidden md:inline">{user ? (user.displayName || 'Conta') : 'Entrar'}</span>
          </button>
        </div>
      </div>
    </nav>
  )
}
