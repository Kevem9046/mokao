const MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash']
const MAX_REQUEST_BYTES = 4 * 1024 * 1024
const MAX_IMAGE_COUNT = 16
const RATE_WINDOW_MS = 60 * 1000
const MAX_REQUESTS_PER_WINDOW = 8
const requestHistory = new Map()

function respond(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function readBody(req) {
  if (typeof req.body === 'string') return JSON.parse(req.body)
  if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8'))
  return req.body
}

function getRequestSize(body) {
  return Buffer.byteLength(JSON.stringify(body), 'utf8')
}

function isValidImage(image) {
  return image &&
    Number.isInteger(image.pageNumber) &&
    typeof image.dataUrl === 'string' &&
    /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(image.dataUrl)
}

function allowRequest(userId) {
  const now = Date.now()
  const timestamps = (requestHistory.get(userId) || []).filter((time) => now - time < RATE_WINDOW_MS)
  if (timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    requestHistory.set(userId, timestamps)
    return false
  }
  timestamps.push(now)
  requestHistory.set(userId, timestamps)
  return true
}

async function verifyFirebaseToken(idToken) {
  const apiKey = process.env.VITE_FIREBASE_API_KEY
  if (!apiKey) throw new Error('Firebase nao esta configurado no ambiente da Vercel.')

  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) return null

  const result = await response.json()
  return result.users?.[0]?.localId || null
}

async function generateWithGemini({ systemInstruction, prompt, generationConfig, images }) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    const error = new Error('Gemini nao esta configurado. Adicione GEMINI_API_KEY nas variaveis de ambiente da Vercel.')
    error.status = 503
    throw error
  }

  const parts = [{ text: prompt }]
  for (const image of images) {
    const [, mimeType, data] = image.dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i)
    parts.push({ text: `Imagem da pagina ${image.pageNumber} do PDF:` })
    parts.push({ inlineData: { mimeType, data } })
  }

  let lastError
  for (const model of MODELS) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192,
          responseMimeType: generationConfig.responseMimeType === 'application/json'
            ? 'application/json'
            : 'text/plain',
        },
      }),
      signal: AbortSignal.timeout(25000),
    })

    let data
    try {
      data = await response.json()
    } catch {
      const error = new Error(`O Gemini retornou uma resposta invalida (HTTP ${response.status}).`)
      error.status = 502
      throw error
    }

    if (response.ok) {
      const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || ''
      if (!text.trim()) {
        const error = new Error('O Gemini nao retornou uma resposta utilizavel.')
        error.status = 502
        throw error
      }
      return text.trim()
    }

    const detail = typeof data.error?.message === 'string' ? data.error.message.slice(0, 400) : ''
    lastError = new Error(detail
      ? `Erro na API do Gemini (${model}, ${response.status}): ${detail}`
      : `Erro na API do Gemini (${model}, HTTP ${response.status}).`)
    lastError.status = response.status === 503 ? 503 : 502
    if (response.status !== 503) throw lastError
  }
  throw lastError
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return respond(res, 405, { error: 'Metodo nao permitido.' })
  }

  const origin = req.headers.origin
  const host = req.headers.host
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return respond(res, 403, { error: 'Origem nao autorizada.' })
    } catch {
      return respond(res, 403, { error: 'Origem da requisicao invalida.' })
    }
  }

  const authorization = req.headers.authorization || ''
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i)
  if (!tokenMatch) return respond(res, 401, { error: 'Entre na sua conta para usar os recursos de IA.' })

  let userId
  try {
    userId = await verifyFirebaseToken(tokenMatch[1])
  } catch {
    return respond(res, 503, { error: 'Nao foi possivel validar a conta no Firebase. Tente novamente.' })
  }
  if (!userId) return respond(res, 401, { error: 'Sua sessao expirou. Entre novamente para continuar.' })
  if (!allowRequest(userId)) {
    return respond(res, 429, { error: 'Limite de solicitacoes atingido. Aguarde um minuto e tente novamente.' })
  }

  let body
  try {
    body = readBody(req)
  } catch {
    return respond(res, 400, { error: 'O corpo da requisicao nao contem JSON valido.' })
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return respond(res, 400, { error: 'A requisicao esta incompleta.' })
  }
  if (getRequestSize(body) > MAX_REQUEST_BYTES) {
    return respond(res, 413, { error: 'O conteudo esta grande demais. Divida o PDF em partes menores e tente novamente.' })
  }
  if (typeof body.systemInstruction !== 'string' || body.systemInstruction.length > 20000) {
    return respond(res, 400, { error: 'Instrucao do pedido invalida.' })
  }
  if (typeof body.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > 500000) {
    return respond(res, 400, { error: 'Texto da solicitacao invalido ou muito longo.' })
  }
  if (body.images !== undefined && (!Array.isArray(body.images) || body.images.length > MAX_IMAGE_COUNT || body.images.some((image) => !isValidImage(image)))) {
    return respond(res, 400, { error: `Envie no maximo ${MAX_IMAGE_COUNT} imagens validas por solicitacao.` })
  }

  try {
    const text = await generateWithGemini({
      systemInstruction: body.systemInstruction,
      prompt: body.prompt,
      generationConfig: body.generationConfig || {},
      images: body.images || [],
    })
    return respond(res, 200, { text })
  } catch (error) {
    const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 502
    return respond(res, status, { error: error.message || 'Falha ao consultar o Gemini.' })
  }
}
