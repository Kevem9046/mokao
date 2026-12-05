import { useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Download, Upload, Trash2, Sparkles, Save, Search, RotateCcw, FileText, UploadCloud, X } from 'lucide-react'
import { storageService } from '../services/storageService'
import { formatQuestionsWithAI } from '../services/aiFormatterService'
import { findAnswerKeyMatches } from '../services/aiAnswerKeyService'
import { extractPdfPages, extractTextFromPdf } from '../services/pdfTextService'
import { deleteQuestionImages, saveQuestionImages } from '../services/questionImageService'
import QuestionImages from './QuestionImages'
import { parseQuestions } from '../utils/questionParser'

const examples = [
  {
    id: crypto.randomUUID(), tipo: 'UNICA', assunto: 'OSPF',
    enunciado: 'Qual sequencia representa corretamente os estados de vizinhanca OSPF?',
    opcoes: [{ letra: 'A', texto: 'Down, Init, Two-Way, ExStart, Exchange, Loading, Full' }, { letra: 'B', texto: 'Idle, Connect, Active, Open' }, { letra: 'C', texto: 'Listening, Learning, Forwarding' }, { letra: 'D', texto: 'Established, OpenConfirm, OpenSent' }],
    corretas: ['A'], createdAt: new Date().toISOString(),
  },
  {
    id: crypto.randomUUID(), tipo: 'MULTIPLA', assunto: 'OSPF',
    enunciado: 'Quais sao estados validos de vizinhanca OSPF?',
    opcoes: [{ letra: 'A', texto: 'Init' }, { letra: 'B', texto: 'Two-Way' }, { letra: 'C', texto: 'Established' }, { letra: 'D', texto: 'Full' }],
    corretas: ['A', 'B', 'D'], createdAt: new Date().toISOString(),
  },
  {
    id: crypto.randomUUID(), tipo: 'VF', assunto: 'STP',
    enunciado: 'No MSTP, todas as portadoras em uma instancia MSTI usam a mesma prioridade de ponte.',
    opcoes: [{ letra: 'A', texto: 'Verdadeiro' }, { letra: 'B', texto: 'Falso' }],
    corretas: ['A'], createdAt: new Date().toISOString(),
  },
  {
    id: crypto.randomUUID(), tipo: 'UNICA', assunto: 'VLAN',
    enunciado: 'Qual tipo de porta passa trafego VLAN marcado sem remover a etiqueta?',
    opcoes: [{ letra: 'A', texto: 'Porta de acesso' }, { letra: 'B', texto: 'Porta trunk' }, { letra: 'C', texto: 'Porta hybrida' }, { letra: 'D', texto: 'Porta de link agregado' }],
    corretas: ['B'], createdAt: new Date().toISOString(),
  },
  {
    id: crypto.randomUUID(), tipo: 'VF', assunto: 'STP',
    enunciado: 'Uma porta de designacao pode encaminhar trafego em uma rede STP.',
    opcoes: [{ letra: 'A', texto: 'Verdadeiro' }, { letra: 'B', texto: 'Falso' }],
    corretas: ['A'], createdAt: new Date().toISOString(),
  },
]

function AnswerKeyEditor({ question, onSave }) {
  const [selected, setSelected] = useState(question.corretas || [])
  const [saving, setSaving] = useState(false)

  function toggle(letter) {
    if (question.tipo !== 'MULTIPLA') {
      setSelected([letter])
      return
    }
    setSelected((current) => current.includes(letter)
      ? current.filter((value) => value !== letter)
      : [...current, letter])
  }

  async function save() {
    setSaving(true)
    try {
      await onSave(selected)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/[0.05] p-3">
      <p className="text-xs font-medium text-amber-300">Gabarito pendente — marque a resposta correta</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {question.opcoes.map((option) => (
          <label key={option.letra} className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300">
            <input
              type={question.tipo === 'MULTIPLA' ? 'checkbox' : 'radio'}
              name={`answer-${question.id}`}
              checked={selected.includes(option.letra)}
              onChange={() => toggle(option.letra)}
            />
            <span>{option.letra}) {option.texto}</span>
          </label>
        ))}
        <button type="button" onClick={save} disabled={saving || !selected.length} className="secondary-button px-2.5 py-1.5 text-xs">
          {saving ? 'Salvando...' : 'Salvar gabarito'}
        </button>
      </div>
    </div>
  )
}

export default function QuestionBank({ questions, refresh, user, openAuth }) {
  const reduceMotion = useReducedMotion()
  const [raw, setRaw] = useState('')
  const [pdfFiles, setPdfFiles] = useState([])
  const [pdfPageImages, setPdfPageImages] = useState([])
  const [answerKeySource, setAnswerKeySource] = useState('')
  const [answerKeyFiles, setAnswerKeyFiles] = useState([])
  const [answerKeyPreview, setAnswerKeyPreview] = useState(null)
  const [matchingAnswerKey, setMatchingAnswerKey] = useState(false)
  const [readingAnswerPdf, setReadingAnswerPdf] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [standard, setStandard] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState([])
  const [search, setSearch] = useState('')
  const [subject, setSubject] = useState('TODOS')
  const fileRef = useRef()
  const pdfRef = useRef()
  const answerKeyPdfRef = useRef()
  const subjects = [...new Set(questions.map((q) => q.assunto))]
  const pendingQuestions = questions.filter((question) => !question.corretas?.length)
  const filtered = questions.filter((q) =>
    (subject === 'TODOS' || q.assunto === subject) &&
    (`${q.enunciado} ${q.assunto}`.toLowerCase().includes(search.toLowerCase()))
  )
  const reveal = (delay = 0) => ({
    initial: { opacity: 0, y: reduceMotion ? 0 : 14 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.12 },
    transition: { duration: reduceMotion ? 0.16 : 0.42, delay: reduceMotion ? 0 : delay, ease: 'easeOut' },
  })

  async function convert() {
    if (!raw.trim()) return setMessage('Cole primeiro o texto das questoes.')
    if (!user) {
      setMessage('Entre na sua conta para usar a conversao com IA.')
      openAuth()
      return
    }
    setLoading(true); setMessage(''); setErrors([])
    try {
      setStandard(await formatQuestionsWithAI(raw, pdfPageImages))
    } catch (error) {
      setErrors([error.message])
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    const result = parseQuestions(standard)
    setErrors(result.errors)
    if (result.parsed.length) {
      try {
        const pageMap = new Map(pdfPageImages.map((page) => [page.pageNumber, page]))
        const referencedPages = [...new Set(result.parsed.flatMap((question) => question.imagePages || []))]
        const missingPages = referencedPages.filter((pageNumber) => !pageMap.has(pageNumber))
        if (missingPages.length) {
          setErrors([...result.errors, `Imagens das paginas ${missingPages.join(', ')} nao estao disponiveis. Reimporte o PDF antes de salvar.`])
          return
        }

        const current = await storageService.getQuestions()
        const existing = new Set(current.map((question) => question.enunciado.trim().toUpperCase()))
        const additions = result.parsed.filter((question) => {
          const normalized = question.enunciado.trim().toUpperCase()
          if (existing.has(normalized)) return false
          existing.add(normalized)
          return true
        })
        const duplicateCount = result.parsed.length - additions.length
        const pagesToSave = [...new Set(additions.flatMap((question) => question.imagePages || []))]
          .map((pageNumber) => pageMap.get(pageNumber))
        const savedPages = await saveQuestionImages(pagesToSave)
        const imageIdByPage = new Map(savedPages.map((page) => [page.pageNumber, page.id]))
        const questionsToSave = additions.map((question) => {
          const { imagePages, ...record } = question
          const imageIds = (imagePages || []).map((pageNumber) => imageIdByPage.get(pageNumber))
          return imageIds.length ? { ...record, imageIds } : record
        })
        let response
        try {
          response = await storageService.addQuestions(questionsToSave)
        } catch (error) {
          await deleteQuestionImages(savedPages.map((page) => page.id))
          throw error
        }
        setMessage(`${response.added} questao(oes) salva(s). ${duplicateCount} duplicata(s) ignorada(s).`)
        await refresh()
      } catch (error) {
        setErrors([error.message])
      }
    }
  }

  async function readAnswerKeyPdfs(files) {
    const pdfs = [...files].filter((file) =>
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    )
    if (!pdfs.length) {
      setErrors(['Selecione pelo menos um PDF valido com o gabarito.'])
      return
    }

    setReadingAnswerPdf(true)
    setErrors([])
    try {
      const extracted = []
      for (const file of pdfs) {
        const text = await extractTextFromPdf(file)
        if (!text.trim()) throw new Error(`Nao foi encontrado texto selecionavel em "${file.name}".`)
        extracted.push(`===== ${file.name} =====\n${text}`)
      }
      setAnswerKeySource((current) => [current.trim(), extracted.join('\n\n')].filter(Boolean).join('\n\n'))
      setAnswerKeyFiles((current) => [...current, ...pdfs])
      setAnswerKeyPreview(null)
    } catch (error) {
      setErrors([error.message])
    } finally {
      setReadingAnswerPdf(false)
    }
  }

  async function analyzeAnswerKey() {
    if (!user) {
      setMessage('Entre na sua conta para localizar gabaritos com IA.')
      openAuth()
      return
    }
    setMatchingAnswerKey(true)
    setErrors([])
    setMessage('')
    try {
      const matches = await findAnswerKeyMatches(answerKeySource, questions)
      setAnswerKeyPreview(matches)
      setMessage(matches.length
        ? `A IA encontrou ${matches.length} correspondencia(s). Confira o enunciado e as alternativas antes de aplicar.`
        : 'A IA nao encontrou correspondencias seguras. Inclua os enunciados ou numeros claros das questoes no material.')
    } catch (error) {
      setErrors([error.message])
    } finally {
      setMatchingAnswerKey(false)
    }
  }

  async function applyAnswerKeyMatches() {
    if (!answerKeyPreview?.length) return
    try {
      const updated = await storageService.updateQuestionAnswers(answerKeyPreview.map((match) => ({
        id: match.questionId,
        corretas: match.correct,
      })))
      await refresh()
      setAnswerKeyPreview(null)
      setAnswerKeySource('')
      setAnswerKeyFiles([])
      setMessage(`${updated} gabarito(s) aplicado(s) as questoes correspondentes.`)
    } catch (error) {
      setErrors([error.message])
    }
  }

  async function readPdfFiles(files) {
    const pdfs = [...files].filter((file) =>
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    )
    if (!pdfs.length) {
      setErrors(['Selecione pelo menos um arquivo PDF valido.'])
      return
    }

    setExtracting(true)
    setErrors([])
    setMessage('')
    try {
      const extracted = []
      const newImages = []
      let pageOffset = pdfPageImages.length
      for (const file of pdfs) {
        const pages = await extractPdfPages(file, true)
        if (!pages.some((page) => page.text.trim())) throw new Error(`Nao foi encontrado texto extraivel em "${file.name}".`)
        const numberedPages = pages.map((page, index) => ({ ...page, pageNumber: pageOffset + index + 1 }))
        pageOffset += pages.length
        newImages.push(...numberedPages.map((page) => ({ pageNumber: page.pageNumber, dataUrl: page.imageDataUrl })))
        extracted.push(`===== ${file.name} =====\n${numberedPages.map((page) => `[PDF_PAGE: ${page.pageNumber}]\n${page.text}`).join('\n\n')}`)
      }
      setRaw((current) => [current.trim(), extracted.join('\n\n')].filter(Boolean).join('\n\n'))
      setPdfFiles(pdfs)
      setPdfPageImages((current) => [...current, ...newImages])
      setMessage(`${pdfs.length} PDF(s) extraido(s) e pronto(s) para conversao.`)
    } catch (error) {
      setErrors([error.message])
    } finally {
      setExtracting(false)
    }
  }

  function handlePdfDrop(event) {
    event.preventDefault()
    setDragActive(false)
    readPdfFiles(event.dataTransfer.files)
  }

  function removePdfFiles() {
    setPdfFiles([])
    setPdfPageImages([])
    setRaw('')
    setStandard('')
  }

  async function loadExamples() {
    await storageService.addQuestions(examples)
    await refresh()
    setMessage('5 questoes de exemplo foram carregadas.')
  }

  async function saveQuestionAnswer(question, corretas) {
    try {
      await storageService.updateQuestionAnswer(question.id, corretas)
      setErrors([])
      setMessage('Gabarito salvo. Esta questao sera corrigida nos simulados.')
      await refresh()
    } catch (error) {
      setErrors([error.message])
    }
  }

  async function importFile(event) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const result = await storageService.importBankJSON(file)
      setMessage(`${result.added} questao(oes) importada(s).`)
      await refresh()
    } catch (error) {
      setErrors([error.message])
    }
    event.target.value = ''
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:py-10">
      <motion.header {...reveal()} className="mb-8 flex flex-col gap-6 border-b border-white/[0.06] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-400/15 bg-blue-500/[0.07] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-300">
            <Sparkles size={13} /> Estudo HCIA-Datacom
          </div>
          <h1 className="text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">Banco de questoes</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Importe provas, organize seu acervo e prepare simulados em um so lugar.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:min-w-[290px]">
          <motion.div whileHover={reduceMotion ? undefined : { y: -2 }} transition={{ duration: 0.18 }} className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">No seu banco</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-white">{questions.length}<span className="ml-1 text-xs font-medium text-slate-500">questoes</span></p>
          </motion.div>
          <motion.div whileHover={reduceMotion ? undefined : { y: -2 }} transition={{ duration: 0.18 }} className="rounded-xl border border-amber-400/10 bg-amber-400/[0.035] px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Aguardando gabarito</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-amber-300">{pendingQuestions.length}<span className="ml-1 text-xs font-medium text-amber-300/60">pendentes</span></p>
          </motion.div>
        </div>
      </motion.header>

      {questions.length === 0 && (
        <motion.div {...reveal(0.04)} className="mb-6 flex flex-col gap-4 rounded-2xl border border-blue-400/15 bg-gradient-to-r from-blue-500/[0.09] to-transparent p-5 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-semibold text-white">Seu banco esta pronto para comecar</h2><p className="mt-1 text-sm text-slate-400">Experimente com questoes de exemplo ou importe seus proprios arquivos.</p></div>
          <button onClick={loadExamples} className="secondary-button shrink-0"><RotateCcw size={17} /> Carregar exemplos</button>
        </motion.div>
      )}

      <motion.section {...reveal(0.06)} aria-labelledby="create-questions-title">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-300">Etapa 1</p>
            <h2 id="create-questions-title" className="mt-1 text-lg font-semibold text-white">Adicionar questoes</h2>
          </div>
          <span className="hidden text-xs text-slate-500 sm:inline">Importe, converta e revise</span>
        </div>
        <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <motion.div whileHover={reduceMotion ? undefined : { y: -2 }} transition={{ duration: 0.2 }} className="panel flex flex-col">
          <div>
            <h3 className="panel-title"><span>1</span> Texto da prova</h3>
            <p className="mt-1 text-xs text-slate-500">Envie um PDF com texto ou cole o conteudo da prova.</p>
          </div>
          <div
            onDragEnter={(event) => { event.preventDefault(); setDragActive(true) }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setDragActive(false)
            }}
            onDrop={handlePdfDrop}
            className={`mt-4 rounded-xl border border-dashed p-2 transition-colors ${
              dragActive
                ? 'border-blue-400 bg-blue-500/10'
                : 'border-white/[0.09] bg-[#080d18]'
            }`}
          >
            <button
              type="button"
              onClick={() => pdfRef.current?.click()}
              disabled={extracting}
              className="flex min-h-[68px] w-full items-center justify-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-400 transition-colors hover:bg-white/[0.035] hover:text-white"
            >
              {extracting ? <Sparkles size={18} className="animate-pulse text-blue-400" /> : <UploadCloud size={19} className="text-blue-400" />}
              <span>
                <strong className="block text-slate-200">{extracting ? 'Extraindo texto do PDF…' : 'Arraste PDFs para esta caixa'}</strong>
                <span className="mt-0.5 block text-xs text-slate-500">ou clique para selecionar arquivos</span>
              </span>
            </button>
            <input
              ref={pdfRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={(event) => {
                readPdfFiles(event.target.files)
                event.target.value = ''
              }}
              className="hidden"
            />
            {pdfFiles.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2 border-t border-white/[0.06] pt-2">
                {pdfFiles.map((file) => (
                  <span key={file.name} className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-blue-400/15 bg-blue-500/[0.08] px-2 py-1 text-xs text-blue-200">
                    <FileText size={13} className="shrink-0" />
                    <span className="max-w-44 truncate">{file.name}</span>
                  </span>
                ))}
                <button type="button" onClick={removePdfFiles} className="icon-button ml-auto h-7 w-7" aria-label="Remover PDFs">
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            className="text-area min-h-40 flex-1"
            placeholder="Cole aqui o texto das questoes..."
            aria-label="Texto bruto das questões"
          />
          <button onClick={convert} disabled={loading || extracting} className="primary-button mt-3 w-full justify-center">
            <Sparkles size={18} /> {loading ? 'Convertendo…' : 'Converter com IA'}
          </button>
        </motion.div>
        <motion.div whileHover={reduceMotion ? undefined : { y: -2 }} transition={{ duration: 0.2 }} className="panel flex flex-col">
          <div>
            <h3 className="panel-title"><span>2</span> Revisar questoes</h3>
            <p className="mt-1 text-xs text-slate-500">Confira o resultado da conversao antes de adicionar ao banco.</p>
          </div>
          <textarea value={standard} onChange={(e) => setStandard(e.target.value)} className="text-area min-h-52 flex-1" placeholder="[TIPO: UNICA] [ASSUNTO: OSPF]..." aria-label="Questões convertidas" />
          <button onClick={save} disabled={!standard.trim()} className="primary-button mt-3 w-full justify-center"><Save size={18} /> Validar e salvar no banco</button>
        </motion.div>
        </div>
      </motion.section>
      {(message || errors.length > 0) && (
        <motion.div {...reveal()} aria-live="polite" className={`mt-4 rounded-xl border p-3 text-sm ${errors.length ? 'border-rose-500/30 bg-rose-500/10 text-rose-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>
          {message}
          {errors.map((error) => <p key={error}>{error}</p>)}
        </motion.div>
      )}

      <motion.section {...reveal(0.08)} className="panel mt-6" aria-labelledby="answer-key-title">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-300">Etapa 2</p>
            <h2 id="answer-key-title" className="mt-1 flex items-center gap-2 text-lg font-semibold text-white"><Sparkles size={18} className="text-blue-300" /> Completar gabaritos</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">Envie o gabarito em texto ou PDF. A IA sugere correspondencias para questoes sem resposta — revise antes de aplicar.</p>
          </div>
          <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.06] px-3 py-2 text-right">
            <span className="block text-lg font-bold tabular-nums text-amber-300">{pendingQuestions.length}</span>
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-amber-200/60">pendentes</span>
          </div>
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.82fr)]">
          <div className="min-w-0">
            <input
              ref={answerKeyPdfRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={(event) => {
                readAnswerKeyPdfs(event.target.files)
                event.target.value = ''
              }}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => answerKeyPdfRef.current?.click()} disabled={readingAnswerPdf || matchingAnswerKey} className="secondary-button">
                <UploadCloud size={16} /> {readingAnswerPdf ? 'Extraindo PDF...' : 'Adicionar PDF de gabarito'}
              </button>
              {answerKeyFiles.length > 0 && (
                <button type="button" onClick={() => { setAnswerKeyFiles([]); setAnswerKeySource(''); setAnswerKeyPreview(null) }} className="text-xs text-slate-500 transition-colors hover:text-white">
                  Limpar material
                </button>
              )}
            </div>
            {answerKeyFiles.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {answerKeyFiles.map((file, index) => <span key={`${file.name}-${index}`} className="badge max-w-full truncate"><FileText size={12} className="mr-1 inline" />{file.name}</span>)}
              </div>
            )}
            <textarea
              value={answerKeySource}
              onChange={(event) => { setAnswerKeySource(event.target.value); setAnswerKeyPreview(null) }}
              className="text-area min-h-40"
              placeholder="Cole o gabarito ou o texto da prova com respostas. Inclua os enunciados ou numeros das questoes."
              aria-label="Texto ou gabarito para associar com IA"
            />
            <button type="button" onClick={analyzeAnswerKey} disabled={matchingAnswerKey || readingAnswerPdf || !answerKeySource.trim() || !pendingQuestions.length} className="primary-button mt-3 w-full justify-center">
              <Sparkles size={16} /> {matchingAnswerKey ? 'Localizando correspondencias...' : 'Localizar gabaritos com IA'}
            </button>
          </div>
          <div className="min-w-0 rounded-xl border border-white/[0.06] bg-[#080d18]/65 p-4">
            {answerKeyPreview ? (
              <>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">Revise as sugestoes</h3>
                  <span className="badge text-emerald-300">{answerKeyPreview.length} encontradas</span>
                </div>
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {answerKeyPreview.map((match) => {
                    const question = questions.find((item) => item.id === match.questionId)
                    if (!question) return null
                    const answerText = match.correct.map((letter) => {
                      const option = question.opcoes.find((item) => item.letra === letter)
                      return option ? `${letter}) ${option.texto}` : letter
                    }).join('; ')
                    return (
                      <article key={match.questionId} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                        <p className="line-clamp-2 text-xs leading-5 text-slate-300">{question.enunciado}</p>
                        <p className="mt-1 text-xs font-medium text-emerald-300">Sugestao: {answerText}</p>
                        <button type="button" onClick={() => setAnswerKeyPreview((current) => current.filter((item) => item.questionId !== match.questionId))} className="mt-2 text-[11px] text-slate-500 transition-colors hover:text-rose-300">Ignorar sugestao</button>
                      </article>
                    )
                  })}
                </div>
                {answerKeyPreview.length > 0 && <button type="button" onClick={applyAnswerKeyMatches} className="primary-button mt-3 w-full justify-center"><Save size={16} /> Aplicar {answerKeyPreview.length} gabarito(s)</button>}
              </>
            ) : (
              <div className="flex min-h-56 flex-col items-center justify-center px-4 py-6 text-center">
                <span className="grid h-11 w-11 place-items-center rounded-xl border border-blue-400/15 bg-blue-500/[0.08] text-blue-300"><FileText size={19} /></span>
                <h3 className="mt-3 text-sm font-semibold text-slate-200">As sugestoes aparecerao aqui</h3>
                <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{pendingQuestions.length ? 'Adicione o material do gabarito e selecione “Localizar gabaritos com IA”.' : 'Todas as questoes do banco ja possuem gabarito.'}</p>
              </div>
            )}
          </div>
        </div>
      </motion.section>

      <motion.section {...reveal(0.08)} className="mt-8" aria-labelledby="question-list-title">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Etapa 3</p>
            <h2 id="question-list-title" className="mt-1 text-xl font-bold text-white">Questoes do banco <span className="ml-1 text-sm font-medium text-slate-500">{questions.length}</span></h2>
          </div>
          <div className="flex gap-2">
            <button onClick={() => storageService.exportBankJSON()} className="secondary-button"><Download size={16} /> Exportar</button>
            <input ref={fileRef} type="file" accept=".json" onChange={importFile} className="hidden" />
            <button onClick={() => fileRef.current?.click()} className="secondary-button"><Upload size={16} /> Importar backup</button>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[#0d1524]/80 p-3 sm:flex-row sm:items-center">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/[0.06] bg-[#080d18] px-3">
            <Search size={17} className="shrink-0 text-slate-500" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-slate-600" placeholder="Pesquisar questoes..." aria-label="Pesquisar questoes do banco" />
          </label>
          {questions.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {['TODOS', ...subjects].map((item) => (
                <button key={item} onClick={() => setSubject(item)} className={`filter-chip shrink-0 ${subject === item ? 'filter-chip-active' : ''}`}>
                  {item} <span>{item === 'TODOS' ? questions.length : questions.filter((q) => q.assunto === item).length}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-3 space-y-3">
          {filtered.map((question) => (
            <motion.article key={question.id} whileHover={reduceMotion ? undefined : { y: -2 }} transition={{ duration: 0.18 }} className="panel question-bank-item">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><div className="mb-2 flex flex-wrap gap-2"><span className="badge">{question.tipo}</span><span className="badge-indigo">{question.assunto}</span>{!question.corretas?.length && <span className="badge text-amber-300">Gabarito pendente</span>}</div><p className="break-words text-sm leading-6 text-slate-100">{question.enunciado}</p></div>
                <button title="Excluir questao" aria-label="Excluir questao" onClick={async () => { await storageService.deleteQuestion(question.id); await refresh() }} className="icon-button"><Trash2 size={17} /></button>
              </div>
              <QuestionImages imageIds={question.imageIds} />
              {!question.corretas?.length && <AnswerKeyEditor question={question} onSave={(corretas) => saveQuestionAnswer(question, corretas)} />}
            </motion.article>
          ))}
          {filtered.length === 0 && <p className="rounded-lg border border-slate-800 p-6 text-center text-sm text-slate-500">Nenhuma questao encontrada.</p>}
        </div>
      </motion.section>
    </main>
  )
}
