import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useToggleFollow } from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { CodeExcerpt } from './CodeExcerpt'

export type Member = { username: string; avatarKey: string | null; stat: string | null }
export type Prompt = { id: string; text: string; href: string }
export type FeaturedCode = {
  entryId: string
  author: { username: string; avatarKey: string | null }
  title: string
  href: string | null
  excerpt: string
}

/** Members shown in the strip under the composer, and at most in the mid-feed shelf. */
export const STRIP_MEMBERS = 5
/** A strip or shelf with fewer members than this is not worth a row. */
export const MIN_MEMBERS = 3

/** Featured members split into what the strip, the shelf and the rail's suggestions show, without repeats. */
export function splitMembers(members: Member[], viewer: string | null | undefined) {
  const others = members.filter((member) => member.username !== viewer)
  const strip = others.length >= MIN_MEMBERS ? others.slice(0, STRIP_MEMBERS) : []
  const rest = others.slice(strip.length)
  return { strip, shelf: rest.slice(0, STRIP_MEMBERS), rest }
}

export type FollowProps = { signedIn: boolean; followed: ReadonlySet<string> }

export function FollowButton({ username, signedIn, followed }: { username: string } & FollowProps) {
  const toggle = useToggleFollow()
  const [override, setOverride] = useState<boolean | null>(null)
  const following = override ?? followed.has(username)
  if (!signedIn) return <Link className="member-follow" to="/profile">Follow</Link>
  return (
    <button
      type="button"
      className={`member-follow${following ? ' is-following' : ''}`}
      aria-pressed={following}
      aria-label={`${following ? 'Unfollow' : 'Follow'} @${username}`}
      disabled={toggle.isPending}
      onClick={() => {
        const next = !following
        setOverride(next)
        toggle.mutate({ username, following: next }, { onError: () => setOverride(!next) })
      }}
    >
      {following ? 'Following' : 'Follow'}
    </button>
  )
}

function MemberCard({ member, ...follow }: { member: Member } & FollowProps) {
  return (
    <li className="member-card">
      <Link className="member-card__profile" to={`/${member.username}`}>
        <AvatarPill avatarKey={member.avatarKey} name={member.username} size={56} />
        <span className="member-card__handle">@{member.username}</span>
        <span className="member-card__stat">{member.stat ?? ' '}</span>
      </Link>
      <FollowButton username={member.username} {...follow} />
    </li>
  )
}

/** The featured-members strip above the river. */
export function MembersStrip({ members, ...follow }: { members: Member[] } & FollowProps) {
  if (members.length < MIN_MEMBERS) return null
  return (
    <section className="members-strip" aria-label="Featured members">
      <ul className="members-row">
        {members.map((member) => <MemberCard key={member.username} member={member} {...follow} />)}
      </ul>
    </section>
  )
}

/** A mid-feed shelf of more members, on a card so it reads as a distinct shape. */
export function MembersShelf({ members, ...follow }: { members: Member[] } & FollowProps) {
  return (
    <section className="river-break river-break--shelf" aria-label="More people to follow">
      <h2 className="river-break__heading">People to follow</h2>
      <ul className="members-row">
        {members.map((member) => <MemberCard key={member.username} member={member} {...follow} />)}
      </ul>
    </section>
  )
}

/** A wide statement block holding one interview discussion question. */
export function PromptBreak({ prompt }: { prompt: Prompt }) {
  return (
    <section className="river-break river-break--prompt" aria-label="Interview question">
      <p className="river-break__question">{prompt.text}</p>
      <Link className="river-break__action" to={prompt.href}>Practise answering →</Link>
    </section>
  )
}

/** A split card: dark code on the left, who wrote it and what it solves on the right. */
export function CodeBreak({ code }: { code: FeaturedCode }) {
  return (
    <section className="river-break river-break--code" aria-label="Recent solution">
      <div className="river-break__code"><CodeExcerpt code={code.excerpt} /></div>
      <div className="river-break__meta">
        <Link className="river-break__author" to={`/${code.author.username}`}>
          <AvatarPill avatarKey={code.author.avatarKey} name={code.author.username} size={28} />
          <span>@{code.author.username}</span>
        </Link>
        <p className="river-break__title">{code.title}</p>
        {code.href ? <Link className="river-break__action" to={code.href}>Try it →</Link> : null}
      </div>
    </section>
  )
}
