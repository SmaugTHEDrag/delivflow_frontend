import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import {
  useGetProjectQuery,
  useGetWorkspaceQuery,
  useListProjectMembersQuery,
} from './workspaceApi'
import {
  useAddInvoiceItemMutation,
  useDeleteInvoiceMutation,
  useGetInvoiceQuery,
  useIssueInvoiceMutation,
  useRemoveInvoiceItemMutation,
  useListInvoicePaymentsQuery,
  useRecordInvoicePaymentMutation,
  useReverseInvoicePaymentMutation,
  useUpdateInvoiceMutation,
  useUpdateInvoiceItemMutation,
  useVoidInvoiceMutation,
} from './invoiceApi'
import {
  invoicePaymentStatusLabel,
  invoiceStatusPresentation,
  type InvoiceItem,
  type InvoicePaymentMethod,
} from './invoiceTypes'
import { formatCurrencyAmount } from '@/utils/currency'
import { PageFrame, PageHeader, StatusBadge, Surface, Tooltip } from '@/components/AuthenticatedPage'
import ConfirmDialog from '@/components/ConfirmDialog'
import PaginationControls from '@/components/PaginationControls'
import { getApiErrorMessage } from '@/utils/apiError'
import InvoicePdfDownloadButton from './InvoicePdfDownloadButton'

const editSchema = z.object({
  clientUserId: z.string().min(1, 'Select a client.'),
  dueDate: z.string().optional(),
  description: z.string().trim().max(20000, 'Use 20,000 characters or fewer.'),
})

const itemSchema = z.object({
  name: z.string().trim().min(1, 'Enter an item name.').max(200, 'Use 200 characters or fewer.'),
  description: z.string().trim().max(2000, 'Use 2,000 characters or fewer.'),
  quantity: z.string().regex(/^(?:\d{1,9})(?:\.\d{1,3})?$/, 'Enter a quantity with up to 3 decimal places.'),
  unitPrice: z.string().regex(/^(?:\d{1,13})(?:\.\d{1,2})?$/, 'Enter a price with up to 13 integer digits and 2 decimal places.'),
})

const paymentSchema = z.object({
  amount: z.string().regex(/^(?:\d{1,17})(?:\.\d{1,2})?$/, 'Enter an amount with up to 2 decimal places.'),
  paymentDate: z.string().min(1, 'Select a payment date.'),
  paymentMethod: z.enum(['BANK_TRANSFER', 'CASH', 'CARD', 'OTHER']),
  referenceNumber: z.string().trim().max(100, 'Use 100 characters or fewer.'),
  note: z.string().trim().max(20000, 'Use 20,000 characters or fewer.'),
})

function errorText(error: unknown) {
  return getApiErrorMessage(error, 'The operation could not be completed.')
}

const PAYMENTS_PAGE_SIZE = 50

type PendingInvoiceAction =
  | { type: 'deleteDraft' }
  | { type: 'issue' }
  | { type: 'removeItem'; itemId: string; itemName: string }
  | {
      type: 'recordPayment'
      changes: {
        amount: string
        paymentDate: string
        paymentMethod: InvoicePaymentMethod
        referenceNumber: string | null
        note: string | null
      }
    }
  | { type: 'reversePayment'; paymentId: string; amount: string | number }

function InvoiceDetailsPage() {
  const { workspaceId = '', projectId = '', invoiceId = '' } = useParams()
  const navigate = useNavigate()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: project } = useGetProjectQuery({ workspaceId, projectId })
  const { currentData: members = [] } = useListProjectMembersQuery({ workspaceId, projectId })
  const { data: invoice, isLoading, isError } =
    useGetInvoiceQuery({ workspaceId, projectId, invoiceId })
  const [updateInvoice, updateState] = useUpdateInvoiceMutation()
  const [deleteInvoice, deleteState] = useDeleteInvoiceMutation()
  const [issueInvoice, issueState] = useIssueInvoiceMutation()
  const [voidInvoice, voidState] = useVoidInvoiceMutation()
  const [addItem, addItemState] = useAddInvoiceItemMutation()
  const [updateItem, updateItemState] = useUpdateInvoiceItemMutation()
  const [removeItem, removeItemState] = useRemoveInvoiceItemMutation()
  const [paymentsPage, setPaymentsPage] = useState(0)
  const {
    data: paymentHistory,
    isLoading: paymentHistoryLoading,
    isError: paymentHistoryError,
    refetch: refetchPaymentHistory,
  } = useListInvoicePaymentsQuery(
    { workspaceId, projectId, invoiceId, page: paymentsPage, size: PAYMENTS_PAGE_SIZE },
    { skip: !invoice || invoice.status === 'DRAFT' },
  )
  const [recordPayment, recordPaymentState] = useRecordInvoicePaymentMutation()
  const [reversePayment, reversePaymentState] = useReverseInvoicePaymentMutation()
  const [editing, setEditing] = useState(false)
  const [addingItem, setAddingItem] = useState(false)
  const [editingItem, setEditingItem] = useState<InvoiceItem | null>(null)
  const [voidOpen, setVoidOpen] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingInvoiceAction | null>(null)
  const [error, setError] = useState('')

  const self = members.find((member) => member.keycloakId === currentUser?.sub)
  const workspaceManager = workspace?.currentUserRole === 'OWNER'
    || workspace?.currentUserRole === 'ADMIN'
  const projectManager = self?.role === 'ADMIN' || self?.role === 'AGENCY_OWNER'
  const canManage = workspaceManager || projectManager
  const busy = updateState.isLoading || deleteState.isLoading || issueState.isLoading
    || voidState.isLoading || addItemState.isLoading || updateItemState.isLoading
    || removeItemState.isLoading || recordPaymentState.isLoading || reversePaymentState.isLoading

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const parsed = editSchema.safeParse({
      clientUserId: String(form.get('clientUserId') ?? ''),
      dueDate: String(form.get('dueDate') ?? ''),
      description: String(form.get('description') ?? ''),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the form.')
      return
    }
    void updateInvoice({
      workspaceId,
      projectId,
      invoiceId,
      changes: {
        clientUserId: parsed.data.clientUserId,
        dueDate: parsed.data.dueDate || null,
        description: parsed.data.description || null,
      },
    }).unwrap()
      .then(() => setEditing(false))
      .catch((unknownError: unknown) => setError(errorText(unknownError)))
  }

  function submitItem(event: FormEvent<HTMLFormElement>, item?: InvoiceItem) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const parsed = itemSchema.safeParse({
      name: String(form.get('name') ?? ''),
      description: String(form.get('description') ?? ''),
      quantity: String(form.get('quantity') ?? ''),
      unitPrice: String(form.get('unitPrice') ?? ''),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the item fields.')
      return
    }
    if (item) {
      void updateItem({
        workspaceId,
        projectId,
        invoiceId,
        itemId: item.id,
        changes: {
          name: parsed.data.name,
          description: parsed.data.description || null,
          quantity: parsed.data.quantity,
          unitPrice: parsed.data.unitPrice,
        },
      }).unwrap()
        .then(() => setEditingItem(null))
        .catch((unknownError: unknown) => setError(errorText(unknownError)))
      return
    }
    void addItem({
      workspaceId,
      projectId,
      invoiceId,
      changes: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        quantity: parsed.data.quantity,
        unitPrice: parsed.data.unitPrice,
      },
    }).unwrap()
      .then(() => setAddingItem(false))
      .catch((unknownError: unknown) => setError(errorText(unknownError)))
  }

  function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const parsed = paymentSchema.safeParse({
      amount: String(form.get('amount') ?? ''),
      paymentDate: String(form.get('paymentDate') ?? ''),
      paymentMethod: String(form.get('paymentMethod') ?? ''),
      referenceNumber: String(form.get('referenceNumber') ?? ''),
      note: String(form.get('note') ?? ''),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the payment fields.')
      return
    }
    setPendingAction({
      type: 'recordPayment',
      changes: {
        amount: parsed.data.amount,
        paymentDate: parsed.data.paymentDate,
        paymentMethod: parsed.data.paymentMethod as InvoicePaymentMethod,
        referenceNumber: parsed.data.referenceNumber || null,
        note: parsed.data.note || null,
      },
    })
  }

  if (isLoading) return <main className="mx-auto max-w-[980px] px-5 py-8 text-sm text-slate-500">Loading invoice...</main>
  if (isError || !invoice) {
    return (
      <main className="mx-auto max-w-[980px] px-5 py-8">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          Invoice could not be loaded.
        </div>
      </main>
    )
  }

  const clients = members.filter((member) => member.role === 'CLIENT')

  return (
    <PageFrame maxWidth="980px">
      <PageHeader
        eyebrow={invoice.projectName || project?.name || 'Project'}
        title={invoice.invoiceNumber || (invoice.status === 'DRAFT' ? 'Draft Invoice' : 'Invoice')}
        description={invoice.description || 'No description'}
        actions={
          <div className="flex flex-wrap gap-2">
            <InvoicePdfDownloadButton
              workspaceId={workspaceId}
              projectId={projectId}
              invoiceId={invoiceId}
              invoiceNumber={invoice.invoiceNumber}
              invoiceStatus={invoice.status}
            />
            {canManage && invoice.status === 'DRAFT' && (
              <>
                <button type="button" disabled={busy} onClick={() => setEditing(true)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Edit Invoice</button>
                <button type="button" disabled={busy} onClick={() => setPendingAction({ type: 'deleteDraft' })} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Delete</button>
                <Tooltip text="Officially issue this invoice. Once issued, its details and amounts can no longer be edited." className="shrink-0">
                  <button type="button" disabled={busy} onClick={() => {
                    if ((invoice.items ?? []).length === 0) {
                      setError('Add at least one invoice item before issuing.')
                      return
                    }
                    setPendingAction({ type: 'issue' })
                  }} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Issue Invoice</button>
                </Tooltip>
              </>
            )}
            {canManage && invoice.status === 'ISSUED' && (
              <>
                <button type="button" disabled={busy} onClick={() => setPaymentOpen(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Record Payment</button>
                <button type="button" disabled={busy} onClick={() => setVoidOpen(true)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Cancel Invoice</button>
              </>
            )}
          </div>
        }
      />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <Surface className="p-5 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-950">Invoice details</h2>
          <StatusBadge
            tone={invoice.status === 'ISSUED' ? 'blue' : invoice.status === 'VOID' ? 'red' : 'slate'}
            tooltip={invoiceStatusPresentation[invoice.status].tooltip}
          >
            {invoiceStatusPresentation[invoice.status].label}
          </StatusBadge>
        </div>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs font-semibold uppercase text-slate-400">Client</dt><dd className="mt-1 text-sm text-slate-800">{invoice.clientName || 'Unknown client'}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-400">Client email</dt><dd className="mt-1 text-sm text-slate-800">{invoice.clientEmail || 'No email'}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-400">Issue date</dt><dd className="mt-1 text-sm text-slate-800">{invoice.issueDate || 'Not issued'}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-400">Due date</dt><dd className="mt-1 text-sm text-slate-800">{invoice.dueDate || 'No due date'}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-400">Workspace</dt><dd className="mt-1 text-sm text-slate-800">{invoice.workspaceName || 'Unknown workspace'}</dd></div>
          <div><dt className="text-xs font-semibold uppercase text-slate-400">Project</dt><dd className="mt-1 text-sm text-slate-800">{invoice.projectName || 'Unknown project'}</dd></div>
          {invoice.status === 'ISSUED' && (
            <>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Amount paid</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{formatCurrencyAmount(invoice.amountPaid, invoice.currencyCode)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Outstanding balance</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{formatCurrencyAmount(invoice.outstandingBalance, invoice.currencyCode)}</dd></div>
              <div><dt className="text-xs font-semibold uppercase text-slate-400">Payment status</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{invoicePaymentStatusLabel(invoice.paymentStatus)}</dd></div>
            </>
          )}
        </dl>
        <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
          Created {new Date(invoice.createdAt).toLocaleString()} · Updated {new Date(invoice.updatedAt).toLocaleString()}
        </div>
        {invoice.status === 'VOID' && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Cancelled {invoice.voidedAt ? new Date(invoice.voidedAt).toLocaleString() : ''}. Reason: {invoice.voidReason}
          </div>
        )}
      </Surface>

      {(addingItem || editingItem) && invoice.status === 'DRAFT' && (
        <Surface className="mt-5 p-5">
          <h2 className="font-semibold text-slate-950">{editingItem ? 'Edit invoice item' : 'Add invoice item'}</h2>
          <form
            className="mt-4 grid gap-4 md:grid-cols-2"
            onSubmit={(event) => submitItem(event, editingItem ?? undefined)}
          >
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Name
              <input
                name="name"
                defaultValue={editingItem?.name ?? ''}
                maxLength={200}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Description <span className="font-normal text-slate-400">(optional)</span>
              <textarea
                name="description"
                defaultValue={editingItem?.description ?? ''}
                maxLength={2000}
                rows={2}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Quantity
              <input
                name="quantity"
                type="text"
                inputMode="decimal"
                defaultValue={editingItem?.quantity ?? '1'}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Unit price
              <input
                name="unitPrice"
                type="text"
                inputMode="decimal"
                defaultValue={editingItem?.unitPrice ?? '0.00'}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            <div className="md:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddingItem(false)
                  setEditingItem(null)
                }}
                className="rounded-lg px-4 py-2 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addItemState.isLoading || updateItemState.isLoading}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {editingItem ? 'Save item' : 'Add item'}
              </button>
            </div>
          </form>
        </Surface>
      )}

      <Surface className="mt-5 p-5 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-950">Invoice items</h2>
          {canManage && invoice.status === 'DRAFT' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError('')
                setAddingItem(true)
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
            >
              Add item
            </button>
          )}
        </div>
        {(invoice.items ?? []).length === 0 ? (
          <p className="mt-5 rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
            No invoice items yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-400">
                  <th className="px-2 py-3">Item</th>
                  <th className="px-2 py-3">Quantity</th>
                  <th className="px-2 py-3">Unit price</th>
                  <th className="px-2 py-3 text-right">Line total</th>
                  {canManage && invoice.status === 'DRAFT' && <th className="px-2 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {(invoice.items ?? []).map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-2 py-4 align-top">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      {item.description && <p className="mt-1 max-w-md text-xs text-slate-500">{item.description}</p>}
                    </td>
                    <td className="px-2 py-4 align-top text-slate-700">{item.quantity}</td>
                    <td className="px-2 py-4 align-top text-slate-700">{formatCurrencyAmount(item.unitPrice, invoice.currencyCode)}</td>
                    <td className="px-2 py-4 align-top text-right font-semibold text-slate-950">{formatCurrencyAmount(item.lineTotal, invoice.currencyCode)}</td>
                    {canManage && invoice.status === 'DRAFT' && (
                      <td className="px-2 py-4 align-top">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setError('')
                              setEditingItem(item)
                            }}
                            className="text-xs font-semibold text-blue-700 disabled:opacity-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setPendingAction({ type: 'removeItem', itemId: item.id, itemName: item.name })}
                            className="text-xs font-semibold text-red-700 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationControls
              page={paymentsPage}
              pageSize={PAYMENTS_PAGE_SIZE}
              itemCount={paymentHistory?.payments.length ?? 0}
              loading={paymentHistoryLoading}
              onPageChange={setPaymentsPage}
            />
          </div>
        )}
        <dl className="mt-5 ml-auto grid max-w-xs gap-2 border-t border-slate-100 pt-4 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-slate-500">Subtotal</dt><dd className="font-semibold">{formatCurrencyAmount(invoice.subtotal, invoice.currencyCode)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="font-semibold text-slate-900">Total</dt><dd className="font-bold text-slate-950">{formatCurrencyAmount(invoice.total, invoice.currencyCode)}</dd></div>
        </dl>
      </Surface>

      <Surface className="mt-5 p-5 md:p-6">
        <h2 className="text-sm font-bold text-slate-950">Payment history</h2>
        {paymentHistoryError && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Payment history could not be loaded.
            <button type="button" onClick={() => void refetchPaymentHistory()} className="ml-2 font-semibold underline">Try again</button>
          </p>
        )}
        {paymentHistoryLoading && <p className="mt-4 text-sm text-slate-500">Loading payment history...</p>}
        {!paymentHistoryLoading && !paymentHistoryError && (paymentHistory?.payments ?? []).length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
            No payments recorded.
          </p>
        ) : !paymentHistoryLoading && !paymentHistoryError ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-400">
                  <th className="px-2 py-3">Date</th>
                  <th className="px-2 py-3">Amount</th>
                  <th className="px-2 py-3">Method</th>
                  <th className="px-2 py-3">Reference</th>
                  {canManage && invoice.status === 'ISSUED' && <th className="px-2 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {paymentHistory?.payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-2 py-4 text-slate-700">{payment.paymentDate}</td>
                    <td className="px-2 py-4 font-semibold text-slate-950">{formatCurrencyAmount(payment.amount, invoice.currencyCode)}</td>
                    <td className="px-2 py-4 text-slate-700">{payment.paymentMethod.replaceAll('_', ' ')}</td>
                    <td className="px-2 py-4 text-slate-700">{payment.referenceNumber || '—'}</td>
                    {canManage && invoice.status === 'ISSUED' && (
                      <td className="px-2 py-4 text-right">
                        {payment.reversedAt ? (
                          <span className="text-xs font-semibold text-slate-500">Reversed</span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setPendingAction({
                              type: 'reversePayment',
                              paymentId: payment.id,
                              amount: payment.amount,
                            })}
                            className="text-xs font-semibold text-red-700 disabled:opacity-50"
                          >
                            Reverse
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationControls
              page={paymentsPage}
              pageSize={PAYMENTS_PAGE_SIZE}
              itemCount={paymentHistory?.payments.length ?? 0}
              loading={paymentHistoryLoading}
              onPageChange={setPaymentsPage}
            />
          </div>
        ) : null}
      </Surface>

      {paymentOpen && invoice.status === 'ISSUED' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4">
          <form className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl" onSubmit={submitPayment}>
            <h2 className="text-lg font-semibold text-slate-900">Record Payment</h2>
            <div className="mt-4 grid gap-4">
              <label className="text-sm font-medium text-slate-700">
                Amount ({invoice.currencyCode})
                <input name="amount" type="text" inputMode="decimal" defaultValue="" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Payment date
                <input name="paymentDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Payment method
                <select name="paymentMethod" defaultValue="BANK_TRANSFER" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Reference number <span className="font-normal text-slate-400">(optional)</span>
                <input name="referenceNumber" maxLength={100} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Note <span className="font-normal text-slate-400">(optional)</span>
                <textarea name="note" maxLength={20000} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setPaymentOpen(false)} className="rounded-lg px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button type="submit" disabled={recordPaymentState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Record Payment</button>
            </div>
          </form>
        </div>
      )}

      {editing && invoice.status === 'DRAFT' && (
        <Surface className="mt-5 p-5">
          <h2 className="font-semibold text-slate-950">Edit Invoice</h2>
          <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={saveEdit}>
            <label className="text-sm font-medium text-slate-700">
              Client
              <select name="clientUserId" defaultValue={invoice.clientUserId} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm">
                {clients.map((client) => (
                  <option key={client.userId} value={client.userId}>{client.fullName || client.email}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Due date
              <input name="dueDate" type="date" defaultValue={invoice.dueDate ?? ''} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Description
              <textarea name="description" defaultValue={invoice.description ?? ''} maxLength={20000} rows={3} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <div className="md:col-span-2 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button type="submit" disabled={updateState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save Draft</button>
            </div>
          </form>
        </Surface>
      )}

      {voidOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4">
          <form
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
            onSubmit={(event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const reason = String(form.get('reason') ?? '').trim()
              if (!reason) {
                setError('Enter a void reason.')
                return
              }
              setError('')
              void voidInvoice({ workspaceId, projectId, invoiceId, reason }).unwrap()
                .then(() => setVoidOpen(false))
                .catch((unknownError: unknown) => setError(errorText(unknownError)))
            }}
          >
            <h2 className="text-lg font-semibold text-slate-900">Cancel Invoice</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              This invoice will no longer be payable and will remain available for historical reference.
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Reason
              <textarea name="reason" required rows={3} maxLength={20000} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setVoidOpen(false)} className="rounded-lg px-4 py-2 text-sm text-slate-600">Cancel</button>
              <button type="submit" disabled={voidState.isLoading} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Cancel Invoice</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === 'deleteDraft'
            ? 'Delete draft invoice'
            : pendingAction?.type === 'issue'
              ? 'Issue invoice'
              : pendingAction?.type === 'removeItem'
                ? 'Remove invoice item'
                : pendingAction?.type === 'recordPayment'
                  ? 'Record payment'
                  : 'Reverse payment'
        }
        description={
          pendingAction?.type === 'deleteDraft'
            ? 'Delete this draft invoice? This action cannot be undone.'
            : pendingAction?.type === 'issue'
              ? 'Issue this invoice and assign an official number? Once issued, details and line items cannot be edited.'
              : pendingAction?.type === 'removeItem'
                ? `Remove "${pendingAction.itemName}" from this draft invoice?`
                : pendingAction?.type === 'recordPayment'
                  ? `Record a payment of ${formatCurrencyAmount(pendingAction.changes.amount, invoice.currencyCode)}?`
                  : pendingAction?.type === 'reversePayment'
                    ? `Reverse the ${formatCurrencyAmount(pendingAction.amount, invoice.currencyCode)} payment? Provide a reason for the audit log.`
                    : ''
        }
        confirmLabel={
          pendingAction?.type === 'deleteDraft'
            ? 'Delete draft'
            : pendingAction?.type === 'issue'
              ? 'Issue invoice'
              : pendingAction?.type === 'removeItem'
                ? 'Remove item'
                : pendingAction?.type === 'recordPayment'
                  ? 'Record payment'
                  : 'Reverse payment'
        }
        tone={pendingAction?.type === 'issue' || pendingAction?.type === 'recordPayment' ? 'primary' : 'danger'}
        busy={busy}
        inputLabel={pendingAction?.type === 'reversePayment' ? 'Reversal reason' : undefined}
        inputPlaceholder={pendingAction?.type === 'reversePayment' ? 'Enter the reason for reversing this payment' : undefined}
        inputRequired={pendingAction?.type === 'reversePayment'}
        onCancel={() => setPendingAction(null)}
        onConfirm={(inputValue) => {
          if (!pendingAction) return
          const action = pendingAction
          setError('')
          if (action.type === 'deleteDraft') {
            void deleteInvoice({ workspaceId, projectId, invoiceId }).unwrap()
              .then(() => {
                setPendingAction(null)
                navigate(`/workspaces/${workspaceId}/projects/${projectId}/invoices`, { replace: true })
              })
              .catch((unknownError: unknown) => {
                setPendingAction(null)
                setError(errorText(unknownError))
              })
          } else if (action.type === 'issue') {
            void issueInvoice({ workspaceId, projectId, invoiceId }).unwrap()
              .then(() => setPendingAction(null))
              .catch((unknownError: unknown) => {
                setPendingAction(null)
                setError(errorText(unknownError))
              })
          } else if (action.type === 'removeItem') {
            void removeItem({ workspaceId, projectId, invoiceId, itemId: action.itemId }).unwrap()
              .then(() => setPendingAction(null))
              .catch((unknownError: unknown) => {
                setPendingAction(null)
                setError(errorText(unknownError))
              })
          } else if (action.type === 'recordPayment') {
            void recordPayment({ workspaceId, projectId, invoiceId, changes: action.changes }).unwrap()
              .then(() => {
                setPendingAction(null)
                setPaymentOpen(false)
              })
              .catch((unknownError: unknown) => {
                setPendingAction(null)
                setError(errorText(unknownError))
              })
          } else if (action.type === 'reversePayment') {
            void reversePayment({
              workspaceId,
              projectId,
              invoiceId,
              paymentId: action.paymentId,
              changes: { reason: (inputValue ?? '').trim() },
            }).unwrap()
              .then(() => setPendingAction(null))
              .catch((unknownError: unknown) => {
                setPendingAction(null)
                setError(errorText(unknownError))
              })
          }
        }}
      />
    </PageFrame>
  )
}

export default InvoiceDetailsPage
