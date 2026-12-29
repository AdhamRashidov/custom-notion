import type { RateLimit } from '../../../shared/domain/rate-limit.js';

export const shareLimit = (userId: string): RateLimit => ({
  message: 'You’ve shared with too many people. Try again in an hour',
  quotas: [{ key: `share:${userId}`, limit: 100, windowMs: 60 * 60_000 }],
});
