import { useEffect, useState } from 'react'
import { getQuestionImageUrls } from '../services/questionImageService'

export default function QuestionImages({ imageIds }) {
  const imageKey = imageIds?.join(',') || ''
  const [images, setImages] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let objectUrls = []
    setImages([])
    setError('')
    if (!imageKey) return undefined

    getQuestionImageUrls(imageKey.split(',')).then((urls) => {
      objectUrls = urls
      if (active) setImages(urls)
      else urls.forEach((url) => URL.revokeObjectURL(url))
    }).catch((reason) => {
      if (active) setError(reason.message)
    })

    return () => {
      active = false
      objectUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [imageKey])

  if (!imageKey) return null
  if (error) return <p className="mt-3 text-xs text-rose-300">{error}</p>
  if (!images.length) return <p className="mt-3 text-xs text-slate-500">Carregando imagem da questao...</p>

  return (
    <figure className="my-4 space-y-3">
      {images.map((src, index) => (
        <img key={src} src={src} alt={`Ilustracao ${index + 1} associada a questao, extraida do PDF`} className="max-h-[34rem] max-w-full rounded-lg border border-slate-700 bg-white object-contain" />
      ))}
      <figcaption className="text-xs text-slate-500">Imagem extraida do PDF</figcaption>
    </figure>
  )
}
