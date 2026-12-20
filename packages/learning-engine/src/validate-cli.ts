import { loadAndValidateCatalog } from './validate'

function main() {
  const { catalog, errors } = loadAndValidateCatalog()
  for (const error of errors) console.error(`✗ ${error}`)
  if (errors.length > 0) {
    console.error(`\n${errors.length} content error(s) found.`)
    process.exitCode = 1
    return
  }

  const challengeCount = catalog.sections.reduce(
    (count, section) =>
      count + section.lessons.reduce((lessonCount, lesson) => lessonCount + lesson.challenges.length, 0),
    0,
  )
  console.log(
    `✓ Content valid — ${catalog.skills.length} skills, ${catalog.tracks.length} track(s), ${challengeCount} Learn challenge(s), ${catalog.projects.length} project(s), ${catalog.interviewProblems.length} interview problem(s), ${catalog.quizSets.length} quiz set(s), ${catalog.knowledgeLessons?.length ?? 0} knowledge lesson(s), ${catalog.knowledgeAssets?.length ?? 0} knowledge asset(s)`,
  )
}

main()
