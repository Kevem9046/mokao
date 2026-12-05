const DATABASE = 'mokao_question_images_v1'
const STORE = 'images'

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Nao foi possivel abrir o armazenamento de imagens.'))
  })
}

function transactionComplete(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error || new Error('Falha ao salvar imagens das questoes.'))
    transaction.onabort = () => reject(transaction.error || new Error('O salvamento das imagens foi cancelado.'))
  })
}

function dataUrlToBlob(dataUrl) {
  const [header, encoded] = dataUrl.split(',')
  const mimeType = header.match(/^data:(image\/[a-z0-9.+-]+);base64$/i)?.[1]
  if (!mimeType || !encoded) throw new Error('Uma imagem do PDF esta em formato invalido.')
  const binary = atob(encoded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new Blob([bytes], { type: mimeType })
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error || new Error('Nao foi possivel ler uma imagem do backup.'))
    reader.readAsDataURL(blob)
  })
}

export async function saveQuestionImages(images) {
  if (!images.length) return []
  const records = images.map((image) => ({
    id: crypto.randomUUID(),
    pageNumber: image.pageNumber,
    blob: dataUrlToBlob(image.dataUrl),
  }))
  const database = await openDatabase()
  const transaction = database.transaction(STORE, 'readwrite')
  const completion = transactionComplete(transaction)
  try {
    records.forEach((record) => transaction.objectStore(STORE).put(record))
    await completion
    return records.map(({ pageNumber, id }) => ({ pageNumber, id }))
  } finally {
    database.close()
  }
}

export async function getQuestionImageUrls(ids) {
  if (!ids?.length) return []
  const database = await openDatabase()
  const transaction = database.transaction(STORE, 'readonly')
  const completion = transactionComplete(transaction)
  const store = transaction.objectStore(STORE)
  const requests = ids.map((id) => new Promise((resolve, reject) => {
    const request = store.get(id)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Nao foi possivel carregar uma imagem da questao.'))
  }))
  let records
  try {
    ;[records] = await Promise.all([Promise.all(requests), completion])
  } finally {
    database.close()
  }
  if (records.some((record) => !record?.blob)) {
    throw new Error('Uma imagem vinculada a esta questao nao foi encontrada neste navegador.')
  }
  return records.map((record) => URL.createObjectURL(record.blob))
}

export async function deleteQuestionImages(ids) {
  if (!ids?.length) return
  const database = await openDatabase()
  const transaction = database.transaction(STORE, 'readwrite')
  const completion = transactionComplete(transaction)
  const store = transaction.objectStore(STORE)
  ids.forEach((id) => store.delete(id))
  try {
    await completion
  } finally {
    database.close()
  }
}

export async function exportQuestionImages(ids) {
  if (!ids?.length) return []
  const database = await openDatabase()
  const transaction = database.transaction(STORE, 'readonly')
  const completion = transactionComplete(transaction)
  const store = transaction.objectStore(STORE)
  const requests = ids.map((id) => new Promise((resolve, reject) => {
    const request = store.get(id)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Nao foi possivel exportar uma imagem da questao.'))
  }))
  let records
  try {
    ;[records] = await Promise.all([Promise.all(requests), completion])
  } finally {
    database.close()
  }
  if (records.some((record) => !record?.blob)) {
    throw new Error('Uma imagem vinculada a esta questao nao foi encontrada neste navegador.')
  }
  return Promise.all(records.map((record) => blobToDataUrl(record.blob)))
}
