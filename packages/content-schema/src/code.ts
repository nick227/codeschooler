import { z } from 'zod'

/**
 * A program shown to the learner as a block, shared by Knowledge questions and
 * Interview items. Prompts stay conversational and refer to the code ("What
 * does this print?"); the program itself lives here so it keeps its lines and
 * indentation and is never read aloud.
 */
export const CodeSnippetSchema = z.object({
  language: z.string().min(1),
  source: z.string().min(1),
}).strict()
export type CodeSnippet = z.infer<typeof CodeSnippetSchema>
