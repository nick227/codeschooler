import {
  listTracks as engineListTracks,
  getTrack as engineGetTrack,
  listSectionsForTrack,
  getSection as engineGetSection,
  getChallengePublic,
  getProjectPublic,
  getQuizSetPublic,
  getKnowledgeLessonPublic,
  readKnowledgeAssetFile,
  listModeItems,
  readChallengeMeta,
  resolveLearnLocation,
  type ContentMode,
} from '@code-trainer/learning-engine'

// Thin HTTP adapter: learning-engine owns learner-safe projections; this
// layer only maps missing content to 404s.

export class ContentService {
  getMode(mode: string) {
    if (!['learn', 'projects', 'interview', 'knowledge'].includes(mode)) {
      throw { statusCode: 404, message: 'Mode not found' }
    }
    return listModeItems(mode as ContentMode)
  }

  getKnowledgeLesson(id: string) {
    const lesson = getKnowledgeLessonPublic(id)
    if (!lesson) throw { statusCode: 404, message: 'Knowledge lesson not found' }
    return lesson
  }

  /** A registered asset's bytes and type; anything not in the registry is 404. */
  getKnowledgeAsset(file: string) {
    const bytes = /^[a-z0-9-]+\.(svg|png|webp|jpg)$/.test(file) ? readKnowledgeAssetFile(file) : undefined
    if (!bytes) throw { statusCode: 404, message: 'Asset not found' }
    const extension = file.slice(file.lastIndexOf('.') + 1)
    const type = { svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' }[extension]!
    return { bytes, type }
  }

  getQuizSet(id: string) {
    const quiz = getQuizSetPublic(id)
    if (!quiz) throw { statusCode: 404, message: 'Quiz set not found' }
    return quiz
  }
  listTracks() {
    return engineListTracks().map((t) => ({ id: t.id, title: t.title, description: t.description }))
  }

  getTrack(trackId: string) {
    const track = engineGetTrack(trackId)
    if (!track) throw { statusCode: 404, message: 'Track not found' }

    const byId = new Map(listSectionsForTrack(trackId).map((section) => [section.id, section]))
    const sections = track.sectionIds.flatMap((sectionId) => {
      const section = byId.get(sectionId)
      if (!section) return []
      return [{
        id: section.id,
        title: section.title,
        description: section.description,
        lessonCount: section.lessons.length,
        challengeIds: section.lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id)),
      }]
    })

    return { id: track.id, title: track.title, description: track.description, sections }
  }

  getSection(sectionId: string) {
    const section = engineGetSection(sectionId)
    if (!section) throw { statusCode: 404, message: 'Section not found' }

    return {
      id: section.id,
      title: section.title,
      description: section.description,
      lessons: section.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        summary: l.summary,
        challenges: l.challenges.map((c) => {
          const meta = readChallengeMeta(c)
          return {
            id: c.id,
            title: c.title,
            guidance: c.guidance,
            tags: c.tags,
            pattern: meta.pattern,
            difficulty: meta.difficulty,
            progression: meta.progression,
          }
        }),
      })),
    }
  }

  getChallenge(challengeId: string) {
    const challenge = getChallengePublic(challengeId)
    if (!challenge) throw { statusCode: 404, message: 'Challenge not found' }
    return challenge
  }

  getProject(projectId: string) {
    const project = getProjectPublic(projectId)
    if (!project) throw { statusCode: 404, message: 'Project not found' }
    return project
  }

  /** Old /interview/:id and /projects/:id links: ids are kept, some with a "-001" suffix. */
  getLegacyLocation(legacyId: string) {
    const candidates = legacyId.endsWith('-001') ? [legacyId] : [`${legacyId}-001`, legacyId]
    for (const candidate of candidates) {
      const location = resolveLearnLocation(candidate)
      if (location) return location
    }
    throw { statusCode: 404, message: 'No Learn location for this id' }
  }
}
