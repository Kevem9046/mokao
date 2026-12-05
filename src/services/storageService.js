import { deleteQuestionImages, exportQuestionImages, saveQuestionImages } from './questionImageService'

const KEY = 'hcia_questions_bank_v1'

async function readBank() {
  const raw = localStorage.getItem(KEY)
  if (!raw) return []
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

async function writeBank(questions) {
  localStorage.setItem(KEY, JSON.stringify(questions))
}

async function updateAnswerKeys(updates) {
  const current = await readBank()
  const ids = new Set()
  const normalizedUpdates = updates.map((update) => ({
    ...update,
    corretas: Array.isArray(update.corretas)
      ? update.corretas.map((letter) => String(letter).trim().toUpperCase())
      : [],
  }))

  for (const update of normalizedUpdates) {
    if (ids.has(update.id)) throw new Error('O mesmo gabarito foi recebido mais de uma vez.')
    ids.add(update.id)
    const question = current.find((item) => item.id === update.id)
    if (!question) throw new Error('A questao nao foi encontrada no banco.')
    if (question.corretas?.length) throw new Error('Uma questao selecionada ja possui gabarito e foi preservada.')
    if (!update.corretas.length) throw new Error('Selecione pelo menos uma resposta correta.')
    if (new Set(update.corretas).size !== update.corretas.length) {
      throw new Error('O gabarito contem alternativas duplicadas.')
    }
    const invalid = update.corretas.find((letter) => !question.opcoes.some((option) => option.letra === letter))
    if (invalid) throw new Error(`A alternativa ${invalid} nao existe nesta questao.`)
    if (question.tipo !== 'MULTIPLA' && update.corretas.length !== 1) {
      throw new Error('Esta questao permite apenas uma resposta correta.')
    }
  }

  const updated = current.map((question) => {
    const match = normalizedUpdates.find((update) => update.id === question.id)
    return match ? { ...question, corretas: match.corretas } : question
  })
  await writeBank(updated)
  return normalizedUpdates.length
}

export const storageService = {
  async getQuestions() {
    return readBank()
  },
  async addQuestions(newQuestions) {
    const current = await readBank()
    const existing = new Set(current.map((q) => q.enunciado.trim().toUpperCase()))
    const additions = []
    for (const question of newQuestions) {
      const normalized = question.enunciado?.trim().toUpperCase()
      if (normalized && !existing.has(normalized)) {
        existing.add(normalized)
        additions.push(question)
      }
    }
    await writeBank([...current, ...additions])
    return { added: additions.length, duplicates: newQuestions.length - additions.length }
  },
  async deleteQuestion(id) {
    const current = await readBank()
    const question = current.find((item) => item.id === id)
    await writeBank(current.filter((question) => question.id !== id))
    await deleteQuestionImages(question?.imageIds)
  },
  async updateQuestionAnswer(id, corretas) {
    return updateAnswerKeys([{ id, corretas }])
  },
  async updateQuestionAnswers(updates) {
    return updateAnswerKeys(updates)
  },
  async clearBank() {
    const current = await readBank()
    await writeBank([])
    await deleteQuestionImages(current.flatMap((question) => question.imageIds || []))
  },
  async exportBankJSON() {
    const questions = await readBank()
    const exported = await Promise.all(questions.map(async (question) => {
      const { imageIds, ...record } = question
      return imageIds?.length ? { ...record, images: await exportQuestionImages(imageIds) } : record
    }))
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'mokao-hcia-banco.json'
    anchor.click()
    URL.revokeObjectURL(url)
  },
  async importBankJSON(file) {
    const text = await file.text()
    let questions
    try {
      questions = JSON.parse(text)
    } catch {
      throw new Error('O arquivo JSON esta corrompido ou invalido.')
    }
    if (!Array.isArray(questions)) throw new Error('O backup deve conter uma lista de questoes.')
    const current = await readBank()
    const existing = new Set(current.map((question) => question.enunciado.trim().toUpperCase()))
    const additions = []
    const savedImageIds = []
    try {
      for (const question of questions) {
        const normalized = question.enunciado?.trim().toUpperCase()
        if (!normalized || existing.has(normalized)) continue
        existing.add(normalized)
        const { images, imageIds: _oldImageIds, ...record } = question
        let newImageIds = []
        if (images !== undefined) {
          if (!Array.isArray(images) || images.some((image) => typeof image !== 'string')) {
            throw new Error(`O backup da questao "${question.enunciado}" contem imagens invalidas.`)
          }
          const stored = await saveQuestionImages(images.map((dataUrl, index) => ({
            pageNumber: index + 1,
            dataUrl,
          })))
          newImageIds = stored.map((image) => image.id)
          savedImageIds.push(...newImageIds)
        }
        additions.push(newImageIds.length ? { ...record, imageIds: newImageIds } : record)
      }
      await writeBank([...current, ...additions])
    } catch (error) {
      await deleteQuestionImages(savedImageIds)
      throw error
    }
    return { added: additions.length, duplicates: questions.length - additions.length }
  },
}
