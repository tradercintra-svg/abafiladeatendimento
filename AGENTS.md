<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Tutors have their own login (email + password, or email code/link) and a unique-CPF profile in `tutors`; animals live in `animals`. Tickets are created/cancelled only through the RPCs `create_ticket` / `cancel_my_ticket` (never give anon direct table access, rows hold CPF and documents).
- Roles: `admin` and `staff` in `user_roles`. Nobody gets a role automatically; the first admin is claimed once through `claim_first_admin()` at /admin, then admins manage the team in the "Equipe" tab. Server functions in `src/lib/admin.functions.ts` re-check the role on the server (`assertRole`) before using the service-role client.
- Tutors cannot delete rows directly (RLS): deleting an animal or an account goes through server functions in `src/lib/tutor.functions.ts`, which also clean storage and anonymise ticket history (`src/lib/tutor-cleanup.server.ts`).
