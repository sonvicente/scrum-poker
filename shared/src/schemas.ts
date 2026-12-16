import { z } from 'zod';

export const nameSchema = z.string().trim().min(1).max(30);

export const createPayloadSchema = z.object({
  clientId: z.string().min(1).max(64),
  name: z.string(),
});

export const joinPayloadSchema = createPayloadSchema.extend({ code: z.string() });

// The card itself is validated by the domain, which answers INVALID_CARD.
export const castPayloadSchema = z.object({ card: z.unknown() });
