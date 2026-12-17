import { z } from 'zod';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../constants';
import { PageRequest } from '../types';

// ?page=2&limit=20  (strings from the URL are coerced to numbers)
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const toSkip = (p: PageRequest) => (p.page - 1) * p.limit;
