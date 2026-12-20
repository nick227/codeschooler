import { Link } from 'react-router-dom'
import { useCommunityRails, useCurrentUser, useMyCommunityRails } from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { KindTile } from './RiverCards'
import { relativeTime } from './riverFormat'

type RailLink = { kind: 'challenge' | 'project' | 'knowledge' | 'interview'; id: string; title: string; href: string; detail: string | null }

function LinkRow({ link }: { link: RailLink }) {
  return (
    <Link className="rail-row" to={link.href}>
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

/** Right rail: the signed-in viewer's profile, unfinished work and people they follow. */
export function PersonalRail() {
  const currentUser = useCurrentUser()
  const rails = useMyCommunityRails(Boolean(currentUser.data))
  if (!currentUser.data) {
    return (
      <aside className="rail" aria-label="You">
        <p className="rail__empty"><Link to="/profile">Sign in</Link> to follow people and pick up where you left off.</p>
      </aside>
    )
  }
  const data = rails.data
  if (!data) return <aside className="rail" aria-label="You" aria-busy="true"><div className="river-skeleton rail__skeleton" /></aside>
  const { profile } = data
  return (
    <aside className="rail" aria-label="You">
      {profile.username ? (
        <Link className="rail-profile" to={`/${profile.username}`}>
          <AvatarPill avatarKey={profile.avatarKey} name={profile.username} size={40} />
          <span className="rail-row__text">
            <span className="rail-row__title">@{profile.username}</span>
            <span className="rail-row__detail">
              {profile.followerCount} {profile.followerCount === 1 ? 'follower' : 'followers'} · {profile.followingCount} following
            </span>
          </span>
        </Link>
      ) : null}

      {data.continue.length > 0 ? (
        <section className="rail__section" aria-labelledby="rail-continue">
          <h2 className="rail__heading" id="rail-continue">Continue</h2>
          {data.continue.map((link) => <LinkRow key={`${link.kind}:${link.id}`} link={link} />)}
        </section>
      ) : null}

      {data.followingActivity.length > 0 ? (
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
      ) : null}
    </aside>
  )
}
