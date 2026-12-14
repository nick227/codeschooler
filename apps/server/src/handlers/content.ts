import { ContentService } from '../services/ContentService'
import { KnowledgeService } from '../services/KnowledgeService'
import { optionalUser } from '../plugins/security'

const contentService = new ContentService()
const knowledgeService = new KnowledgeService()

export async function listTracks(_request: any, reply: any) {
  return reply.send({ data: contentService.listTracks() })
}

export async function getTrack(request: any, reply: any) {
  return reply.send({ data: contentService.getTrack(request.params.trackId) })
}

export async function getSection(request: any, reply: any) {
  return reply.send({ data: contentService.getSection(request.params.sectionId) })
}

export async function getChallenge(request: any, reply: any) {
  return reply.send({ data: contentService.getChallenge(request.params.challengeId) })
}

export async function getLegacyLocation(request: any, reply: any) {
  return reply.send({ data: contentService.getLegacyLocation(request.params.legacyId) })
}

export async function getProject(request: any, reply: any) {
  return reply.send({ data: contentService.getProject(request.params.projectId) })
}

export async function getMode(request: any, reply: any) {
  const catalog = contentService.getMode(request.params.mode)
  if (request.params.mode === 'knowledge') {
    const user = await optionalUser(request)
    if (user) {
      const completedIds = new Set(await knowledgeService.listCompletedKnowledgeIds(user.id))
      return reply.send({
        data: {
          ...catalog,
          items: catalog.items.map((item) => ({ ...item, completed: completedIds.has(item.id) })),
        },
      })
    }
  }
  return reply.send({ data: catalog })
}

export async function getKnowledgeLesson(request: any, reply: any) {
  return reply.send({ data: contentService.getKnowledgeLesson(request.params.lessonId) })
}

export async function getKnowledgeAsset(request: any, reply: any) {
  const { bytes, type } = contentService.getKnowledgeAsset(request.params.file)
  return reply
    .type(type)
    .header('cache-control', 'public, max-age=3600')
    .header('x-content-type-options', 'nosniff')
    // Opened directly, an SVG is a document: forbid scripts and outside loads.
    .header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:")
    .header('cross-origin-resource-policy', 'cross-origin')
    .send(bytes)
}

export async function getQuizSet(request: any, reply: any) {
  return reply.send({ data: contentService.getQuizSet(request.params.quizSetId) })
}
