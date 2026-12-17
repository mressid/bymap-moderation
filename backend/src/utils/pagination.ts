import { z } from 'zod';

// ?page=2&limit=20  (strings from the URL are coerced to numbers)
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const toSkip = (p: { page: number; limit: number }) => (p.page - 1) * p.limit;
