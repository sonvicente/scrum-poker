import { expect, test } from '@playwright/test';
import { card, createRoom, joinRoom, newPerson, participants } from './helpers';

test('reload keeps the seat and the vote', async ({ browser }) => {
  const ana = await newPerson(browser, 'Ana');
  const bruno = await newPerson(browser, 'Bruno');
  const code = await createRoom(ana);
  await joinRoom(bruno, code);

  await card(bruno, '8').click();
  await expect(participants(ana).getByText('votou', { exact: true })).toHaveCount(1);

  await bruno.reload();
  await expect(card(bruno, '8')).toHaveAttribute('aria-pressed', 'true');
  await expect(participants(ana).getByRole('listitem')).toHaveCount(2);
  await expect(participants(ana).getByText('votou', { exact: true })).toHaveCount(1);
});

test('same person in two tabs is one participant', async ({ browser }) => {
  const ana = await newPerson(browser, 'Ana');
  await createRoom(ana);

  const secondTab = await ana.context().newPage();
  await secondTab.goto(ana.url());
  await expect(participants(secondTab).getByRole('listitem')).toHaveCount(1);
  await expect(participants(ana).getByRole('listitem')).toHaveCount(1);

  await secondTab.close();
  // A round trip after the close proves the server processed the disconnect.
  await card(ana, '3').click();
  await expect(participants(ana)).toContainText('votou');
  await expect(participants(ana)).not.toContainText('desconectado');
});

test('unknown room shows the friendly message', async ({ browser }) => {
  const ana = await newPerson(browser, 'Ana');
  await ana.goto('/sala/ZZZZZZ');
  await expect(ana.getByText('Sala não encontrada ou expirada')).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Criar nova sala' })).toBeVisible();
});

test('lowercase code with spaces joins the room', async ({ browser }) => {
  const ana = await newPerson(browser, 'Ana');
  const bruno = await newPerson(browser, 'Bruno');
  const code = await createRoom(ana);

  await bruno.getByLabel('Código da sala').fill(` ${code.toLowerCase()} `);
  await bruno.getByRole('button', { name: 'Entrar' }).click();
  await expect(bruno.getByText(code, { exact: true })).toBeVisible();
  await expect(participants(ana).getByRole('listitem')).toHaveCount(2);
});
