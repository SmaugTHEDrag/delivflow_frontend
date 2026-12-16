import { useState } from 'react'
import { Download } from 'lucide-react'
import { useDownloadInvoicePdfMutation } from './invoiceApi'

interface InvoicePdfDownloadButtonProps {
  workspaceId: string
  projectId: string
  invoiceId: string
  invoiceNumber: string | null
  invoiceStatus: 'DRAFT' | 'ISSUED' | 'VOID'
}

export function invoicePdfFilename(invoiceNumber: string | null) {
  const safeNumber = invoiceNumber
    ?.replace(/[^A-Za-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return `${safeNumber || 'invoice'}.pdf`
}

function InvoicePdfDownloadButton({
  workspaceId,
  projectId,
  invoiceId,
  invoiceNumber,
  invoiceStatus,
}: InvoicePdfDownloadButtonProps) {
  const [downloadPdf, { isLoading }] = useDownloadInvoicePdfMutation()
  const [error, setError] = useState('')

  if (invoiceStatus !== 'ISSUED') return null

  async function download() {
    setError('')
    try {
      const blob = await downloadPdf({ workspaceId, projectId, invoiceId }).unwrap()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = invoicePdfFilename(invoiceNumber)
      try {
        document.body.append(link)
        link.click()
      } finally {
        link.remove()
        URL.revokeObjectURL(objectUrl)
      }
    } catch {
      setError('The invoice PDF could not be downloaded. Please try again.')
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={isLoading}
        onClick={() => void download()}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download size={16} />
        {isLoading ? 'Generating PDF...' : error ? 'Try again' : 'Download PDF'}
      </button>
      {error && <p role="alert" className="max-w-64 text-right text-xs text-red-700">{error}</p>}
    </div>
  )
}

export default InvoicePdfDownloadButton
