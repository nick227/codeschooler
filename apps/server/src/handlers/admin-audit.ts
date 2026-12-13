import { db } from '@code-trainer/db'

// Administrative audit trail (docs/31), read-only. ADMIN is enforced centrally
// from the OpenAPI security requirement; nothing here updates or deletes rows.

const RESULTS = ['succeeded', 'denied', 'failed']

export async function listAdminAudit(request: any, reply: any) {
  const query = request.query ?? {}
  const limit = Math.min(Math.max(Number(query.limit ?? 50) || 50, 1), 200)
  const rows = await db.adminAuditEvent.findMany({
    where: RESULTS.includes(query.result) ? { result: query.result } : {},
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(query.cursor ? { cursor: { id: String(query.cursor) }, skip: 1 } : {}),
  })
  const page = rows.slice(0, limit)
  return reply.send({
    data: {
      entries: page.map((row: (typeof rows)[number]) => ({ ...row, createdAt: row.createdAt.toISOString() })),
      nextCursor: rows.length > limit ? page[page.length - 1]!.id : null,
    },
  })
}
