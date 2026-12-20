# Profiles

`/:username` is a single vertical page on a flat neutral canvas. The site header
is unchanged. Identity and actions lead into one learning stats strip and an
inline activity summary, then Videos, a continuous composer/post feed, and
earned Awards & Milestones. About and social links live in the header. Empty showcases disappear for
owners and visitors. No automatic solution gallery or owner solution list is
rendered or fetched: completion history is summarized in stats and awards.

The profile reuses `RiverEntry`, its code/media rendering, `PostComposerModal`,
and PR #90's follow controls/endpoints. Uploaded banners/media, DMs, follow
gates, billing and creator payouts remain deferred.

## Identity and curation

- One name: the username identifies the user and forms the profile URL (2–20
  letters, digits, underscores or hyphens). Name changes update the stored
  display-name compatibility field; public/auth responses use the username.
- About: up to 1000 characters, editable inline in the header with Name and Avatar.
- Social accounts: GitHub, YouTube, Patreon and Buy Me a Coffee. Owners enter
  usernames, optionally prefixed with `@`, through `socialHandles`; the server
  generates canonical HTTPS URLs in the existing `links` JSON. URLs, path
  separators and query strings are rejected. Empty fields remove accounts.
  Existing recognized account URLs prefill the form, including Patreon/Buy Me
  a Coffee accounts previously saved as a support link.
- Skills, headline, generic support links, website and X are absent from the
  profile UI. Legacy storage remains intact; no database migration is needed.
- Owners edit Name and About directly as plain text. Blur saves; Enter saves
  Name and Ctrl/Cmd+Enter saves About. Escape restores the last saved value.
  Invalid or failed saves preserve the draft with an inline error and retry.
  The avatar itself opens its preset selector. There is no Edit button or form.
- Missing social accounts appear as Add GitHub/YouTube/Patreon/Buy Me a Coffee
  chips. Existing chips open a username input with Save, Remove and Cancel;
  visitors see external links. Changing one account preserves the others.
- One Private profile toggle remains at the header bottom. Visitors see Follow.
- Public-profile owners post through the shared community composer immediately
  adjoining their posts in one bordered feed, with no Posts heading. Text,
  code and linked media remain supported. Failed posts preserve the draft;
  successful posts insert into the correct section. Private profiles have no
  composer. Videos remain above the feed, each item rendered once.
- Featuring is removed: no feature controls, labels, pin ordering, featured
  solution cards or featured-entry requests. Legacy IDs remain stored for API
  compatibility but have no effect on the profile.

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
`created` section or individual solutions. Existing community solution
management remains available outside the profile, without a feature action.

## Progress

Challenges use unique current exercise IDs, with legacy aliases projected onto
canonical IDs. Projects count application projects with all milestones complete.
Knowledge counts current lessons explicitly marked read, not inferred mastery.
Level/XP uses existing learning service rules. Activity reports all-time active
days, quiz correct/answered counts, and currently published solution count.

Earned awards keep icons, descriptions, XP bonuses and unlocked status.
Learning-derived skill data remains available to existing API consumers but is
not rendered on the profile.

## Verification

- Server profile/community tests cover validation, featuring, author pagination,
  privacy across routes, legacy recovery and honest curriculum denominators.
- Web component tests cover reused community cards, follow controls and cache
  insertion into the correct author/section after posting.
- Playwright checks rich and sparse profiles at 1440px and 390px, no gradients
  or horizontal overflow, no bulk solution queries, direct editing/cancellation, name/URL changes, social chips,
  posting retries and privacy. Screenshots use mocked content and thumbnails.
- Node tests exercise anonymous metadata generation and privacy fallbacks.
