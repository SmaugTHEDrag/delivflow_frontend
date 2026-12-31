import { useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { z } from 'zod'
import { useGetCurrentUserQuery } from '@/features/auth/authApi'
import {
  useGetProjectQuery,
  useGetWorkspaceQuery,
  useListProjectMembersQuery,
} from './workspaceApi'
import { useCreateInvoiceMutation, useListInvoicesQuery } from './invoiceApi'
import { formatCurrencyAmount } from '@/utils/currency'
import { invoicePaymentStatusLabel, invoiceStatusPresentation, type InvoiceStatus } from './invoiceTypes'
import { EmptyState, PageFrame, PageHeader, StatusBadge, Surface } from '@/components/AuthenticatedPage'
import PaginationControls from '@/components/PaginationControls'
import ContextualTooltip from '@/features/onboarding/ContextualTooltip'

const INVOICES_PAGE_SIZE = 50

const invoiceSchema = z.object({
  clientUserId: z.string().min(1, 'Select a client.'),
  dueDate: z.string().optional(),
  description: z.string().trim().max(20000, 'Use 20,000 characters or fewer.'),
})

function errorText(error: unknown) {
  if (typeof error === 'object' && error && 'data' in error) {
    const data = (error as { data?: { message?: string } }).data
    if (data?.message) return data.message
  }
  return 'The invoice could not be saved.'
}

function statusTone(status: InvoiceStatus) {
  if (status === 'ISSUED') return 'blue' as const
  if (status === 'VOID') return 'red' as const
  return 'slate' as const
}

function InvoicesPage() {
  const { workspaceId = '', projectId = '' } = useParams()
  const { currentData: currentUser } = useGetCurrentUserQuery()
  const { currentData: workspace } = useGetWorkspaceQuery(workspaceId)
  const { currentData: project } = useGetProjectQuery({ workspaceId, projectId })
  const { currentData: members = [] } = useListProjectMembersQuery({ workspaceId, projectId })
  const [page, setPage] = useState(0)
  const {
    data: invoices = [],
    isLoading,
    isError,
    refetch,
  } = useListInvoicesQuery({ workspaceId, projectId, page, size: INVOICES_PAGE_SIZE })
  const [createInvoice, createState] = useCreateInvoiceMutation()
  const [showCreate, setShowCreate] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'ALL' | InvoiceStatus>('ALL')
  const [validationError, setValidationError] = useState('')
  const [requestError, setRequestError] = useState('')

  const self = members.find((member) => member.keycloakId === currentUser?.sub)
  const workspaceManager = workspace?.currentUserRole === 'OWNER'
    || workspace?.currentUserRole === 'ADMIN'
  const projectManager = self?.role === 'ADMIN' || self?.role === 'AGENCY_OWNER'
  const canManage = workspaceManager || projectManager
  const isClient = self?.role === 'CLIENT'
  const clients = members.filter((member) => member.role === 'CLIENT')

  const visibleInvoices = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    return invoices
      .filter((invoice) => status === 'ALL' || invoice.status === status)
      .filter((invoice) =>
        !term
        || (invoice.invoiceNumber ?? '').toLocaleLowerCase().includes(term)
        || (invoice.clientName ?? '').toLocaleLowerCase().includes(term)
        || (invoice.description ?? '').toLocaleLowerCase().includes(term))
  }, [invoices, search, status])

  function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setValidationError('')
    setRequestError('')
    const form = new FormData(event.currentTarget)
    const parsed = invoiceSchema.safeParse({
      clientUserId: String(form.get('clientUserId') ?? ''),
      dueDate: String(form.get('dueDate') ?? ''),
      description: String(form.get('description') ?? ''),
    })
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Check the form.')
      return
    }
    void createInvoice({
      workspaceId,
      projectId,
      changes: {
        clientUserId: parsed.data.clientUserId,
        dueDate: parsed.data.dueDate || null,
        description: parsed.data.description || null,
      },
    }).unwrap()
      .then(() => setShowCreate(false))
      .catch((error: unknown) => setRequestError(errorText(error)))
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow={project?.name ?? 'Project'}
        title="Invoices"
        description={isClient
          ? 'View issued invoices for this project.'
          : 'Create and manage project invoices.'}
        actions={canManage && project?.status !== 'ARCHIVED' ? (
          <ContextualTooltip
            id="invoices"
            align="right"
            title="Project invoicing"
            description="Draft invoices stay editable until issued. Record payments after issuing."
            when={!isLoading && !isError && !showCreate}
          >
            <button
              type="button"
              onClick={() => {
                setValidationError('')
                setRequestError('')
                setShowCreate(true)
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={17} /> Create Invoice
            </button>
          </ContextualTooltip>
        ) : undefined}
      />

      {(!canManage || project?.status === 'ARCHIVED') && (
        <ContextualTooltip
          id="invoices"
          title="Project invoices"
          description="View issued invoices, payment progress, and downloadable PDFs for this project."
          when={!isLoading && !isError}
          className="mb-5"
        />
      )}

      {showCreate && (
        <Surface className="mb-5 p-5">
          <h2 className="font-semibold text-slate-950">Create Invoice</h2>
          <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={submitCreate}>
            <label className="text-sm font-medium text-slate-700">
              Client
              <select
                name="clientUserId"
                disabled={createState.isLoading}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="">Select a client</option>
                {clients.map((client) => (
                  <option key={client.userId} value={client.userId}>
                    {client.fullName || client.email}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Due date <span className="font-normal text-slate-400">(optional)</span>
              <input
                name="dueDate"
                type="date"
                disabled={createState.isLoading}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Description <span className="font-normal text-slate-400">(optional)</span>
              <textarea
                name="description"
                rows={3}
                maxLength={20000}
                disabled={createState.isLoading}
                className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            {(validationError || requestError) && (
              <p role="alert" className="md:col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {validationError || requestError}
              </p>
            )}
            <div className="md:col-span-2 flex justify-end gap-2">
              <button type="button" disabled={createState.isLoading} onClick={() => setShowCreate(false)} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">Cancel</button>
              <button type="submit" disabled={createState.isLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {createState.isLoading ? 'Creating...' : 'Create Invoice'}
              </button>
            </div>
          </form>
        </Surface>
      )}

      <Surface className="p-4">
        <div className={`grid gap-3 ${isClient ? '' : 'md:grid-cols-[minmax(0,1fr)_180px]'}`}>
          <label className="relative block">
            <span className="sr-only">Search invoices</span>
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoices"
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm"
            />
          </label>
          {!isClient && (
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as 'ALL' | InvoiceStatus)}
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
            >
              <option value="ALL">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ISSUED">Issued</option>
              <option value="VOID">Cancelled</option>
            </select>
          )}
        </div>
      </Surface>

      {isLoading && <div className="mt-5 rounded-xl bg-white p-8 text-center text-sm text-slate-500">Loading invoices...</div>}
      {isError && (
        <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          Invoices could not be loaded.
          <button type="button" onClick={() => void refetch()} className="ml-2 font-semibold underline">Try again</button>
        </div>
      )}
      {!isLoading && !isError && visibleInvoices.length === 0 && (
        <div className="mt-5">
          <EmptyState
            title={isClient
              ? 'No issued invoices yet'
              : invoices.length === 0 ? 'No invoices yet' : 'No matching invoices'}
            description={isClient
              ? 'Issued invoices for this project will appear here.'
              : invoices.length === 0
                ? 'Create a draft invoice for this project.'
                : 'Try a different search or status.'}
          />
        </div>
      )}
      {!isLoading && !isError && visibleInvoices.length > 0 && (
        <section className="mt-5 grid gap-4" aria-label="Invoice list">
          {visibleInvoices.map((invoice) => (
            <Link
              key={invoice.id}
              to={`/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoice.id}`}
              className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-bold text-slate-950">{invoice.invoiceNumber || 'Draft — not numbered'}</p>
                <p className="mt-1 text-sm text-slate-500">{invoice.clientName || 'Unknown client'} · {invoice.clientEmail || 'No email'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="font-semibold text-blue-700">View Invoice</span>
                <StatusBadge
                  tone={statusTone(invoice.status)}
                  tooltip={invoiceStatusPresentation[invoice.status].tooltip}
                >
                  {invoiceStatusPresentation[invoice.status].label}
                </StatusBadge>
                {invoice.total != null && <span className="font-semibold text-slate-700">Total {formatCurrencyAmount(invoice.total, invoice.currencyCode)}</span>}
                {invoice.status === 'ISSUED' && (
                  <>
                    <span>Paid {formatCurrencyAmount(invoice.amountPaid, invoice.currencyCode)}</span>
                    <span>Outstanding {formatCurrencyAmount(invoice.outstandingBalance, invoice.currencyCode)}</span>
                    <span>{invoicePaymentStatusLabel(invoice.paymentStatus)}</span>
                  </>
                )}
                {invoice.dueDate && <span>Due {invoice.dueDate}</span>}
                <span>Created {new Date(invoice.createdAt).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </section>
      )}
      {!isLoading && !isError && (
        <PaginationControls
          page={page}
          pageSize={INVOICES_PAGE_SIZE}
          itemCount={invoices.length}
          loading={isLoading}
          onPageChange={setPage}
        />
      )}
    </PageFrame>
  )
}

export default InvoicesPage
