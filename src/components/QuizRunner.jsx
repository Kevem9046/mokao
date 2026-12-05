import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Flag, Timer } from 'lucide-react'
import QuestionImages from './QuestionImages'

export default function QuizRunner({ questions, timerEnabled, finish }) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [elapsed, setElapsed] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const question = questions[index]
  const unanswered = questions.filter((q) => !answers[q.id]?.length).length
  const percent = ((index + 1) / questions.length) * 100

  useEffect(() => {
    if (!timerEnabled) return
    const id = setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => clearInterval(id)
  }, [timerEnabled])

  const timeLabel = useMemo(() => {
    if (!timerEnabled) return 'Cronometro desativado'
    const remaining = Math.max(90 * 60 - elapsed, 0)
    const value = remaining === 0 ? elapsed : remaining
    const hours = Math.floor(value / 3600)
    const minutes = Math.floor((value % 3600) / 60)
    const seconds = value % 60
    return `${remaining === 0 ? '+' : ''}${hours ? `${hours}:` : ''}${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }, [elapsed, timerEnabled])

  function select(letter) {
    if (question.tipo === 'MULTIPLA') {
      const current = answers[question.id] || []
      setAnswers({ ...answers, [question.id]: current.includes(letter) ? current.filter((item) => item !== letter) : [...current, letter] })
    } else {
      setAnswers({ ...answers, [question.id]: [letter] })
    }
  }

  function finalize() {
    finish(questions, answers, elapsed)
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><span className="text-sm font-medium text-slate-300">Questao {index + 1} de {questions.length}</span><span className="badge-indigo">{question.assunto}</span><span className="badge">{question.tipo}</span></div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-300"><Timer size={17} /> {timeLabel}</div>
      </div>
      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-slate-800"><div className="h-full bg-indigo-500 transition-all" style={{ width: `${percent}%` }} /></div>
      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <aside className="panel h-fit">
          <h2 className="mb-3 text-sm font-semibold text-slate-300">Mapa de questoes</h2>
          <div className="grid grid-cols-5 gap-2 lg:grid-cols-4">
            {questions.map((q, i) => (
              <button key={q.id} onClick={() => setIndex(i)} className={`map-button ${i === index ? 'map-active' : ''} ${answers[q.id]?.length ? 'map-answered' : ''}`}>{i + 1}</button>
            ))}
          </div>
        </aside>
        <section className="panel">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-400">{question.tipo === 'MULTIPLA' ? 'Selecione todas as alternativas corretas' : 'Selecione apenas uma alternativa'}</p>
          <h1 className="mb-6 text-lg font-semibold leading-relaxed text-white">{question.enunciado}</h1>
          <QuestionImages imageIds={question.imageIds} />
          <div className="space-y-3">
            {question.opcoes.map((option) => {
              const checked = (answers[question.id] || []).includes(option.letra)
              return (
                <button key={option.letra} onClick={() => select(option.letra)} className={`answer-card ${checked ? 'answer-card-active' : ''}`}>
                  <span className={question.tipo === 'MULTIPLA' ? 'answer-square' : 'answer-circle'}>{checked ? '✓' : option.letra}</span>
                  <span>{option.texto}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-7 flex flex-wrap justify-between gap-3">
            <button onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0} className="secondary-button"><ArrowLeft size={17} /> Anterior</button>
            {index < questions.length - 1 ? (
              <button onClick={() => setIndex(index + 1)} className="primary-button">Proxima <ArrowRight size={17} /></button>
            ) : (
              <button onClick={() => unanswered ? setConfirm(true) : finalize()} className="primary-button"><Flag size={17} /> Finalizar Simulado</button>
            )}
          </div>
        </section>
      </div>
      {confirm && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h2 className="text-lg font-bold text-white">Finalizar simulado?</h2>
            <p className="mt-2 text-sm text-slate-400">Existem {unanswered} questao(oes) sem resposta.</p>
            <div className="mt-5 flex justify-end gap-2"><button onClick={() => setConfirm(false)} className="secondary-button">Continuar</button><button onClick={finalize} className="primary-button">Finalizar assim mesmo</button></div>
          </div>
        </div>
      )}
    </main>
  )
}
