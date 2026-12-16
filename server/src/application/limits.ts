// Abuse limits for a server that is open to the internet.
export const MAX_ROOMS = 1000;
export const CREATE_LIMIT = 5; // room:create calls allowed per socket...
export const CREATE_WINDOW_MS = 60_000; // ...within this window
export const MAX_PAYLOAD_BYTES = 16 * 1024;
