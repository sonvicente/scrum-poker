import { expect, test } from '@playwright/test';
import { card, createRoom, joinRoom, newPerson, participants } from './helpers';

test('three people vote in secret, reveal and reset', async ({ browser }) => {
  const framesSeenByC: string[] = [];
  const ana = await newPerson(browser, 'Ana');
  const bruno = await newPerson(browser, 'Bruno');
  const carla = await newPerson(browser, 'Carla', framesSeenByC);

  const code = await createRoom(ana);
  await joinRoom(bruno, code);
  await joinRoom(carla, code);
  await expect(participants(carla).getByRole('listitem')).toHaveCount(3);

  await card(ana, '13').click();
  await card(bruno, '5').click();

  // Carla sees that two people voted, but not what they voted.
  const list = participants(carla);
  await expect(list.getByText('votou', { exact: true })).toHaveCount(2);
  await expect(list).not.toContainText('13');
  await expect(list).not.toContainText(/\b5\b/);

  // SECRECY on the wire: capture must be real, and no vote value may have arrived.
  const wire = framesSeenByC.join('\n');
  expect(wire).toContain('"hasVoted":true');
  expect(wire).not.toMatch(/"vote":"13"/);
  expect(wire).not.toMatch(/"vote":"5"/);

  await ana.getByRole('button', { name: 'Revelar' }).click();
  for (const page of [ana, bruno, carla]) {
    await expect(participants(page)).toContainText('13');
    await expect(participants(page)).toContainText('5');
    await expect(page.getByTestId('average')).toHaveText('9');
    await expect(page.getByText(/Votos divergentes/)).toBeVisible();
  }

  await bruno.getByRole('button', { name: 'Nova votação' }).click();
  for (const page of [ana, bruno, carla]) {
    await expect(page.getByTestId('average')).toHaveCount(0);
    await expect(participants(page)).not.toContainText('13');
    await expect(participants(page).getByText('votou', { exact: true })).toHaveCount(0);
  }
});

test('picking a card after reveal is blocked', async ({ browser }) => {
  const ana = await newPerson(browser, 'Ana');
  await createRoom(ana);
  await card(ana, '8').click();
  await ana.getByRole('button', { name: 'Revelar' }).click();
  await expect(card(ana, '13')).toBeDisabled();
  await expect(card(ana, '8')).toHaveAttribute('aria-pressed', 'true');
});
