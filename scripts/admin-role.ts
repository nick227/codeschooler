/**
 * Privileged role provisioning (docs/31).
 *
 *   pnpm admin:role list
 *   pnpm admin:role set <email> <LEARNER|CONTENT_EDITOR|ADMIN> [--revoke-sessions]
 *
 * Promotes or demotes an account that already exists (the person registers
 * with their own password first). Never creates accounts or prints
 * passwords. Every change is recorded in the administrative audit trail.
 */
import { db } from '../packages/db/src/client'
import { isRole, listPrivilegedAccounts, ROLES, setUserRole } from '../packages/db/src/provisioning'

async function main(argv: string[]) {
  const [command, ...rest] = argv
  if (command === 'list') {
    const accounts = await listPrivilegedAccounts()
    if (accounts.length === 0) return console.log('No privileged accounts.')
    for (const account of accounts) {
      console.log(`${account.role.padEnd(15)} ${account.email.padEnd(40)} created ${account.createdAt.toISOString().slice(0, 10)}  sessions ${account.activeSessions}${account.legacySeedAccount ? '  ⚠ legacy seed account (default password): remediate, see docs/31' : ''}`)
    }
    return
  }
  if (command === 'set') {
    const [email, role] = rest.filter((arg) => !arg.startsWith('--'))
    if (!email || !role || !isRole(role)) throw new Error(`Usage: pnpm admin:role set <email> <${ROLES.join('|')}> [--revoke-sessions]`)
    const change = await setUserRole(email, role, { revokeSessions: rest.includes('--revoke-sessions') })
    console.log(`${change.email}: ${change.previousRole} → ${change.role}${change.revokedSessions ? `; signed out of ${change.revokedSessions} session(s)` : ''}`)
    return
  }
  throw new Error('Usage: pnpm admin:role list | set <email> <role> [--revoke-sessions]')
}

main(process.argv.slice(2))
  .catch((error: unknown) => { console.error((error as Error).message); process.exitCode = 1 })
  .finally(() => db.$disconnect())
