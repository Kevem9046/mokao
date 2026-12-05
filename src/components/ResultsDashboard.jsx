import { useMemo, useState } from 'react'
import { CheckCircle2, Clock3, RotateCcw, Settings } from 'lucide-react'
import { calculateMetrics, isQuestionCorrect } from '../utils/quizEngine'
import QuestionImages from './QuestionImages'

const typeLabels = { UNICA: 'Unica Escolha', MULTIPLA: 'Multipla Escolha', VF: 'Verdadeiro/Falso' }

export default function ResultsDashboard({ questions, answers, elapsed, retryWrong, backToSetup }) {
  const [filter, setFilter] = useState('ALL')
  const metrics = useMemo(() => calculateMetrics(questions, answers), [questions, answers])
  const wrong = questions.filter((question) => isQuestionCorrect(question, answers[question.id]) === false)
  const visible = filter === 'WRONG' ? wrong : questions
  const elapsedLabel = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6"><h1 className="text-2xl font-bold text-white">Resultado do Simulado</h1></header>
      <div className="grid gap-4 sm:grid-cols-3">
        <section className="kpi-card">
          <p className="kpi-label">Pontuacao Huawei</p>
          <div className="mt-2 flex items-end justify-between"><strong className="text-4xl text-white">{metrics.score}</strong><span className={`status-badge ${metrics.graded === 0 ? 'bg-amber-500/15 text-amber-300' : metrics.score >= 600 ? 'status-approved' : 'status-rejected'}`}>{metrics.graded === 0 ? 'SEM GABARITO' : metrics.score >= 600 ? 'APROVADO' : 'REPROVADO'}</span></div>
        </section>
        <section className="kpi-card"><p className="kpi-label">Taxa de acerto</p><strong className="mt-2 block text-3xl text-white">{metrics.graded ? Math.round((metrics.acertos / metrics.graded) * 100) : 0}%</strong><p className="text-sm text-slate-400">{metrics.acertos} / {metrics.graded} corrigidas</p>{metrics.pending > 0 && <p className="mt-1 text-xs text-amber-300">{metrics.pending} sem gabarito; fora da pontuacao</p>}</section>
        <section className="kpi-card"><p className="kpi-label flex items-center gap-2"><Clock3 size={16} /> Tempo total</p><strong className="mt-2 block text-3xl text-white">{elapsedLabel}</strong></section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="panel">
          <h2 className="panel-title mb-5">Desempenho por assunto</h2>
          <div className="space-y-4">
            {Object.entries(metrics.bySubject).map(([subject, value]) => {
              const percent = Math.round((value.correct / value.total) * 100)
              return <div key={subject}><div className="mb-1 flex justify-between text-sm"><span className="text-slate-300">{subject}</span><span className="text-slate-400">{value.correct}/{value.total} ({percent}%)</span></div><div className="h-3 rounded-full bg-slate-800"><div className={`h-full rounded-full ${percent >= 80 ? 'bg-emerald-500' : percent >= 60 ? 'bg-amber-400' : 'bg-rose-500'}`} style={{ width: `${percent}%` }} /></div></div>
            })}
          </div>
        </section>
        <section className="panel">
          <h2 className="panel-title mb-5">Desempenho por tipo</h2>
          <div className="space-y-4">
            {Object.entries(metrics.byType).map(([type, value]) => {
              const percent = Math.round((value.correct / value.total) * 100)
              return <div key={type} className="flex items-center justify-between rounded-lg bg-slate-950/50 p-3"><div><p className="text-sm text-slate-200">{typeLabels[type]}</p><p className="text-xs text-slate-500">{value.correct}/{value.total} acertos</p></div><strong className="text-lg text-white">{percent}%</strong></div>
            })}
          </div>
        </section>
      </div>

      <section className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2"><button onClick={() => setFilter('ALL')} className={`filter-chip ${filter === 'ALL' ? 'filter-chip-active' : ''}`}>Todas</button><button onClick={() => setFilter('WRONG')} className={`filter-chip ${filter === 'WRONG' ? 'filter-chip-active' : ''}`}>Apenas erradas</button></div>
          <div className="flex gap-2">
            {wrong.length > 0 && <button onClick={() => retryWrong(wrong)} className="secondary-button"><RotateCcw size={16} /> Refazer Erradas</button>}
            <button onClick={backToSetup} className="secondary-button"><Settings size={16} /> Voltar a Configuracao</button>
          </div>
        </div>
        <div className="space-y-3">
          {visible.map((question) => {
            const selected = answers[question.id] || []
            const correct = isQuestionCorrect(question, selected)
            const hasAnswerKey = question.corretas?.length > 0
            return (
              <article key={question.id} className="panel">
                <div className="mb-3 flex items-center justify-between"><div className="flex gap-2"><span className="badge-indigo">{question.assunto}</span><span className="badge">{question.tipo}</span></div>{correct === true ? <CheckCircle2 size={20} className="text-emerald-500" /> : correct === null ? <span className="badge text-amber-300">Gabarito pendente</span> : null}</div>
                <h3 className="mb-4 text-sm font-semibold text-slate-100">{question.enunciado}</h3>
                <QuestionImages imageIds={question.imageIds} />
                {correct === null && <p className="mb-3 text-xs text-amber-300">Esta questao nao entrou na pontuacao. Cadastre o gabarito no Banco para corrigi-la nos proximos simulados.</p>}
                <div className="grid gap-2 sm:grid-cols-2">
                  {question.opcoes.map((option) => {
                    const isCorrect = hasAnswerKey && question.corretas.includes(option.letra)
                    const isIncorrectSelected = hasAnswerKey && selected.includes(option.letra) && !isCorrect
                    const selectedWithoutKey = !hasAnswerKey && selected.includes(option.letra)
                    return <div key={option.letra} className={`rounded-lg border p-3 text-sm ${isCorrect ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : isIncorrectSelected ? 'border-rose-500/50 bg-rose-500/10 text-rose-300' : selectedWithoutKey ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-300' : 'border-slate-800 text-slate-400'}`}><strong>{option.letra})</strong> {option.texto}{isCorrect && ' — Resposta correta'}{selected.includes(option.letra) && ' — Sua resposta'}</div>
                  })}
                </div>
              </article>
            )
          })}
          {visible.length === 0 && <p className="panel text-center text-sm text-slate-400">Nenhuma questao para exibir neste filtro.</p>}
        </div>
      </section>
    </main>
  )
}
