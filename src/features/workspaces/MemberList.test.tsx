// @vitest-environment jsdom

import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MemberList from './MemberList'
import { PROJECT_ROLE_OPTIONS, WORKSPACE_ROLE_OPTIONS } from './workspaceTypes'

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
            roleScope="workspace"
            roleOptions={WORKSPACE_ROLE_OPTIONS}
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
          roleScope="project"
          roleOptions={PROJECT_ROLE_OPTIONS}
        />,
      )
    })

    expect(container.textContent).toContain('No members assigned yet')
  })

  it('uses distinct project role labels and omits the current role action', async () => {
    const roles = ['ADMIN', 'MEMBER', 'CLIENT', 'AGENCY_OWNER', 'AGENCY_MEMBER'] as const
    await act(async () => {
      root.render(
        <MemberList
          title="Project Members"
          description="Project access"
          members={roles.map((role, index) => ({
            userId: `user-${index}`,
            fullName: `User ${index}`,
            email: `user${index}@example.com`,
            role,
            avatarUrl: null,
            keycloakId: `sub-${index}`,
          }))}
          canManage={true}
          onRoleChange={vi.fn()}
          onRemove={vi.fn()}
          roleScope="project"
          roleOptions={PROJECT_ROLE_OPTIONS}
        />,
      )
    })

    const cards = Array.from(container.querySelectorAll('article'))
    const labels = cards.map((card) => card.querySelector('span')?.textContent)
    expect(labels).toEqual([
      'Project admin',
      'Project member',
      'Client (legacy)',
      'Agency owner (legacy)',
      'Agency member (legacy)',
    ])
    const roleLabels = PROJECT_ROLE_OPTIONS.map((option) => option.label)
    expect(new Set(roleLabels).size).toBe(roleLabels.length)
    cards.forEach((card, index) => {
      const currentRoleLabel = roleLabels[index]
      const actions = Array.from(card.querySelectorAll('button'))
        .map((button) => button.textContent?.trim() ?? '')
      expect(actions).not.toContain(`Set as ${currentRoleLabel}`)
    })

    const memberActions = Array.from(cards[1]?.querySelectorAll('button') ?? [])
      .map((button) => button.textContent?.trim() ?? '')
    expect(memberActions).not.toContain('Set as Project member')
    expect(memberActions).toContain('Remove')
    expect(new Set(memberActions).size).toBe(memberActions.length)
  })
})
