import { assessments } from '../services/AssessmentService'
import { InterviewService } from '../services/InterviewService'

const interviews = new InterviewService()
const userId = (request: any) => request.user.id as string

// Anonymous (on-device) endpoints store nothing.
export async function getInterviewCatalog(_request: any, reply: any) {
  return reply.send({ data: interviews.catalog() })
}
export async function createInterviewPlan(request: any, reply: any) {
  return reply.status(201).send({ data: interviews.script(interviews.plan(request.body)) })
}
export async function evaluateInterviewResponse(request: any, reply: any) {
  return reply.send({ data: await interviews.evaluate(request.body.response, request.body.coach, 'browser') })
}
export async function getInterviewHint(request: any, reply: any) {
  return reply.send({ data: interviews.hint(request.body.itemId, request.body.level) })
}
export async function reviewLocalInterview(request: any, reply: any) {
  return reply.send({ data: await interviews.reviewLocal(request.body) })
}

// Saved sessions (signed in).
export async function listInterviewSessions(request: any, reply: any) {
  return reply.send({ data: await interviews.listSessions(userId(request)) })
}
export async function createInterviewSession(request: any, reply: any) {
  return reply.status(201).send({ data: await interviews.createSession(userId(request), request.body) })
}
export async function importInterviewSession(request: any, reply: any) {
  return reply.status(201).send({ data: await interviews.importLocal(userId(request), request.body) })
}
export async function getInterviewSession(request: any, reply: any) {
  return reply.send({ data: await interviews.getSession(userId(request), request.params.sessionId) })
}
export async function deleteInterviewSession(request: any, reply: any) {
  await assessments.forgetSession(userId(request), request.params.sessionId)
  return reply.send({ data: await interviews.deleteSession(userId(request), request.params.sessionId) })
}
export async function recordInterviewResponse(request: any, reply: any) {
  const evaluation = await interviews.recordResponse(userId(request), request.params.sessionId, request.body)
  return reply.status(evaluation.duplicate ? 200 : 201).send({ data: evaluation })
}
export async function saveInterviewTranscript(request: any, reply: any) {
  return reply.send({ data: await interviews.saveTranscript(userId(request), request.params.sessionId, request.body.transcript, request.body.currentIndex, request.body.activeDurationMs) })
}
export async function completeInterviewSession(request: any, reply: any) {
  return reply.send({ data: await interviews.complete(userId(request), request.params.sessionId, request.body.transcript, request.body.activeDurationMs) })
}
export async function getInterviewReview(request: any, reply: any) {
  return reply.send({ data: await interviews.review(userId(request), request.params.sessionId) })
}

// Personalized feedback (docs/27 §7): GET never calls the AI; POST is the one explicit request.
export async function getInterviewAssessment(request: any, reply: any) {
  return reply.send({ data: await assessments.state(request.user.id, request.params.sessionId) })
}
export async function assessInterview(request: any, reply: any) {
  return reply.send({ data: await assessments.assess(request.user.id, request.params.sessionId) })
}
