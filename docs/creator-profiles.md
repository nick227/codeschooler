# Creator profiles

`/:username` is one scrollable creator page: identity, featured work, media,
created solutions and posts. Desktop uses a roughly 70/30 content/evidence
layout. Below 1024px the rail moves below posts, with a compact credibility
summary after the showcase. Empty public showcase sections disappear.

The profile reuses `RiverEntry`, its media/code rendering and interactions,
`PostComposerModal`, and PR #90's `FollowControls`/follow endpoints. The cover
uses the same preset or deterministic username colors as the avatar. Custom
banner uploads, DMs, follow gates, billing and creator payouts are deferred.

## Identity and curation

- Display name (80 characters) is separate from the unique username. Legacy
  username provisioning and auth responses preserve the display name.
- Headline: 120 characters. About/bio: 1000 characters. Empty values clear them.
- Skills: up to six labels, each 1–32 characters. Trimmed and deduplicated
  case-insensitively, preserving the first label and ordering. These are
  self-declared, not learning evidence.
- Links: GitHub, YouTube, website, X and optional external support/Patreon.
  Only complete HTTPS URLs without embedded credentials are accepted. Blank
  fields remove links. External destinations open with `noopener noreferrer`.
- Owners feature one published post or solution using its existing entry ID.
  The server verifies ownership and visibility on write and again on read.
- Edit profile contains public/private and automatic solution-sharing settings.
  Owners can manage published and unpublished challenge/project solutions in
  a separate management disclosure; visitors never receive that list.

## Content queries

`GET /community/entries` accepts `authorUsername` and optional `profileSection`:
`media`, `created`, or `posts`. A section requires an author. Author profiles
must be public and unsuspended, except that a private owner can view their own
published work. Entries must still be published and not hidden.

Each section has independent keyset pagination, ordered newest-first by
creation time and ID. Media contains posts with attached media; Created
contains challenge/project solutions; Posts contains posts without media.
The featured entry is excluded from the rendered sections. Media thumbnails
expand into the shared community card, including likes and comments.
Generated solution titles use curriculum titles without appended dates;
custom titles are preserved. No separate gallery/post storage is introduced.

## Progress

Curriculum bars report completed exercises divided by unique exercise IDs
in each current track. Legacy aliases project onto current IDs without
counting an exercise twice. Only started tracks are displayed. These are
completion figures, not inferred expertise percentages. Shipped counts
application projects whose milestones are all complete. Existing level/XP,
streak and awards remain backed by the learning services.

## Verification

- `creatorProfile.test.ts`: identity, URL/tag validation, pin ownership and
  visibility, author pagination and privacy, curriculum denominators.
- Existing profile/follow/community suites cover reused routes and behavior.
- `creator-profile.spec.ts`: rich and two-post sparse profiles at 1440px and
  390px, no overflow/tabs, deduplication, owner editing/focus and featuring.
  Screenshots use explicitly mocked creator content and thumbnails.
