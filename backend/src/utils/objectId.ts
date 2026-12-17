import { z } from 'zod';

// A Mongo id is 24 hex characters. Validating it avoids a CastError (500) on bad input.
export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
