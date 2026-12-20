import { Link } from 'react-router-dom'
import { useCommunityRails, useCurrentUser, useMyCommunityRails } from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { FollowButton, splitMembers } from './CommunityBreaks'
import { KindTile } from './RiverCards'
import { relativeTime } from './riverFormat'

type RailLink = { kind: 'challenge' | 'project' | 'knowledge' | 'interview'; id: string; title: string; href: string; detail: string | null }

function LinkRow({ link }: { link: RailLink }) {
  return (
    <Link className="rail-row" to={link.href} title={link.title}>
      <KindTile kind={link.kind} size={36} />
      <span className="rail-row__text">
        <span className="rail-row__title">{link.title}</span>
        {link.detail ? <span className="rail-row__detail">{link.detail}</span> : null}
      </span>
    </Link>
  )
}

/** Left rail: site-featured picks from content/community/featured.yaml. */
export function FeaturedRail() {
  const rails = useCommunityRails()
  const featured = rails.data?.featured ?? []
  if (featured.length === 0) return null
  return (
    <nav className="rail" aria-label="Featured">
      <h2 className="rail__heading">Featured</h2>
      {featured.map((link) => <LinkRow key={`${link.kind}:${link.id}`} link={link} />)}
    </nav>
  )
}

/** Suggested people when the viewer follows nobody yet (or nobody who posted). */
const SUGGESTION_LIMIT = 3

/** Right rail: the viewer's profile, what to do next, and people. Every section has a fallback, so it is never blank. */
export function PersonalRail() {
  const currentUser = useCurrentUser()
  const user = currentUser.data
  const rails = useMyCommunityRails(Boolean(user))
  const publicRails = useCommunityRails()
  if (currentUser.isLoading) return null
  if (!user) {
    return (
      <aside className="rail" aria-label="You">
        <p className="rail__empty"><Link to="/profile">Sign in</Link> to follow people and pick up where you left off.</p>
      </aside>
    )
  }

  const data = rails.data
  const username = user.username
  const followed = new Set(data?.followedMembers ?? [])
  // Skip whoever the strip under the composer already shows.
  const suggestions = splitMembers(publicRails.data?.members ?? [], username).rest
    .filter((member) => !followed.has(member.username))
    .slice(0, SUGGESTION_LIMIT)
  // Without the personal rail (still loading, or failed), the first featured pick stands in for "Start here".
  const next = data
    ? (data.continue.length > 0 ? { heading: 'Continue', links: data.continue } : data.startHere ? { heading: 'Start here', links: [data.startHere] } : null)
    : rails.isError && publicRails.data?.featured[0] ? { heading: 'Start here', links: [publicRails.data.featured[0]] } : null

  return (
    <aside className="rail" aria-label="You">
      <Link className="rail-profile" to={username ? `/${username}` : '/profile'}>
        <AvatarPill avatarKey={user.avatarKey} name={username ?? user.displayName} size={40} />
        <span className="rail-row__text">
          <span className="rail-row__title">{username ? `@${username}` : user.displayName}</span>
          {data ? (
            <span className="rail-row__detail">
              {data.profile.followerCount} {data.profile.followerCount === 1 ? 'follower' : 'followers'} · {data.profile.followingCount} following
            </span>
          ) : null}
        </span>
      </Link>

      {rails.isLoading ? <div className="river-skeleton rail__skeleton" aria-hidden="true" /> : null}

      {next ? (
        <section className="rail__section" aria-labelledby="rail-next">
          <h2 className="rail__heading" id="rail-next">{next.heading}</h2>
          {next.links.map((link) => <LinkRow key={`${link.kind}:${link.id}`} link={link} />)}
        </section>
      ) : null}

      {data && data.followingActivity.length > 0 ? (
        <section className="rail__section" aria-labelledby="rail-following">
          <h2 className="rail__heading" id="rail-following">Following</h2>
          {data.followingActivity.map((item) => (
            <Link key={item.entryId} className="rail-activity" to={`/${item.author.username}`}>
              <AvatarPill avatarKey={item.author.avatarKey} name={item.author.username} size={28} />
              <span className="rail-row__text">
                <span className="rail-activity__line"><strong>@{item.author.username}</strong> {item.text}</span>
                <time className="rail-row__detail" dateTime={item.createdAt}>{relativeTime(item.createdAt)}</time>
              </span>
            </Link>
          ))}
        </section>
      ) : suggestions.length > 0 && !rails.isLoading ? (
        <section className="rail__section" aria-labelledby="rail-suggested">
          <h2 className="rail__heading" id="rail-suggested">People to follow</h2>
          {suggestions.map((member) => (
            <div key={member.username} className="rail-suggestion">
              <Link className="rail-suggestion__profile" to={`/${member.username}`}>
                <AvatarPill avatarKey={member.avatarKey} name={member.username} size={32} />
                <span className="rail-row__text">
                  <span className="rail-row__title">@{member.username}</span>
                  {member.stat ? <span className="rail-row__detail">{member.stat}</span> : null}
                </span>
              </Link>
              <FollowButton username={member.username} signedIn followed={followed} />
            </div>
          ))}
        </section>
      ) : null}
    </aside>
  )
}
