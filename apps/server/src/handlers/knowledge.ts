import { KnowledgeService, type AnswerInput } from '../services/KnowledgeService'
import { optionalUser } from '../plugins/security'
import { ReadingService, type ReadingInput } from '../services/ReadingService'

const knowledge = new KnowledgeService()
const reading = new ReadingService()

export async function submitKnowledgeAnswer(request: any, reply: any) {
  const input = request.body as AnswerInput
  const user = await optionalUser(request)
  if (!user) return reply.status(201).send({ data: knowledge.grade(input) })
  const result = await knowledge.submit(user.id, input)
  return reply.status(result.duplicate ? 200 : 201).send({ data: result })
}

export async function getKnowledgeLessonProgress(request: any, reply: any) {
  return reply.send({ data: await reading.progress(request.user.id, request.params.lessonId) })
}

export async function recordKnowledgeReading(request: any, reply: any) {
  return reply.send({ data: await reading.record(request.user.id, request.params.lessonId, request.body as ReadingInput) })
}

export async function listKnowledgeReading(request: any, reply: any) {
  return reply.send({ data: { items: await reading.list(request.user.id) } })
}
