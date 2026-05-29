import { streamText } from 'ai'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'

const openrouter = createOpenRouter()

export async function POST(req: Request) {
  const { filePath, fileContent, fileName } = await req.json()

  const prompt = `You are a code analyzer. Provide a BRIEF (2-3 sentences max) description of this file's purpose and key functionality.

File: ${filePath}
Name: ${fileName}
Content (first 1000 chars):
${fileContent?.slice(0, 1000) || '[binary or large file]'}

Respond concisely in the same language as the user would use. Focus on: What does it do? Key responsibilities?`

  try {
    const result = streamText({
      model: openrouter('mistralai/mistral-small-3.2-24b-instruct'),
      prompt,
      temperature: 0.3,
    })

    return result.toTextStreamResponse()
  } catch (error) {
    console.error('Analysis error:', error)
    return new Response(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`, {
      status: 500,
    })
  }
}
