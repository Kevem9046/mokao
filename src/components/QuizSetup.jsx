import { useMemo, useState } from 'react'
import { Clock3, Play } from 'lucide-react'
import { shuffle } from '../utils/quizEngine'

export default function QuizSetup({ questions, startQuiz }) {
  const subjects = useMemo(() => [...new Set(questions.map((q) => q.assunto))], [questions])
  const [selectedSubjects, setSelectedSubjects] = useState(subjects)
  const [selectedTypes, setSelectedTypes] = useState(['UNICA', 'MULTIPLA', 'VF'])
  const [answerKeyFilter, setAnswerKeyFilter] = useState('ALL')
  const [quantity, setQuantity] = useState(10)
  const [timerEnabled, setTimerEnabled] = useState(true)

  const subjectTypePool = questions.filter((q) => selectedSubjects.includes(q.assunto) && selectedTypes.includes(q.tipo))
  const pool = subjectTypePool.filter((question) => {
    if (answerKeyFilter === 'WITH_KEY') return question.corretas?.length > 0
    if (answerKeyFilter === 'WITHOUT_KEY') return !question.corretas?.length
    return true
  })
  const maxAvailable = pool.length
  const safeQuantity = Math.min(Math.max(quantity || 1, 1), Math.max(maxAvailable, 1))

  function toggle(list, value, setter) {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value])
  }

  function begin() {
    if (!maxAvailable) return
    const selected = shuffle(pool).slice(0, safeQuantity)
    startQuiz(selected, timerEnabled)
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6"><h1 className="text-2xl font-bold text-white">Configurar Simulado</h1><p className="mt-1 text-sm text-slate-400">Escolha os filtros e a quantidade de questoes.</p></header>
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <section className="panel">
            <div className="mb-4 flex items-center justify-between"><h2 className="panel-title">Assuntos</h2><div className="flex gap-2"><button onClick={() => setSelectedSubjects(subjects)} className="text-xs text-indigo-400">Selecionar todos</button><button onClick={() => setSelectedSubjects([])} className="text-xs text-slate-400">Limpar</button></div></div>
            <div className="grid gap-2 sm:grid-cols-2">
              {subjects.map((subject) => (
                <label key={subject} className={`option-row ${selectedSubjects.includes(subject) ? 'option-row-active' : ''}`}>
                  <input type="checkbox" checked={selectedSubjects.includes(subject)} onChange={() => toggle(selectedSubjects, subject, setSelectedSubjects)} />
                  <span>{subject}</span><span className="ml-auto text-xs text-slate-400">{questions.filter((q) => q.assunto === subject).length}</span>
                </label>
              ))}
              {subjects.length === 0 && <p className="text-sm text-slate-500">Cadastre questoes no banco para comecar.</p>}
            </div>
          </section>
          <section className="panel">
            <h2 className="panel-title mb-4">Tipos de questao</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {[['UNICA', 'Unica Escolha'], ['MULTIPLA', 'Multipla Escolha'], ['VF', 'Verdadeiro/Falso']].map(([value, label]) => (
                <label key={value} className={`option-row ${selectedTypes.includes(value) ? 'option-row-active' : ''}`}><input type="checkbox" checked={selectedTypes.includes(value)} onChange={() => toggle(selectedTypes, value, setSelectedTypes)} /><span>{label}</span></label>
              ))}
            </div>
          </section>
          <section className="panel">
            <h2 className="panel-title mb-2">Gabarito</h2>
            <p className="mb-3 text-xs text-slate-400">Filtre as questoes que entram neste simulado.</p>
            <div className="flex flex-wrap gap-2">
              {[
                ['ALL', 'Todas', subjectTypePool.length],
                ['WITH_KEY', 'Com resposta', subjectTypePool.filter((question) => question.corretas?.length > 0).length],
                ['WITHOUT_KEY', 'Sem resposta', subjectTypePool.filter((question) => !question.corretas?.length).length],
              ].map(([value, label, count]) => (
                <button key={value} type="button" onClick={() => setAnswerKeyFilter(value)} className={`filter-chip ${answerKeyFilter === value ? 'filter-chip-active' : ''}`}>
                  {label} <span>{count}</span>
                </button>
              ))}
            </div>
            {answerKeyFilter === 'WITHOUT_KEY' && (
              <p className="mt-3 text-xs text-amber-300">Questoes sem gabarito aparecerao como pendentes e nao contarao na pontuacao.</p>
            )}
          </section>
        </div>
        <aside className="panel h-fit">
          <div className="mb-5 flex items-center justify-between"><div><p className="text-sm text-slate-400">Questoes disponiveis</p><p className="text-3xl font-bold text-white">{maxAvailable}</p></div><div className="grid h-12 w-12 place-items-center rounded-full bg-indigo-500/15 text-indigo-400"><Clock3 /></div></div>
          <label className="text-sm font-medium text-slate-300">Quantidade: <strong className="text-white">{safeQuantity}</strong></label>
          <input type="range" min="1" max={Math.max(maxAvailable, 1)} value={safeQuantity} onChange={(e) => setQuantity(Number(e.target.value))} disabled={!maxAvailable} className="mt-3 w-full accent-indigo-500" />
          <input type="number" min="1" max={Math.max(maxAvailable, 1)} value={safeQuantity} onChange={(e) => setQuantity(Number(e.target.value))} disabled={!maxAvailable} className="input mt-3" />
          <div className="mt-3 grid grid-cols-4 gap-2">
            {[10,20,30].map((n) => <button key={n} disabled={!maxAvailable} onClick={() => setQuantity(Math.min(n, maxAvailable))} className="secondary-button justify-center px-2">{n}</button>)}
            <button disabled={!maxAvailable} onClick={() => setQuantity(maxAvailable)} className="secondary-button justify-center px-2">Max</button>
          </div>
          <label className="mt-5 flex items-center justify-between rounded-lg border border-slate-800 p-3 text-sm text-slate-300"><span>Cronometro de 90 min</span><input type="checkbox" checked={timerEnabled} onChange={(e) => setTimerEnabled(e.target.checked)} className="toggle" /></label>
          <button onClick={begin} disabled={!maxAvailable} className="primary-button mt-5 w-full justify-center"><Play size={18} /> Iniciar Simulado</button>
        </aside>
      </div>
    </main>
  )
}
