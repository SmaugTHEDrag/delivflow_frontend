// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ErrorBoundary from './ErrorBoundary'
import ConfirmDialog from './ConfirmDialog'
import { getApiErrorMessage, isForbiddenError } from '@/utils/apiError'

function ThrowingChild(): never {
  throw new Error('boom')
}

describe('Phase 3 UI resilience components', () => {
  let root: Root
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    vi.restoreAllMocks()
  })

  it('ErrorBoundary catches render failures and displays fallback UI', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await act(async () => {
      root.render(
        <ErrorBoundary>
          <ThrowingChild />
        </ErrorBoundary>,
      )
    })

    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Something went wrong')
    expect(container.textContent).toContain('Reload page')
  })

  it('ConfirmDialog enforces required input and invokes onConfirm with trimmed text', async () => {
    const onCancel = vi.fn()
    const onConfirm = vi.fn()

    await act(async () => {
      root.render(
        <ConfirmDialog
          open
          title="Reverse payment"
          description="Provide a reason."
          confirmLabel="Reverse payment"
          tone="danger"
          inputLabel="Reversal reason"
          inputRequired
          onCancel={onCancel}
          onConfirm={onConfirm}
        />,
      )
    })

    const submit = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.type === 'submit',
    )
    await act(async () => {
      submit?.click()
    })
    expect(onConfirm).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('reversal reason')

    const textarea = container.querySelector('textarea')
    const nativeSetter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )?.set
    await act(async () => {
      nativeSetter?.call(textarea, '  Duplicate bank entry  ')
      textarea?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      submit?.click()
    })
    expect(onConfirm).toHaveBeenCalledWith('Duplicate bank entry')
  })

  it('apiError formats 403 and backend error messages cleanly', () => {
    expect(isForbiddenError({ status: 403 })).toBe(true)
    expect(getApiErrorMessage({ status: 403 })).toContain('permission')
    expect(getApiErrorMessage({ status: 400, data: { message: 'Unit price invalid' } }))
      .toBe('Unit price invalid')
  })
})
