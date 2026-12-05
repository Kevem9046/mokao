import { useState } from 'react'
import { LogIn, UserPlus, X } from 'lucide-react'
import { firebaseService } from '../services/firebaseService'

export default function AuthPanel({ close, user }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setLoading(true); setError('')
    try {
      if (mode === 'register') await firebaseService.register(name, email, password)
      else await firebaseService.login(email, password)
      close()
    } catch (reason) {
      setError(reason.message || 'Nao foi possivel concluir a operacao.')
    } finally {
      setLoading(false)
    }
  }

  async function logout() {
    await firebaseService.logout()
    close()
  }

  if (user) {
    return (
      <div className="modal-backdrop">
        <div className="modal-card">
          <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-white">Minha conta</h2><button onClick={close} className="icon-button"><X size={18} /></button></div>
          <p className="mt-4 text-sm text-slate-300">{user.displayName || user.email}</p>
          <p className="text-xs text-slate-500">{user.email}</p>
          <button onClick={logout} className="secondary-button mt-5 w-full justify-center">Sair da conta</button>
        </div>
      </div>
    )
  }

  return (
    <div className="modal-backdrop">
      <form onSubmit={submit} className="modal-card">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold text-white">{mode === 'login' ? 'Entrar' : 'Criar conta'}</h2><button type="button" onClick={close} className="icon-button"><X size={18} /></button></div>
        {!firebaseService.isConfigured() && <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">Configure as variaveis VITE_FIREBASE_* no arquivo .env para ativar contas e sincronizacao.</p>}
        {mode === 'register' && <label className="auth-label">Nome<input value={name} onChange={(e) => setName(e.target.value)} className="input mt-1" required /></label>}
        <label className="auth-label">E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input mt-1" required /></label>
        <label className="auth-label mt-3">Senha<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input mt-1" minLength={6} required /></label>
        {error && <p className="mt-3 rounded-lg bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
        <button disabled={loading} className="primary-button mt-4 w-full justify-center">{mode === 'login' ? <><LogIn size={17} /> Entrar</> : <><UserPlus size={17} /> Criar conta</>}</button>
        <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')} className="mt-4 w-full text-center text-xs text-indigo-300">{mode === 'login' ? 'Ainda nao tem conta? Criar agora' : 'Ja tem conta? Entrar'}</button>
      </form>
    </div>
  )
}
