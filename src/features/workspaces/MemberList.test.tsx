// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MemberList from './MemberList'

describe('MemberList', () => {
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
  })

  it('renders member identity, role, and count', async () => {
    await act(async () => {
      root.render(
        <StrictMode>
          <MemberList
            title="Workspace Members"
            description="Workspace access"
            members={[
              {
                userId: 'user-1',
                fullName: 'Alex Example',
                email: 'alex@example.com',
                role: 'OWNER',
                avatarUrl: null,
                keycloakId: 'sub-1',
              },
            ]}
            canManage={false}
            onRoleChange={vi.fn()}
            onRemove={vi.fn()}
            roleOptions={['ADMIN', 'MEMBER']}
          />
        </StrictMode>,
      )
    })

    expect(container.textContent).toContain('Alex Example')
    expect(container.textContent).toContain('alex@example.com')
    expect(container.textContent).toContain('Owner')
    expect(container.textContent).toContain('1 member')
  })

  it('renders a useful empty state', async () => {
    await act(async () => {
      root.render(
        <MemberList
          title="Project Members"
          description="Project access"
          members={[]}
          canManage={true}
          onRoleChange={vi.fn()}
          onRemove={vi.fn()}
          roleOptions={['ADMIN', 'MEMBER']}
        />,
      )
    })

    expect(container.textContent).toContain('No members assigned yet')
  })
})
