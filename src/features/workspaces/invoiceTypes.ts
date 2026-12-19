import type { InvoiceCurrency } from '@/utils/currency'

export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'VOID'

export type InvoicePaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID'

export type InvoicePaymentMethod = 'BANK_TRANSFER' | 'CASH' | 'CARD' | 'OTHER'

export function invoicePaymentStatusLabel(status: InvoicePaymentStatus | null | undefined) {
  if (status === 'PARTIALLY_PAID') return 'Partially Paid'
  if (status === 'PAID') return 'Paid'
  return 'Unpaid'
}

export const invoiceStatusPresentation = {
  DRAFT: {
    label: 'Draft',
    tooltip: 'This invoice is still a draft. You can edit it before issuing.',
  },
  ISSUED: {
    label: 'Issued',
    tooltip: 'This invoice has been officially issued and is ready for payment. It has not necessarily been paid.',
  },
  VOID: {
    label: 'Cancelled',
    tooltip: 'This invoice has been cancelled and is no longer payable.',
  },
} satisfies Record<InvoiceStatus, { label: string; tooltip: string }>

export interface InvoiceItem {
  id: string
  name: string
  description: string | null
  quantity: string | number
  unitPrice: string | number
  lineTotal: string | number
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface Invoice {
  id: string
  workspaceId: string
  projectId: string
  clientUserId: string
  invoiceNumber: string | null
  status: InvoiceStatus
  issueDate: string | null
  dueDate: string | null
  description: string | null
  workspaceName: string | null
  projectName: string | null
  clientName: string | null
  clientEmail: string | null
  createdByUserId: string
  createdAt: string
  updatedAt: string
  issuedAt: string | null
  voidedAt: string | null
  voidReason: string | null
  items: InvoiceItem[]
  subtotal: string | number
  total: string | number
  amountPaid: string | number
  outstandingBalance: string | number
  paymentStatus: InvoicePaymentStatus | null
  currencyCode: InvoiceCurrency
}

export interface InvoicePayment {
  id: string
  invoiceId: string
  amount: string | number
  paymentDate: string
  paymentMethod: InvoicePaymentMethod
  referenceNumber: string | null
  note: string | null
  createdByUserId: string
  createdByName: string | null
  createdAt: string
  reversedAt: string | null
  reversedByUserId: string | null
  reversedByName: string | null
  reversalReason: string | null
}

export type InvoicePaymentResponse = InvoicePayment

export interface InvoicePaymentSummary {
  amountPaid: string | number
  outstandingBalance: string | number
  paymentStatus: InvoicePaymentStatus | null
}

export interface InvoicePaymentHistory {
  summary: InvoicePaymentSummary
  payments: InvoicePayment[]
}

export interface RecordInvoicePaymentRequest {
  amount: string
  paymentDate: string
  paymentMethod: InvoicePaymentMethod
  referenceNumber: string | null
  note: string | null
}

export interface ReverseInvoicePaymentRequest {
  reason: string
}

export interface CreateInvoiceRequest {
  clientUserId: string
  dueDate: string | null
  description: string | null
}

export interface UpdateInvoiceRequest {
  clientUserId?: string
  dueDate?: string | null
  description?: string | null
}

export interface AddInvoiceItemRequest {
  name: string
  description: string | null
  quantity: string
  unitPrice: string
}

export interface UpdateInvoiceItemRequest {
  name?: string
  description?: string | null
  quantity?: string
  unitPrice?: string
}

export interface WorkspaceFinancialInsights {
  totalInvoiced: string | number
  totalPaid: string | number
  outstandingBalance: string | number
  unpaidInvoiceCount: number
  partiallyPaidInvoiceCount: number
  paidInvoiceCount: number
  overdueInvoiceCount: number
  currencyCode: InvoiceCurrency
  mixedCurrencies: boolean
  excludedCurrencyCodes: string[]
}
