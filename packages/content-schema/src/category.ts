import { z } from 'zod'

export const CategorySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
})
export type Category = z.infer<typeof CategorySchema>

export const CategoriesDocumentSchema = z.object({
  categories: z.array(CategorySchema).min(1),
})
export type CategoriesDocument = z.infer<typeof CategoriesDocumentSchema>
