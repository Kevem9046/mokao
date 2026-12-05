export function shuffle(array) {
  const result = [...array]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function isQuestionCorrect(question, answers) {
  const correct = Array.isArray(question.corretas) ? [...question.corretas] : []
  if (!correct.length) return null
  if (!answers) return false
  const selected = Array.isArray(answers) ? [...answers] : [answers]
  return selected.length === correct.length && selected.every((letter) => correct.includes(letter))
}

export function calculateMetrics(questions, answers) {
  let acertos = 0
  let graded = 0
  const bySubject = {}
  const byType = {}
  questions.forEach((question) => {
    const correct = isQuestionCorrect(question, answers[question.id])
    if (correct === null) return
    graded += 1
    if (correct) acertos += 1
    bySubject[question.assunto] ??= { correct: 0, total: 0 }
    bySubject[question.assunto].total += 1
    if (correct) bySubject[question.assunto].correct += 1
    byType[question.tipo] ??= { correct: 0, total: 0 }
    byType[question.tipo].total += 1
    if (correct) byType[question.tipo].correct += 1
  })
  return {
    acertos,
    total: questions.length,
    graded,
    pending: questions.length - graded,
    score: graded ? Math.round((acertos / graded) * 1000) : 0,
    bySubject,
    byType,
  }
}
