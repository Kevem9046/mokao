import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Navbar from './components/Navbar'
import QuestionBank from './components/QuestionBank'
import QuizSetup from './components/QuizSetup'
import QuizRunner from './components/QuizRunner'
import ResultsDashboard from './components/ResultsDashboard'
import ProgressDashboard from './components/ProgressDashboard'
import AuthPanel from './components/AuthPanel'
import SettingsPanel from './components/SettingsPanel'
import { storageService } from './services/storageService'
import { firebaseService } from './services/firebaseService'
import { calculateMetrics, isQuestionCorrect } from './utils/quizEngine'

const LOCAL_RESULTS_KEY = 'hcia_results_history_v1'
const THEME_KEY = 'mokao_theme_v1'
const THEMES = ['mono', 'light', 'blue']

export default function App() {
  const reduceMotion = useReducedMotion()
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem(THEME_KEY)
    return THEMES.includes(savedTheme) ? savedTheme : 'mono'
  })
  const [view, setView] = useState('bank')
  const [questions, setQuestions] = useState([])
  const [quiz, setQuiz] = useState(null)
  const [results, setResults] = useState(null)
  const [user, setUser] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [history, setHistory] = useState([])

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  async function refresh() {
    setQuestions(await storageService.getQuestions())
  }
  useEffect(() => { refresh() }, [])
  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem(LOCAL_RESULTS_KEY) || '[]')
    setHistory(stored)
  }, [])
  useEffect(() => {
    if (!firebaseService.isConfigured()) return firebaseService.onAuthChanged(setUser)
    const unsubscribeAuth = firebaseService.onAuthChanged((nextUser) => {
      setUser(nextUser)
      if (!nextUser) setHistory(JSON.parse(localStorage.getItem(LOCAL_RESULTS_KEY) || '[]'))
    })
    return unsubscribeAuth
  }, [])
  useEffect(() => {
    if (!user || !firebaseService.isConfigured()) return
    return firebaseService.listenResults(user.uid, (remoteResults, error) => {
      if (!error) setHistory(remoteResults)
    })
  }, [user])

  function startQuiz(selected, timerEnabled) {
    setQuiz({ questions: selected, timerEnabled })
    setResults(null)
    setView('runner')
  }
  function finishQuiz(selected, answers, elapsed) {
    setResults({ questions: selected, answers, elapsed })
    setView('results')
    const metrics = calculateMetrics(selected, answers)
    const subjectStats = {}
    selected.forEach((question) => {
      const correct = isQuestionCorrect(question, answers[question.id])
      if (correct === null) return
      subjectStats[question.assunto] ??= { correct: 0, total: 0 }
      subjectStats[question.assunto].total += 1
      if (correct) subjectStats[question.assunto].correct += 1
    })
    const record = {
      score: metrics.score,
      acertos: metrics.acertos,
      total: metrics.total,
      gradedTotal: metrics.graded,
      pending: metrics.pending,
      elapsed,
      subjectStats,
      createdAt: new Date().toISOString(),
    }
    const stored = JSON.parse(localStorage.getItem(LOCAL_RESULTS_KEY) || '[]')
    const nextHistory = [record, ...stored]
    localStorage.setItem(LOCAL_RESULTS_KEY, JSON.stringify(nextHistory))
    if (!user) setHistory(nextHistory)
    if (user) {
      firebaseService.saveResult(user.uid, record).catch((error) => console.error(error))
    }
  }

  return (
    <div className="app-shell min-h-screen" data-theme={theme}>
      <a href="#main-content" className="skip-link">Pular para o conteudo</a>
      <Navbar
        view={view}
        setView={(next) => { setView(next); if (next === 'setup') setResults(null) }}
        total={questions.length}
        user={user}
        openAuth={() => setAuthOpen(true)}
        openSettings={() => setSettingsOpen(true)}
      />
      <div id="main-content">
      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={view}
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
        transition={{ duration: reduceMotion ? 0.12 : 0.24, ease: 'easeOut' }}
      >
      {view === 'bank' && <QuestionBank questions={questions} refresh={refresh} user={user} openAuth={() => setAuthOpen(true)} />}
      {view === 'setup' && <QuizSetup questions={questions} startQuiz={startQuiz} />}
      {view === 'runner' && quiz && <QuizRunner questions={quiz.questions} timerEnabled={quiz.timerEnabled} finish={finishQuiz} />}
      {view === 'results' && results && (
        <ResultsDashboard
          questions={results.questions}
          answers={results.answers}
          elapsed={results.elapsed}
          retryWrong={(wrong) => startQuiz(wrong, true)}
          backToSetup={() => setView('setup')}
        />
      )}
      {view === 'progress' && <ProgressDashboard results={history} />}
      </motion.div>
      </AnimatePresence>
      {authOpen && <AuthPanel close={() => setAuthOpen(false)} user={user} />}
      {settingsOpen && <SettingsPanel close={() => setSettingsOpen(false)} theme={theme} setTheme={setTheme} />}
      </div>
    </div>
  )
}
