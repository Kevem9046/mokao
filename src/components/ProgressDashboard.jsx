import { useMemo } from 'react'
import { TrendingDown, TrendingUp, Trophy, CalendarDays } from 'lucide-react'

function weekKey(date) {
  const value = new Date(date)
  const start = new Date(value)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - start.getDay())
  return start.toISOString().slice(0, 10)
}

export default function ProgressDashboard({ results }) {
  const normalized = useMemo(() => results.map((item) => {
    let date = item.createdAt?.toDate?.() || item.createdAt
    date = date ? new Date(date) : new Date()
    return { ...item, _date: date }
  }).sort((a, b) => a._date - b._date), [results])

  const totalQuestions = normalized.reduce((sum, item) => sum + (item.total || 0), 0)
  const scoredResults = normalized.filter((item) => item.gradedTotal == null || item.gradedTotal > 0)
  const average = scoredResults.length ? Math.round(scoredResults.reduce((sum, item) => sum + (item.score || 0), 0) / scoredResults.length) : 0
  const first = scoredResults[0]?.score || 0
  const latest = scoredResults.at(-1)?.score || 0
  const progress = scoredResults.length > 1 ? latest - first : 0

  const weeks = {}
  normalized.forEach((item) => {
    const key = weekKey(item._date)
    weeks[key] ??= { tests: 0, questions: 0 }
    weeks[key].tests += 1
    weeks[key].questions += item.total || 0
  })
  const weekEntries = Object.entries(weeks).slice(-8)

  const subjects = {}
  normalized.forEach((item) => {
    Object.entries(item.subjectStats || {}).forEach(([subject, value]) => {
      subjects[subject] ??= { correct: 0, total: 0 }
      subjects[subject].correct += value.correct || 0
      subjects[subject].total += value.total || 0
    })
  })
  const weakSubjects = Object.entries(subjects).sort((a, b) =>
    (a[1].correct / a[1].total) - (b[1].correct / b[1].total)
  ).slice(0, 5)

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6"><h1 className="text-2xl font-bold text-white">Minha evolucao</h1><p className="mt-1 text-sm text-slate-400">Historico completo dos simulados realizados.</p></header>
      {normalized.length === 0 ? (
        <div className="panel py-12 text-center"><p className="text-slate-300">Nenhum resultado salvo ainda.</p><p className="mt-1 text-sm text-slate-500">Complete um simulado para iniciar sua evolucao.</p></div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <section className="kpi-card"><p className="kpi-label flex items-center gap-2"><Trophy size={16} /> Pontuacao atual</p><strong className="mt-2 block text-3xl text-white">{latest}/1000</strong></section>
            <section className="kpi-card"><p className="kpi-label">Questoes realizadas</p><strong className="mt-2 block text-3xl text-white">{totalQuestions}</strong></section>
            <section className="kpi-card"><p className="kpi-label flex items-center gap-2">{progress >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />} Progresso total</p><strong className={`mt-2 block text-3xl ${progress >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{progress >= 0 ? '+' : ''}{progress} pts</strong><p className="text-xs text-slate-500">Media geral: {average}/1000</p></section>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="panel">
              <h2 className="panel-title mb-5"><CalendarDays size={18} /> Questoes por semana</h2>
              <div className="space-y-3">
                {weekEntries.map(([week, value]) => (
                  <div key={week}><div className="mb-1 flex justify-between text-xs text-slate-400"><span>{new Date(`${week}T00:00:00`).toLocaleDateString('pt-BR')}</span><span>{value.questions} questoes em {value.tests} teste(s)</span></div><div className="h-3 rounded-full bg-slate-800"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.min(100, (value.questions / Math.max(...weekEntries.map(([, v]) => v.questions))) * 100)}%` }} /></div></div>
                ))}
              </div>
            </section>
            <section className="panel">
              <h2 className="panel-title mb-5">Conteudos com maior necessidade de estudo</h2>
              <div className="space-y-3">
                {weakSubjects.map(([subject, value]) => {
                  const percent = value.total ? Math.round((value.correct / value.total) * 100) : 0
                  return <div key={subject} className="rounded-lg border border-slate-800 p-3"><div className="flex justify-between text-sm"><span className="text-slate-300">{subject}</span><strong className="text-rose-300">{percent}%</strong></div><p className="mt-1 text-xs text-slate-500">{value.correct}/{value.total} acertos</p></div>
                })}
              </div>
            </section>
          </div>
          <section className="panel mt-5">
            <h2 className="panel-title mb-5">Historico de pontuacoes</h2>
            <div className="space-y-2">
              {[...normalized].reverse().map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-lg border border-slate-800 p-3"><div><p className="text-sm text-slate-200">{item._date.toLocaleDateString('pt-BR')} - {item.total} questoes</p><p className="text-xs text-slate-500">{item.gradedTotal === 0 ? 'Sem gabarito cadastrado' : `${item.acertos} / ${item.gradedTotal ?? item.total} acertos`}</p></div><strong className={`text-sm ${item.gradedTotal === 0 ? 'text-amber-300' : item.score >= 600 ? 'text-emerald-400' : 'text-rose-400'}`}>{item.gradedTotal === 0 ? 'SEM GABARITO' : item.score}</strong></div>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  )
}
