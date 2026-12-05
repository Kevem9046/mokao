import { firebaseService } from './firebaseService'

export async function generateGeminiText(systemInstruction, prompt, generationConfig = {}, images = []) {
  const idToken = await firebaseService.getIdToken()
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ systemInstruction, prompt, generationConfig, images }),
  })

  let data
  try {
    data = await response.json()
  } catch {
    throw new Error(`O servidor de IA retornou uma resposta invalida (HTTP ${response.status}).`)
  }
  if (!response.ok) {
    throw new Error(data.error || `Falha ao consultar o servidor de IA (HTTP ${response.status}).`)
  }
  if (typeof data.text !== 'string' || !data.text.trim()) {
    throw new Error('O servidor de IA nao retornou uma resposta utilizavel.')
  }
  return data.text.trim()
}

export async function formatQuestionsWithAI(rawText, images = []) {
  const systemInstruction = `Receba texto desestruturado de questoes de certificacao. Converta exclusivamente para este formato textual:
[TIPO: UNICA|MULTIPLA|VF] [ASSUNTO: ASSUNTO]
[IMAGEM: 1] ou [IMAGENS: 1, 2] (linha opcional, somente se a questao depender de figuras do PDF)
Enunciado
A) texto
B) texto
...
RESPOSTA: A ou A, B (inclua somente se o texto original informar o gabarito)
Separe questoes por uma ou mais linhas em branco antes da proxima tag [TIPO:. As paginas PDF tem marcadores [PDF_PAGE: n] e imagens correspondentes; quando uma questao depender de figura, diagrama ou topologia visual, inclua [IMAGEM: n] com os numeros das paginas relevantes. Use somente numeros de paginas fornecidos e omita o marcador se a questao nao depender de imagem. Nao use markdown, codigo, introducoes ou comentarios. Para VF use sempre A) Verdadeiro e B) Falso. Normalize tipo e assunto em maiusculas. Nunca invente nem deduza gabaritos ausentes; omita a linha RESPOSTA quando a fonte nao a trouxer.`
  const text = await generateGeminiText(systemInstruction, rawText, {}, images)
  return text.replace(/```(?:text)?|```/gi, '').trim()
}
