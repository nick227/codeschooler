# Shared Community entry envelope

Challenge solutions, completed multi-file Project solutions, and native Community posts use a shared **Community entry** record with a kind and a typed payload instead of separate social records per product mode. This keeps authorship, publication state, likes, comments, and feed ordering common while preserving the distinction between immutable **Community solution** snapshots and mutable drafts or **Attempts**; each kind/payload pairing must still be validated explicitly.

Comments are separate records so their author, visibility, and deletion lifecycle do not complicate the entry envelope. The entry's comment count is updated in the same transaction as comment creation or deletion, trading a small write cost for a lightweight feed projection.
