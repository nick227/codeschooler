import { z } from 'zod'

export const CurriculumCategorySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
})
export type CurriculumCategory = z.infer<typeof CurriculumCategorySchema>

export const CategoriesDocumentSchema = z.object({
  categories: z.array(CurriculumCategorySchema).min(1),
})
export type CategoriesDocument = z.infer<typeof CategoriesDocumentSchema>
