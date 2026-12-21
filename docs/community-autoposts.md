# Community auto-posts (POC)

The API checks once per minute for an unused authored post. Enable it in the
API's environment and restart:

```dotenv
COMMUNITY_AUTOPOST_ENABLED=true
COMMUNITY_AUTOPOST_INTERVAL_MINUTES=1440
```

The default is disabled; the default interval when enabled is 24 hours (one post per day).
For a local demo, use an interval of `1`. Values must be positive whole minutes.
An invalid interval with publishing enabled prevents startup with a config error.

The collection contains 30 posts: code puzzles, practical tips, debugging and testing
prompts, React and TypeScript notes, accessibility checks, discussion questions,
and an event-loop video. With a fresh publication history, it supplies 30 daily
posts. Previously published ids remain used, so an existing history leaves fewer
than 30 posts to publish. The interval is elapsed time, not a fixed time of day.

The first post is eligible on the first tick, about one minute after startup.
Subsequent posts wait the configured interval from the last actual publication.
A restart preserves that timing. After downtime, only one post is published;
there is no catch-up burst. Disable the flag and restart to pause. Existing posts
remain visible. Scheduling runs only while the API is running.

Edit `content/community/autoposts.json` to add posts in publication order, then
rebuild/redeploy. Each id must be unique and permanent: changing a published id
makes it eligible as a new post. Editing an already published item's body does
not update the database copy. The publisher stops publishing when the list is
exhausted and does not recycle posts. Hidden/unpublished entries still count as
used; do not delete their database rows if you want to preserve that history.

Posts have no user account and appear as “Codeschooler · System”, with the normal
post layout, media, likes and comments. Publication uses the existing unique
rollup key and a serializable transaction to coordinate overlapping API instances.
A failed check is logged and retried on the next minute tick. There is no schema
migration, additional service, AI call, or paid generation dependency.
