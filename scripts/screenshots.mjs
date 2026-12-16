// Generates the README screenshots against a running production server.
// Usage: PORT=4020 node server/dist/main.js &  then  node scripts/screenshots.mjs http://localhost:4020
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4020';
const out = new URL('../docs/images/', import.meta.url).pathname;
const browser = await chromium.launch();

async function person(name) {
  const context = await browser.newContext({ viewport: { width: 980, height: 820 }, locale: 'pt-BR' });
  const page = await context.newPage();
  await page.goto(base);
  await page.getByLabel('Seu nome').fill(name);
  await page.getByRole('button', { name: 'Continuar' }).click();
  return page;
}

const ana = await person('Ana');
await ana.screenshot({ path: `${out}01-entrada.png` });

await ana.getByRole('button', { name: 'Criar sala' }).click();
await ana.waitForURL(/\/sala\//);
const code = ana.url().split('/').pop();

const bruno = await person('Bruno');
const carla = await person('Carla');
for (const page of [bruno, carla]) {
  await page.getByLabel('Código da sala').fill(code);
  await page.getByRole('button', { name: 'Entrar' }).click();
}
await ana.getByRole('listitem').nth(2).waitFor();

await ana.getByRole('button', { name: '13', exact: true }).click();
await bruno.getByRole('button', { name: '5', exact: true }).click();
await ana.getByText('votou', { exact: true }).first().waitFor();
await ana.waitForTimeout(500); // let the card transition finish
await ana.screenshot({ path: `${out}02-votando.png` });

await ana.getByRole('button', { name: 'Revelar' }).click();
await ana.getByTestId('average').waitFor();
await ana.waitForTimeout(500);
await ana.screenshot({ path: `${out}03-revelado.png` });

await browser.close();
console.log('screenshots saved to', out);
