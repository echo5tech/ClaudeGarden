# Rolling back a release

Applies to the release that joins the July features and the September web
design, up to migration `20261225220000_account_safety.sql`.

## Before releasing

1. Note the live web deploy's ID, and the commit it was built from.
2. Back up the database (`supabase db dump`, or confirm a restorable backup).
   A dump does not include files in Storage.
3. Apply the migrations to staging first. They only move forward: there are no
   down migrations.

## Web

Republish the previous deploy in Netlify. The June web app reads tables and
columns that still exist, so it runs against the new schema with three caveats:

- it doesn't know about blocks, takedowns or notifications, but the database
  still enforces blocks and takedowns for it;
- its bed designer ignores `removed_at`: plants taken out of a bed reappear, and
  saving there deletes rows for good, along with their tasks and photos' links;
- followers can no longer open private gardens, whichever web app is live.

Nothing here has been rehearsed. Try the previous deploy against staging once
the migrations are applied there, before relying on it.

## Database

Prefer a new migration that undoes one decision over restoring a backup, which
loses everything written since.

| To undo | Add a migration that |
|---|---|
| Owner-only private gardens | recreates `gardens_select_visible` with the follows clause from `20260705130000_reminder_engine.sql` |
| The daily Botanist limit | replaces `use_botanist_message()`; keep it security definer and callable only by signed-in users |
| Column limits on posts and comments | grants the wider update again. This also lets authors undo takedowns, so avoid it |

Restore the backup only if data was damaged, and expect to lose sign-ups and
edits made after it was taken.

## Edge Functions

Functions are versioned apart from the web app. Redeploy from the previous
commit: `git checkout <commit> -- supabase/functions`, then
`supabase functions deploy <name>`. The current `botanist-chat` needs
`use_botanist_message()`, so deploy it only after the migrations.

## The branch itself

Before a merge, drop the branch; nothing else changed. After one, revert the
merge commit on `main` with `git revert -m 1 <merge>` and let Netlify rebuild.
Leave the migration files in place if any database has already applied them.
