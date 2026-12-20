import { describe, expect, it } from 'vitest'
import { buildPrompt } from './prompt'
import { GenerateRequestSchema } from './schemas'

describe('optional story summary', () => {
  it('accepts a request without a summary', () => {
    const result = GenerateRequestSchema.safeParse({
      storyTitle: 'A story',
      acceptanceCriteria: 'A criterion'
    })

    expect(result.success).toBe(true)
  })

  it('adds a non-empty summary to the prompt', () => {
    const prompt = buildPrompt({
      storyTitle: 'A story',
      summary: 'A short overview',
      acceptanceCriteria: 'A criterion'
    })

    expect(prompt).toContain('Summary:\nA short overview')
  })

  it('omits an empty or whitespace-only summary from the prompt', () => {
    const prompt = buildPrompt({
      storyTitle: 'A story',
      summary: '   ',
      acceptanceCriteria: 'A criterion'
    })

    expect(prompt).not.toContain('Summary:')
  })
})
