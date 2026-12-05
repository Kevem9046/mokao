const HEADER = /\[TIPO:\s*(UNICA|MULTIPLA|VF)\]\s*\[ASSUNTO:\s*([^\]]+)\]/i
const ALTERNATIVE = /^([A-Z])\)\s*(.+)/i

export function parseQuestions(text) {
  const parsed = []
  const errors = []
  if (!text?.trim()) return { parsed, errors: ['Informe o texto padronizado para validar.'] }

  const blocks = text.trim().split(/\n\s*\n(?=\[TIPO:)/i).map((value) => value.trim()).filter(Boolean)
  blocks.forEach((block, index) => {
    const lines = block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    const headerMatch = lines[0]?.match(HEADER)
    if (!headerMatch) {
      errors.push(`Bloco ${index + 1}: cabeçalho invalido. Use [TIPO: ...] [ASSUNTO: ...].`)
      return
    }
    const tipo = headerMatch[1].toUpperCase()
    const assunto = headerMatch[2].trim().toUpperCase()
    const imagePages = []
    const rest = lines.slice(1).filter((line) => {
      const imageMatch = line.match(/^\[IMAGENS?:\s*(\d+(?:\s*,\s*\d+)*)\]$/i)
      if (!imageMatch) return true
      imagePages.push(...imageMatch[1].split(',').map((page) => Number(page.trim())))
      return false
    })
    const answerIndex = rest.findIndex((line) => /^RESPOSTA:/i.test(line))
    const optionLines = answerIndex < 0 ? rest : rest.slice(0, answerIndex)
    const firstOption = optionLines.findIndex((line) => ALTERNATIVE.test(line))
    if (firstOption < 0) {
      errors.push(`Bloco ${index + 1}: nenhuma alternativa encontrada.`)
      return
    }
    const enunciado = optionLines.slice(0, firstOption).join(' ').trim()
    if (!enunciado) {
      errors.push(`Bloco ${index + 1}: enunciado vazio.`)
      return
    }
    const opcoes = []
    for (const line of optionLines.slice(firstOption)) {
      const match = line.match(ALTERNATIVE)
      if (match) opcoes.push({ letra: match[1].toUpperCase(), texto: match[2].trim() })
    }
    if (opcoes.length < 2) {
      errors.push(`Bloco ${index + 1}: sao necessarias pelo menos duas alternativas.`)
      return
    }

    const answerLine = answerIndex < 0 ? '' : rest[answerIndex]
    const corretas = answerIndex < 0
      ? []
      : answerLine.replace(/^RESPOSTA:\s*/i, '').split(',').map((value) => value.trim().toUpperCase()).filter(Boolean)
    if (answerIndex >= 0 && !corretas.length) {
      errors.push(`Bloco ${index + 1}: gabarito vazio.`)
      return
    }
    const invalid = corretas.find((letter) => !opcoes.some((option) => option.letra === letter))
    if (invalid) {
      errors.push(`Bloco ${index + 1}: gabarito "${invalid}" nao corresponde a uma alternativa.`)
      return
    }
    if (answerIndex >= 0 && tipo === 'UNICA' && corretas.length !== 1) {
      errors.push(`Bloco ${index + 1}: questoes UNICA devem ter apenas uma resposta correta.`)
      return
    }
    if (answerIndex >= 0 && tipo === 'VF' && corretas.length !== 1) {
      errors.push(`Bloco ${index + 1}: questoes VF devem ter apenas uma resposta correta.`)
      return
    }

    parsed.push({
      id: crypto.randomUUID(),
      tipo,
      assunto,
      enunciado,
      opcoes,
      corretas,
      imagePages: [...new Set(imagePages)],
      createdAt: new Date().toISOString(),
    })
  })
  return { parsed, errors }
}
