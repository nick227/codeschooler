import { db } from '../src/client'
import { seedPrivilegedAccounts } from '../src/provisioning'
import bcrypt from 'bcryptjs'

async function main() {
  // Development data only. The demo learner has a known password, so this
  // never runs against a deployed database.
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed a production database.')
  }
  console.log('Seeding DB users...')

  const hash = await bcrypt.hash('password123', 12)

  // 1. Seed Demo Learner
  const demo = await db.user.upsert({
    where: { email: 'demo@codetrainer.dev' },
    update: {},
    create: {
      email: 'demo@codetrainer.dev',
      passwordHash: hash,
      displayName: 'Demo Learner',
      role: 'LEARNER',
      isVerified: true,
    },
  })

  // 2. Privileged accounts: only from explicitly configured credentials.
  // There are no default ADMIN or CONTENT_EDITOR accounts (docs/31).
  const privileged = await seedPrivilegedAccounts(process.env)

  // Demo progress state
  await db.progress.upsert({
    where: { userId_challengeId: { userId: demo.id, challengeId: 'js-print-text-001' } },
    update: {},
    create: {
      userId: demo.id,
      challengeId: 'js-print-text-001',
      status: 'COMPLETED',
      attemptCount: 1,
      xpAwarded: 15,
      completedAt: new Date(),
    },
  })

  await db.xPEvent.upsert({
    where: { id: 'seed-xp-1' },
    update: {},
    create: {
      id: 'seed-xp-1',
      userId: demo.id,
      type: 'CHALLENGE_COMPLETE',
      amount: 15,
      challengeId: 'js-print-text-001',
    },
  })

  await db.masteryRecord.upsert({
    where: { userId_skillId: { userId: demo.id, skillId: 'javascript.output' } },
    update: {},
    create: {
      userId: demo.id,
      skillId: 'javascript.output',
      masteryScore: 0.3,
      evidenceCount: 1,
    },
  })

  console.log(`✓ Demo Learner: ${demo.email} / password123 (local development only)`)
  for (const line of privileged) console.log(line)
  if (privileged.length === 0) {
    console.log('No privileged accounts created. Register an account, then grant a role:')
    console.log('  pnpm admin:role set <email> ADMIN   (or CONTENT_EDITOR)')
  }
  console.log('Seeding complete.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
