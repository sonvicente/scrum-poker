// Empty in dev (Vite proxies /socket.io) and in prod (same origin as the page).
export const SERVER_URL: string | undefined = import.meta.env.VITE_SERVER_URL || undefined;
