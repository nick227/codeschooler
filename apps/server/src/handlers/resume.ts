import { resumes } from '../resume/ResumeService'

const userId = (request: any) => request.user.id as string

export async function getResume(request: any, reply: any) {
  return reply.send({ data: await resumes.get(userId(request)) })
}
export async function uploadResume(request: any, reply: any) {
  return reply.send({ data: await resumes.upload(userId(request), request.body) })
}
export async function deleteResume(request: any, reply: any) {
  await resumes.delete(userId(request))
  return reply.status(204).send()
}
