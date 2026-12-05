import * as pdfjs from 'pdfjs-dist'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

export async function extractPdfPages(file, includeImages = false) {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Selecione um arquivo PDF valido.')
  }

  const data = await file.arrayBuffer()
  const loadingTask = pdfjs.getDocument({ data })
  try {
    const document = await loadingTask.promise
    const pages = []

    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
      const pageData = { pageNumber, text }

      if (includeImages) {
        const baseViewport = page.getViewport({ scale: 1 })
        const scale = Math.min(1.5, 1200 / Math.max(baseViewport.width, baseViewport.height))
        const viewport = page.getViewport({ scale })
        const canvas = window.document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        const context = canvas.getContext('2d')
        if (!context) throw new Error(`Nao foi possivel renderizar a pagina ${pageNumber} do PDF.`)
        await page.render({ canvasContext: context, viewport }).promise
        pageData.imageDataUrl = canvas.toDataURL('image/jpeg', 0.72)
        canvas.width = 0
        canvas.height = 0
      }

      pages.push(pageData)
    }

    return pages
  } finally {
    await loadingTask.destroy()
  }
}

export async function extractTextFromPdf(file) {
  const pages = await extractPdfPages(file)
  return pages.map((page) => page.text).filter(Boolean).join('\n\n')
}

