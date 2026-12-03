# Project Notes

## Git

- Never commit or push unless the user explicitly says to, and only the changes they name. Approval for one commit does not carry over to the next.
- When asked to stash, stash everything. Do not drop stashes unless asked.
- Commit messages end with the Co-Authored-By line given by the harness.

## Database Migrations

Always generate migrations using the drizzle command — never write migration SQL or edit the journal manually:

```
npm run db:generate
```

- The local `.env` points at the same database as the deployed app. Applying a migration changes production immediately.
- Deploy code before any migration that drops or renames a column or table the deployed code still reads. Otherwise the live app returns 500s.
- Ask before applying a migration, and before dropping or altering tables outside a migration.

## Deleting data

- Characters and adventures are soft-deleted (`deleted_at`); reads must filter `isNull(deletedAt)`.
- Everything else is hard-deleted: backgrounds, items, locations, item categories, character groups, saved scenes, tracking cards and character images.
- Any hard delete that has a file must also remove it from storage (`removeFromStorage`).
- A delete must broadcast the matching websocket payload (see `shared/types/sync.ts`) so the display and session update.
- A foreign key without an `ON DELETE` rule (for example `display_state.selected_background_id`) must be cleared in the handler before the delete.

## Auth

- The DM signs in with Supabase email/password. The browser uses the publishable key; the server verifies tokens with the secret key.
- Players join a room at `/join` and get a stateless room-scoped token. They may only call the routes in `PLAYER_ROUTES` (`server/middleware/auth.ts`), and each handler must also check ownership (`assertCharacterAccess`).
- Everything not allowlisted is DM-only. Public routes are listed explicitly in the middleware.

## Working style

- Fix bugs found along the way instead of only reporting them.
- Test changes against the running app (throwaway users and data, cleaned up afterward) in addition to lint and unit tests, and report what was and wasn't verified.
- Don't claim something works without having run it.
