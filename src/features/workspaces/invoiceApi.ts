import { baseApi } from '@/services/api/baseApi'
import type {
  AddInvoiceItemRequest,
  CreateInvoiceRequest,
  Invoice,
  InvoicePaymentHistory,
  InvoicePaymentResponse,
  RecordInvoicePaymentRequest,
  ReverseInvoicePaymentRequest,
  UpdateInvoiceRequest,
  UpdateInvoiceItemRequest,
  WorkspaceFinancialInsights,
} from './invoiceTypes'

function paginationQuery(page = 0, size = 50): string {
  const safePage = Math.max(0, Math.trunc(page))
  const safeSize = Math.min(100, Math.max(1, Math.trunc(size)))
  return `page=${safePage}&size=${safeSize}`
}

export const invoiceApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getWorkspaceFinancialInsights: build.query<WorkspaceFinancialInsights, string>({
      query: (workspaceId) => `/api/workspaces/${workspaceId}/financials`,
      providesTags: (_result, _error, workspaceId) =>
        [{ type: 'Invoice', id: `WORKSPACE_${workspaceId}` }],
    }),
    listInvoices: build.query<
      Invoice[],
      { workspaceId: string; projectId: string; page?: number; size?: number }
    >({
      query: ({ workspaceId, projectId, page = 0, size = 50 }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/invoices?${paginationQuery(page, size)}`,
      providesTags: (_result, _error, { workspaceId, projectId }) =>
        [
          { type: 'Invoice', id: `${workspaceId}_${projectId}` },
          { type: 'Invoice', id: 'LIST' },
        ],
    }),
    getInvoice: build.query<
      Invoice,
      { workspaceId: string; projectId: string; invoiceId: string }
    >({
      query: ({ workspaceId, projectId, invoiceId }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}`,
      providesTags: (_result, _error, { workspaceId, projectId, invoiceId }) =>
        [{ type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` }],
    }),
    downloadInvoicePdf: build.mutation<
      Blob,
      { workspaceId: string; projectId: string; invoiceId: string }
    >({
      query: ({ workspaceId, projectId, invoiceId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/pdf`,
        responseHandler: (response) => response.blob(),
      }),
    }),
    createInvoice: build.mutation<
      Invoice,
      { workspaceId: string; projectId: string; changes: CreateInvoiceRequest }
    >({
      query: ({ workspaceId, projectId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices`,
        method: 'POST',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: 'LIST' },
        { type: 'Activity', id: projectId },
      ],
    }),
    updateInvoice: build.mutation<
      Invoice,
      {
        workspaceId: string
        projectId: string
        invoiceId: string
        changes: UpdateInvoiceRequest
      }
    >({
      query: ({ workspaceId, projectId, invoiceId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}`,
        method: 'PATCH',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    deleteInvoice: build.mutation<
      void,
      { workspaceId: string; projectId: string; invoiceId: string }
    >({
      query: ({ workspaceId, projectId, invoiceId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    issueInvoice: build.mutation<
      Invoice,
      { workspaceId: string; projectId: string; invoiceId: string }
    >({
      query: ({ workspaceId, projectId, invoiceId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/issue`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    voidInvoice: build.mutation<
      Invoice,
      { workspaceId: string; projectId: string; invoiceId: string; reason: string }
    >({
      query: ({ workspaceId, projectId, invoiceId, reason }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/void`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    addInvoiceItem: build.mutation<
      Invoice,
      {
        workspaceId: string
        projectId: string
        invoiceId: string
        changes: AddInvoiceItemRequest
      }
    >({
      query: ({ workspaceId, projectId, invoiceId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/items`,
        method: 'POST',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    updateInvoiceItem: build.mutation<
      Invoice,
      {
        workspaceId: string
        projectId: string
        invoiceId: string
        itemId: string
        changes: UpdateInvoiceItemRequest
      }
    >({
      query: ({ workspaceId, projectId, invoiceId, itemId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/items/${itemId}`,
        method: 'PATCH',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    removeInvoiceItem: build.mutation<
      Invoice,
      { workspaceId: string; projectId: string; invoiceId: string; itemId: string }
    >({
      query: ({ workspaceId, projectId, invoiceId, itemId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/items/${itemId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    listInvoicePayments: build.query<
      InvoicePaymentHistory,
      { workspaceId: string; projectId: string; invoiceId: string; page?: number; size?: number }
    >({
      query: ({ workspaceId, projectId, invoiceId, page = 0, size = 50 }) =>
        `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/payments?${paginationQuery(page, size)}`,
      providesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Payment', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
      ],
    }),
    recordInvoicePayment: build.mutation<
      InvoicePaymentResponse,
      {
        workspaceId: string
        projectId: string
        invoiceId: string
        changes: RecordInvoicePaymentRequest
      }
    >({
      query: ({ workspaceId, projectId, invoiceId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/payments`,
        method: 'POST',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Payment', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
    reverseInvoicePayment: build.mutation<
      InvoicePaymentResponse,
      {
        workspaceId: string
        projectId: string
        invoiceId: string
        paymentId: string
        changes: ReverseInvoicePaymentRequest
      }
    >({
      query: ({ workspaceId, projectId, invoiceId, paymentId, changes }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}/invoices/${invoiceId}/payments/${paymentId}/reverse`,
        method: 'POST',
        body: changes,
      }),
      invalidatesTags: (_result, _error, { workspaceId, projectId, invoiceId }) => [
        { type: 'Payment', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}` },
        { type: 'Invoice', id: `${workspaceId}_${projectId}_${invoiceId}` },
        { type: 'Activity', id: projectId },
      ],
    }),
  }),
})

export const {
  useGetWorkspaceFinancialInsightsQuery,
  useListInvoicesQuery,
  useGetInvoiceQuery,
  useDownloadInvoicePdfMutation,
  useCreateInvoiceMutation,
  useUpdateInvoiceMutation,
  useDeleteInvoiceMutation,
  useIssueInvoiceMutation,
  useVoidInvoiceMutation,
  useAddInvoiceItemMutation,
  useUpdateInvoiceItemMutation,
  useRemoveInvoiceItemMutation,
  useListInvoicePaymentsQuery,
  useRecordInvoicePaymentMutation,
  useReverseInvoicePaymentMutation,
} = invoiceApi
