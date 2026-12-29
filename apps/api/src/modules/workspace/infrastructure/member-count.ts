import { sql } from 'drizzle-orm';

/** Mehmonlar a'zo hisoblanmaydi. */
export const memberCount = sql<number>`(
  select count(*)::int from workspace_members m where m.workspace_id = workspaces.id and m.role <> 'guest'
)`;
