// Empty in dev (the Vite dev server also runs the Worker) and in prod (same origin as the page).
export const SERVER_URL: string | undefined = import.meta.env.VITE_SERVER_URL || undefined;
