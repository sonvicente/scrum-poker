import { expect, type Browser, type Page } from '@playwright/test';

// Each person gets their own browser context: separate localStorage, so a separate clientId.
export async function newPerson(browser: Browser, name: string, frames?: string[]): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  if (frames) {
    page.on('websocket', (ws) => ws.on('framereceived', (frame) => frames.push(String(frame.payload))));
  }
  await page.goto('/');
  await page.getByLabel('Seu nome').fill(name);
  await page.getByRole('button', { name: 'Continuar' }).click();
  return page;
}

export async function createRoom(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Criar sala' }).click();
  await page.waitForURL(/\/sala\/[A-Z2-9]{6}$/);
  const code = page.url().split('/').pop()!;
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  return code;
}

export async function joinRoom(page: Page, code: string): Promise<void> {
  await page.getByLabel('Código da sala').fill(code);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText(code, { exact: true })).toBeVisible();
}

export const card = (page: Page, value: string) => page.getByRole('button', { name: value, exact: true });

export const participants = (page: Page) => page.getByRole('list', { name: 'Participantes' });
