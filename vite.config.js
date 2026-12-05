import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import geminiHandler from './api/gemini.js'

function localGeminiApiPlugin() {
  return {
    name: 'local-gemini-api',
    configureServer(server) {
      server.middlewares.use('/api/gemini', (req, res, next) => {
        if (req.method !== 'POST') return geminiHandler(req, res)

        const chunks = []
        let size = 0
        let tooLarge = false
        req.on('data', (chunk) => {
          size += chunk.length
          if (size > 4 * 1024 * 1024) {
            tooLarge = true
            chunks.length = 0
            return
          }
          if (!tooLarge) chunks.push(chunk)
        })
        req.on('end', async () => {
          if (tooLarge) {
            res.statusCode = 413
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: 'O conteudo esta grande demais. Divida o PDF em partes menores e tente novamente.' }))
            return
          }
          try {
            req.body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          } catch {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: 'O corpo da requisicao nao contem JSON valido.' }))
            return
          }
          await geminiHandler(req, res)
        })
        req.on('error', (error) => {
          if (!res.writableEnded) next(error)
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (mode === 'development') {
    process.env.GEMINI_API_KEY ||= env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || ''
    process.env.VITE_FIREBASE_API_KEY ||= env.VITE_FIREBASE_API_KEY || ''
  }

  return {
    plugins: [react(), ...(mode === 'development' ? [localGeminiApiPlugin()] : [])],
  }
})
