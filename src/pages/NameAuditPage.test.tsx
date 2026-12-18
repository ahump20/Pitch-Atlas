import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { createHead, UnheadProvider } from '@unhead/react/client'
import { NameAuditPage } from './NameAuditPage'
import { NAME_AUDIT } from '../data/name-audit'
import { tallies } from '../data/name-audit/audit'

/*
  The bars and the ledger share one filter. Pressing a segment has to leave the
  ledger showing exactly the claims that segment counts, so a reader can go
  from a number to the claims behind it without the two ever disagreeing.
*/

function setup() {
  const router = createMemoryRouter([{ path: '/name-audit', element: <NameAuditPage /> }], {
    initialEntries: ['/name-audit'],
  })
  render(
    <UnheadProvider head={createHead()}>
      <RouterProvider router={router} />
    </UnheadProvider>,
  )
}

// The study title, with either apostrophe: matches "When a pitch name isn’t a pitch type", rejects "Pitch names".
// https://regex101.com/?regex=pitch%20name%20isn.t%20a%20pitch%20type&flags=i&testString=When%20a%20pitch%20name%20isn%27t%20a%20pitch%20type
const STUDY_TITLE = /pitch name isn.t a pitch type/i
const SHORT_SHA = 7

const ledgerCount = () => screen.getByRole('status')

describe('Name audit page', () => {
  it('leads with the study question and the snapshot it read', () => {
    setup()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(STUDY_TITLE)
    expect(screen.getByText(NAME_AUDIT.archive.commit.slice(0, SHORT_SHA))).toBeTruthy()
  })

  it('narrows the ledger to the claims a bar segment counts', async () => {
    setup()
    const movement = tallies(NAME_AUDIT.rows).find((t) => t.kind === 'movement')!
    const bar = screen.getByRole('group', { name: `The movement: ${movement.total} claims` })
    await userEvent.click(within(bar).getByRole('button', { name: String(movement.described) }))
    expect(ledgerCount().textContent).toBe(`${movement.described} claims`)
  })

  it('finds every claim filed under an alias', async () => {
    setup()
    await userEvent.type(screen.getByRole('searchbox'), 'running fastball')
    const expected = NAME_AUDIT.rows.filter((r) => {
      const e = NAME_AUDIT.entries[r.entry]
      const hay = `${e.name} ${e.names.join(' ')} ${r.pitcher ?? ''} ${r.text} ${r.field}`.toLowerCase()
      return r.kind !== 'context' && hay.includes('running fastball')
    }).length
    expect(expected).toBeGreaterThan(0)
    expect(ledgerCount().textContent).toBe(`${expected} ${expected === 1 ? 'claim' : 'claims'}`)
  })
  it('clears an earlier search when a bar segment is pressed', async () => {
    setup()
    await userEvent.type(screen.getByRole('searchbox'), 'running fastball')
    await userEvent.click(screen.getByRole('button', { name: /sources disagree/i }))
    const movement = tallies(NAME_AUDIT.rows).find((t) => t.kind === 'movement')!
    const bar = screen.getByRole('group', { name: `The movement: ${movement.total} claims` })
    await userEvent.click(within(bar).getByRole('button', { name: String(movement.described) }))
    expect(ledgerCount().textContent).toBe(`${movement.described} claims`)
  })

  it('keeps a claim\'s qualifying note beside the claim', async () => {
    setup()
    const row = NAME_AUDIT.rows.find((r) => r.kind !== 'context' && r.note && r.text.length > 40)!
    await userEvent.type(screen.getByRole('searchbox'), row.text.slice(0, 40))
    expect(screen.getAllByText(row.note!).length).toBeGreaterThan(0)
  })
  it('lists every disagreement when sources disagree is pressed', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: /sources disagree/i }))
    const n = NAME_AUDIT.rows.filter((r) => r.disagreement).length
    expect(ledgerCount().textContent).toBe(`${n} claims`)
  })
})
