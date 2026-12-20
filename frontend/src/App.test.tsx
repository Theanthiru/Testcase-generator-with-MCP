// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { generateTests } from './api'

vi.mock('./api', () => ({
  generateTests: vi.fn(),
  fetchStoryById: vi.fn()
}))

const generateTestsMock = vi.mocked(generateTests)

describe('story summary input', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    generateTestsMock.mockResolvedValue({
      cases: [],
      promptTokens: 0,
      completionTokens: 0
    })
  })

  it('renders an optional summary between Story Title and Description', () => {
    render(<App />)

    const storyTitle = screen.getByLabelText(/Story Title/)
    const summary = screen.getByLabelText('Summary') as HTMLTextAreaElement
    const description = screen.getByLabelText('Description')

    expect(storyTitle.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(summary.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(summary.placeholder).toBe('Short summary of the story (optional)...')
    expect(summary.required).toBe(false)
  })

  it('sends a filled summary with the existing story fields', async () => {
    render(<App />)

    fireEvent.change(screen.getByLabelText(/Story Title/), { target: { value: 'A story' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'A short overview' } })
    fireEvent.change(screen.getByLabelText(/Acceptance Criteria/), { target: { value: 'A criterion' } })
    const form = screen.getByLabelText('Summary').closest('form')
    if (!form) throw new Error('Story input form was not found')
    fireEvent.submit(form)

    await waitFor(() => {
      expect(generateTestsMock).toHaveBeenCalledWith({
        storyTitle: 'A story',
        summary: 'A short overview',
        acceptanceCriteria: 'A criterion',
        description: '',
        additionalInfo: ''
      })
    })
  })

  it('still submits successfully when the summary is empty', async () => {
    render(<App />)

    fireEvent.change(screen.getByLabelText(/Story Title/), { target: { value: 'A story' } })
    fireEvent.change(screen.getByLabelText(/Acceptance Criteria/), { target: { value: 'A criterion' } })
    const form = screen.getByLabelText('Summary').closest('form')
    if (!form) throw new Error('Story input form was not found')
    fireEvent.submit(form)

    await waitFor(() => {
      expect(generateTestsMock).toHaveBeenCalledWith(expect.objectContaining({
        storyTitle: 'A story',
        summary: '',
        acceptanceCriteria: 'A criterion'
      }))
    })
  })
})
