import express from 'express'
import nock from 'nock'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { generateRouter } from './generate'

const app = express()
app.use(express.json())
app.use('/api/generate-tests', generateRouter)

const previousApiKey = process.env.groq_API_KEY
const previousApiBase = process.env.groq_API_BASE

function mockGroqRequest(cases: unknown[] = []) {
  let prompt = ''
  const scope = nock('http://groq.test/openai/v1')
    .post('/chat/completions', (body: { messages: Array<{ content: string }> }) => {
      prompt = body.messages[1].content
      return true
    })
    .reply(200, {
      model: 'test-model',
      choices: [{
        message: {
          content: JSON.stringify({
            cases,
            promptTokens: 0,
            completionTokens: 0
          })
        }
      }],
      usage: { prompt_tokens: 10, completion_tokens: 5 }
    })

  return { scope, getPrompt: () => prompt }
}

describe('POST /api/generate-tests', () => {
  beforeEach(() => {
    process.env.groq_API_KEY = 'test-groq-key'
    process.env.groq_API_BASE = 'http://groq.test/openai/v1'
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    nock.cleanAll()
    vi.restoreAllMocks()
    if (previousApiKey === undefined) {
      delete process.env.groq_API_KEY
    } else {
      process.env.groq_API_KEY = previousApiKey
    }
    if (previousApiBase === undefined) {
      delete process.env.groq_API_BASE
    } else {
      process.env.groq_API_BASE = previousApiBase
    }
  })

  it('accepts and forwards a summary to the generation prompt', async () => {
    const groq = mockGroqRequest()

    const response = await request(app)
      .post('/api/generate-tests')
      .send({
        storyTitle: 'A story',
        summary: 'A short overview',
        acceptanceCriteria: 'A criterion'
      })

    expect(response.status).toBe(200)
    expect(groq.scope.isDone()).toBe(true)
    expect(groq.getPrompt()).toContain('Summary:\nA short overview')
  })

  it('continues to accept requests that omit the optional summary', async () => {
    const groq = mockGroqRequest()

    const response = await request(app)
      .post('/api/generate-tests')
      .send({
        storyTitle: 'A story',
        acceptanceCriteria: 'A criterion'
      })

    expect(response.status).toBe(200)
    expect(groq.scope.isDone()).toBe(true)
    expect(groq.getPrompt()).not.toContain('Summary:')
  })

  it('normalizes structured test data returned by the LLM', async () => {
    mockGroqRequest([{
      id: 'TC-001',
      title: 'Validate structured test data',
      steps: ['Submit the form'],
      testData: { title: 'Example story', summary: 'Example summary' },
      expectedResult: 'Test cases are generated',
      category: 'Positive'
    }])

    const response = await request(app)
      .post('/api/generate-tests')
      .send({
        storyTitle: 'A story',
        acceptanceCriteria: 'A criterion'
      })

    expect(response.status).toBe(200)
    expect(response.body.cases[0].testData).toBe(
      '{"title":"Example story","summary":"Example summary"}'
    )
  })

  it('keeps acceptance criteria required', async () => {
    const response = await request(app)
      .post('/api/generate-tests')
      .send({ storyTitle: 'A story' })

    expect(response.status).toBe(400)
  })
})
