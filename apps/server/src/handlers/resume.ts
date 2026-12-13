import { assessments } from '../services/AssessmentService'
import { resumes } from '../resume/ResumeService'
import { consultations } from '../resume/ConsultationService'

const userId = (request: any) => request.user.id as string

export async function getResume(request: any, reply: any) {
  return reply.send({ data: await resumes.get(userId(request)) })
}
export async function uploadResume(request: any, reply: any) {
  return reply.send({ data: await resumes.upload(userId(request), request.body) })
}
export async function deleteResume(request: any, reply: any) {
  // Feedback that used résumé findings goes first, while its evidence can still be identified.
  await assessments.forgetResumeInformed(userId(request))
  await resumes.delete(userId(request))
  return reply.status(204).send()
}

export async function getConsultation(request: any, reply: any) {
  return reply.send({ data: await consultations.overview(userId(request)) })
}
export async function analyzeResume(request: any, reply: any) {
  return reply.send({ data: await consultations.analyze(userId(request)) })
}
export async function editResumeFinding(request: any, reply: any) {
  return reply.send({ data: await consultations.editFinding(userId(request), request.params.findingId, request.body) })
}
export async function startConsultation(request: any, reply: any) {
  return reply.send({ data: await consultations.start(userId(request)) })
}
export async function saveConsultation(request: any, reply: any) {
  await consultations.save(userId(request), request.body)
  return reply.status(204).send()
}
export async function summarizeConsultation(request: any, reply: any) {
  return reply.send({ data: await consultations.summarize(userId(request)) })
}
