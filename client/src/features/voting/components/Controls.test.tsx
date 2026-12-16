import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Controls } from './Controls';

describe('Controls', () => {
  it('clicking Revelar and Nova votação calls the handlers', async () => {
    const onReveal = vi.fn();
    const onReset = vi.fn();
    render(<Controls revealed={false} onReveal={onReveal} onReset={onReset} />);
    await userEvent.click(screen.getByRole('button', { name: 'Revelar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nova votação' }));
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('Revelar is disabled once revealed, Nova votação stays available', () => {
    render(<Controls revealed onReveal={vi.fn()} onReset={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Revelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Nova votação' })).toBeEnabled();
  });
});
