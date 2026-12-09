import { useRef, useState } from 'react'
import { adminService } from '@/services/admin.service'
import { getErrorMessage } from '@/lib/error'

/** The API's multer limit (`uploads.controller.ts`). */
const MAX_BYTES = 15 * 1024 * 1024
/* Formats the server's sharp build cannot read. iPhone photos are HEIC by
   default, and they failed on the server with a bare "Upload failed". */
const UNSUPPORTED = /^image\/(heic|heif)$/i

/* The service already retried a transient failure once, so what lands here is
   worth naming: the generic line told the admin nothing about what to change. */
function uploadErrorText(err: unknown): string {
  const status = (err as { response?: { status?: number } })?.response?.status
  if (status === 413) return 'This image is larger than 15 MB. Choose a smaller file.'
  if (status === 401 || status === 403) return 'You are not allowed to upload images, or your session ended. Sign in again.'
  const msg = getErrorMessage(err)
  return msg === 'Something went wrong. Please try again.' ? 'Upload failed. Try again.' : `Upload failed: ${msg}`
}

interface Props {
  value: string
  onChange: (url: string) => void
  label?: string
  required?: boolean
  aspectRatio?: string
}

export default function ImageUploadInput({ value, onChange, label = 'Image', required = false, aspectRatio = '16/9' }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    if (!file.type.startsWith('image/')) {
      setError('That file is not an image. Choose a JPG, PNG or WebP.')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    if (UNSUPPORTED.test(file.type)) {
      setError('HEIC photos are not supported. Save it as JPG or PNG and upload that.')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    if (file.size > MAX_BYTES) {
      setError(`This image is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is 15 MB. Choose a smaller file.`)
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    setUploading(true)
    try {
      const url = await adminService.upload.image(file)
      onChange(url)
    } catch (err) {
      setError(uploadErrorText(err))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div>
      <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.5rem', display: 'block' }}>
        {label}{required && <span style={{ color: 'var(--color-error)', marginLeft: '0.25rem' }}>*</span>}
      </label>

      {value ? (
        <div style={{ position: 'relative', display: 'inline-block', marginBottom: '0.75rem', width: 'fit-content', maxWidth: '100%' }}>
          <div style={{
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
            border: '1px solid var(--color-border)',
            aspectRatio,
            width: aspectRatio === '1/1' ? '120px' : '280px',
            maxWidth: '100%',
            background: 'var(--color-surface-raised)',
          }}>
            <img
              src={value}
              alt="preview"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              onError={(e) => { e.currentTarget.style.display = 'none' }}
            />
          </div>
          <button
            type="button"
            onClick={() => onChange('')}
            style={{
              position: 'absolute', top: 4, right: 4,
              width: '1.75rem', height: '1.75rem', borderRadius: '50%',
              background: 'var(--color-error)', color: 'white',
              border: 'none', cursor: 'pointer',
              fontSize: '1rem', lineHeight: 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
            title="Remove image"
          >×</button>
        </div>
      ) : (
        <div
          onClick={() => !uploading && fileRef.current?.click()}
          style={{
            marginBottom: '0.75rem',
            width: aspectRatio === '1/1' ? 'min(120px, 100%)' : 'min(280px, 100%)',
            aspectRatio,
            border: '2px dashed var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: uploading ? 'not-allowed' : 'pointer',
            background: 'var(--color-surface-raised)',
            gap: '0.375rem',
            color: 'var(--color-text-muted)',
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
          <span style={{ fontSize: '0.75rem', fontWeight: 500 }}>{uploading ? 'Uploading…' : 'Click to upload'}</span>
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />

      {!value && (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          style={{
            padding: '0.5rem 1rem',
            background: uploading ? 'var(--color-text-faint)' : 'var(--color-primary)',
            color: 'white', border: 'none',
            borderRadius: 'var(--radius-md)',
            fontWeight: 600, fontSize: '0.8125rem',
            cursor: uploading ? 'not-allowed' : 'pointer',
            fontFamily: 'var(--font-body)',
          }}
        >
          {uploading ? 'Uploading…' : '↑ Upload Image'}
        </button>
      )}

      {error && <p style={{ fontSize: '0.8125rem', color: 'var(--color-error)', marginTop: '0.375rem' }}>{error}</p>}
    </div>
  )
}
