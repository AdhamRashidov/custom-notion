import { sql } from 'drizzle-orm';

export const memberCount = sql<number>`(
  select count(*)::int from workspace_members m where m.workspace_id = workspaces.id
)`;
