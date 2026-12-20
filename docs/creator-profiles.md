# Profiles

`/:username` is a single vertical page on a flat neutral canvas. The site header
is unchanged. Identity and actions lead into one learning stats strip and an
inline activity summary, then Videos, Posts, an optional featured solution,
earned Awards & Milestones, Skills, and Links. Empty showcases disappear for
owners and visitors. No automatic solution gallery or owner solution list is
rendered or fetched: completion history is summarized in stats and awards.

The profile reuses `RiverEntry`, its code/media rendering, `PostComposerModal`,
and PR #90's follow controls/endpoints. Uploaded banners/media, DMs, follow
gates, billing and creator payouts remain deferred.

## Identity and curation

- Display name (80 characters) is separate from the unique username.
- Headline: 120 characters. Bio: 1000 characters. Empty values clear them.
- Curated skills: up to six labels, each 1–32 characters; trimmed and deduplicated
  case-insensitively. These are self-declared, separate from learning evidence.
- Links: GitHub, YouTube, website, X and optional external support. Only complete
  HTTPS URLs without credentials are accepted. External links use `noopener noreferrer`.
- Owners feature one published post, video or solution. The server verifies
  ownership and visibility on write and read. Post/video features stay within
  their section, deduplicated even when also present in paginated results.
  Solutions can be featured through their existing community owner controls.
- Owner actions: Continue Learning, Edit profile, Post and Share. One Private
  profile toggle lives at the bottom of the header; editing has no privacy or
  automatic-sharing checkbox. Posting and sharing are disabled while private.

## Visibility

Private or suspended authors' profiles, entries, comments and media are hidden
from other viewers, including direct entry links and community rails. Owners
can inspect their own private content. Anonymous link-preview requests expose
only public identity; private/missing profiles keep generic metadata. HTML and
profile preview images use `private, no-store` and recheck public visibility.

The deprecated autoShareSolutions flag no longer controls visibility. Verified
snapshots are retained even while private and become visible when public,
unless explicitly unpublished or moderated. Legacy recovery only publishes a
retained draft when its exact source matches a successful server attempt.
Existing entries, including unpublished ones, are never republished by recovery.

## Content queries

`GET /community/entries` accepts `authorUsername` and `profileSection`: `media`,
`posts`, or `created`. Sections require an author and have independent keyset
pagination by creation time and ID. Media contains YouTube video posts; Posts
contains other posts, including images. The profile never fetches the bulk
`created` section. One selected solution is fetched by ID when featured.
Generated solution titles use curriculum titles without dates; custom titles
are preserved. Featured solutions retain owner View/Rename/Unpublish controls.

## Progress

Challenges use unique current exercise IDs, with legacy aliases projected onto
canonical IDs. Projects count application projects with all milestones complete.
Knowledge counts current lessons explicitly marked read, not inferred mastery.
Level/XP uses existing learning service rules. Activity reports all-time active
days, quiz correct/answered counts, and currently published solution count.

Learning-derived skills show completed/total exercises tagged with each skill,
with readable labels. Percentages measure completion, not proficiency. Earned
awards keep icons, descriptions, XP bonuses and unlocked status.

## Verification

- Server profile/community tests cover validation, featuring, author pagination,
  privacy across routes, legacy recovery and honest curriculum denominators.
- Web component tests cover reused community cards, follow controls and cache
  insertion into the correct author/section after posting.
- Playwright checks rich and sparse profiles at 1440px and 390px, no gradients
  or horizontal overflow, no bulk solution queries, owner editing/focus,
  featuring and privacy. Screenshots use mocked content and thumbnails.
- Node tests exercise anonymous metadata generation and privacy fallbacks.
