export type Quota = { key: string; limit: number; windowMs: number };
export type RateLimit = { message: string; quotas: Quota[] };
