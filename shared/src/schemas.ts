import { z } from 'zod';

export const MAX_NAME_LENGTH = 30;
// Room rules. The server enforces them; the client quotes them in messages.
export const MAX_PARTICIPANTS = 20;
export const GRACE_MS = 120_000; // how long a dropped person keeps their seat and vote
export const ROOM_TTL_MS = 7_200_000; // how long an empty room survives

export const nameSchema = z.string().trim().min(1).max(MAX_NAME_LENGTH);

export const createPayloadSchema = z.object({
  clientId: z.string().min(1).max(64),
  name: z.string(),
});

export const joinPayloadSchema = createPayloadSchema.extend({ code: z.string() });

// The card itself is validated by the domain, which answers INVALID_CARD.
export const castPayloadSchema = z.object({ card: z.unknown() });
