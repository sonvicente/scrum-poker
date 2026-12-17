import { act, render, screen } from '@testing-library/react';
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

  it('shows how many people voted before the reveal, and hides it after', () => {
    const { rerender } = render(<Controls revealed={false} onReveal={vi.fn()} onReset={vi.fn()} voted={3} total={5} />);
    expect(screen.getByText('3 de 5 votaram')).toBeInTheDocument();
    rerender(<Controls revealed onReveal={vi.fn()} onReset={vi.fn()} voted={3} total={5} />);
    expect(screen.queryByText('3 de 5 votaram')).not.toBeInTheDocument();
  });

  it('asks to confirm before throwing away votes nobody has seen', async () => {
    const onReset = vi.fn();
    render(<Controls revealed={false} onReveal={vi.fn()} onReset={onReset} voted={2} total={4} />);
    await userEvent.click(screen.getByRole('button', { name: 'Nova votação' }));
    expect(onReset).not.toHaveBeenCalled();
    expect(screen.getByText('Isso apaga os votos já dados.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar nova votação' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('starts over in one click once the votes are revealed', async () => {
    const onReset = vi.fn();
    render(<Controls revealed onReveal={vi.fn()} onReset={onReset} voted={4} total={4} />);
    await userEvent.click(screen.getByRole('button', { name: 'Nova votação' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('drops the confirmation by itself after a few seconds', () => {
    vi.useFakeTimers();
    try {
      render(<Controls revealed={false} onReveal={vi.fn()} onReset={vi.fn()} voted={1} total={2} />);
      act(() => screen.getByRole('button', { name: 'Nova votação' }).click());
      expect(screen.getByRole('button', { name: 'Confirmar nova votação' })).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(screen.getByRole('button', { name: 'Nova votação' })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('R reveals and N starts over, but never while typing in a field', async () => {
    const onReveal = vi.fn();
    const onReset = vi.fn();
    render(
      <>
        <input aria-label="campo" />
        <Controls revealed={false} onReveal={onReveal} onReset={onReset} />
      </>,
    );
    await userEvent.keyboard('r');
    await userEvent.keyboard('n');
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByLabelText('campo'));
    await userEvent.keyboard('rn');
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('ignores R and N with a modifier key, so browser shortcuts still work', async () => {
    const onReveal = vi.fn();
    render(<Controls revealed={false} onReveal={onReveal} onReset={vi.fn()} />);
    await userEvent.keyboard('{Control>}r{/Control}');
    expect(onReveal).not.toHaveBeenCalled();
  });
});
