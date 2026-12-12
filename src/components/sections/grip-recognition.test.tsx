import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { GripRecognition } from './GripRecognition'

describe('read the grip', () => {
  it('accepts uncertainty and hides the first explanation on a new angle', () => {
    render(<GripRecognition />)
    const pictures = () => screen.getAllByRole('img').map(img => img.getAttribute('src'))
    const first = pictures()
    expect(first).toHaveLength(2)
    expect(screen.queryByRole('img', { name: /seam fastball/i })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /tell from here/i }))
    expect(screen.getByRole('link', { name: /four-seam fastball/i })).toHaveAttribute('href', '/grips/#grip-four-seam')
    expect(screen.getByText(/train on a track/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /another angle/i }))
    expect(screen.queryByText(/train on a track/i)).toBeNull()
    expect(pictures().every(src => !first.includes(src))).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Grip B' }))
    expect(screen.getByRole('status')).toHaveTextContent(/four-seam/i)
    fireEvent.click(screen.getByRole('button', { name: /start over/i }))
    expect(pictures()).toEqual(first)
  })
})

it('keeps both fastballs attached to the correct views', async () => {
  const { AUSTIN_GRIPS } = await import('../../data/grips')
  for (const [id, top, thumb] of [['four-seam', '7164', '7163'], ['two-seam', '7167', '7166']]) {
    const photos = AUSTIN_GRIPS.find(g => g.id === id)!.photos
    expect(photos.find(p => p.view === 'top')?.src).toContain(top)
    expect(photos.find(p => p.view === 'thumb')?.src).toContain(thumb)
  }
})
