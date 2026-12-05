import { generateGeminiText } from './aiFormatterService'

export async function findAnswerKeyMatches(sourceText, questions) {
  if (!sourceText.trim()) throw new Error('Informe o texto ou extraia o PDF do gabarito.')
  const pending = questions.filter((question) => !question.corretas?.length)
  if (!pending.length) throw new Error('Nao ha questoes sem gabarito para atualizar.')

  const systemInstruction = `Associe um gabarito fornecido pelo usuario a questoes existentes. Use somente respostas explicitamente presentes na fonte; nunca resolva as questoes por conhecimento proprio e nunca adivinhe correspondencias. Associe pelo texto da questao ou por numero somente quando esse numero corresponder inequivocamente a bankPosition. Se houver ambiguidade, omita a associacao. A fonte pode conter tabelas de numero e resposta, inclusive True/False; associe o valor a alternativa cujo texto corresponda claramente. Retorne somente JSON valido no formato {"matches":[{"questionId":"id","correct":["A"]}]}. Letras devem existir nas alternativas da questao. Para MULTIPLA, inclua todas as letras corretas.`
  const prompt = JSON.stringify({
    sourceText,
    questions: pending.map((question) => ({
      questionId: question.id,
      bankPosition: questions.findIndex((item) => item.id === question.id) + 1,
      tipo: question.tipo,
      assunto: question.assunto,
      enunciado: question.enunciado,
      opcoes: question.opcoes,
    })),
  })

  const responseText = await generateGeminiText(systemInstruction, prompt, {
    responseMimeType: 'application/json',
  })
  let response
  try {
    response = JSON.parse(responseText.replace(/^```(?:json)?\s*|\s*```$/gi, '').trim())
  } catch {
    throw new Error('A IA retornou um formato invalido para o gabarito. Tente novamente.')
  }
  if (!Array.isArray(response.matches)) {
    throw new Error('A IA nao retornou a lista de correspondencias esperada.')
  }

  const pendingById = new Map(pending.map((question) => [question.id, question]))
  const seen = new Set()
  return response.matches.map((match, index) => {
    if (!match || typeof match.questionId !== 'string') {
      throw new Error(`Correspondencia ${index + 1}: identificador da questao invalido.`)
    }
    const question = pendingById.get(match.questionId)
    if (!question) throw new Error(`Correspondencia ${index + 1}: questao desconhecida.`)
    if (seen.has(match.questionId)) throw new Error(`Correspondencia duplicada para "${question.enunciado}".`)
    if (!Array.isArray(match.correct) || !match.correct.length) {
      throw new Error(`Correspondencia ${index + 1}: gabarito vazio.`)
    }

    const correct = match.correct.map((letter) => String(letter).trim().toUpperCase())
    if (new Set(correct).size !== correct.length) {
      throw new Error(`Correspondencia ${index + 1}: gabarito contem alternativas duplicadas.`)
    }
    const invalid = correct.find((letter) => !question.opcoes.some((option) => option.letra === letter))
    if (invalid) {
      throw new Error(`Correspondencia ${index + 1}: alternativa ${invalid} nao existe na questao.`)
    }
    if (question.tipo !== 'MULTIPLA' && correct.length !== 1) {
      throw new Error(`Correspondencia ${index + 1}: esta questao aceita apenas uma alternativa correta.`)
    }

    seen.add(match.questionId)
    return { questionId: match.questionId, correct }
  })
}
