import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Deck } from './Deck';

describe('Deck', () => {
  it('renders the 9 cards in order and marks the selected one', () => {
    render(<Deck selected="5" disabled={false} onSelect={vi.fn()} />);
    const names = screen.getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['1', '2', '3', '5', '8', '13', '21', '?', '☕']);
    expect(screen.getByRole('button', { name: '5' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '8' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onSelect with the clicked card', async () => {
    const onSelect = vi.fn();
    render(<Deck selected={null} disabled={false} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: '13' }));
    expect(onSelect).toHaveBeenCalledWith('13');
  });

  it('disabled blocks clicks', async () => {
    const onSelect = vi.fn();
    render(<Deck selected={null} disabled onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: '13' }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('keys 1-9 pick the cards in order', async () => {
    const onSelect = vi.fn();
    render(<Deck selected={null} disabled={false} onSelect={onSelect} />);
    await userEvent.keyboard('4');
    await userEvent.keyboard('9');
    expect(onSelect).toHaveBeenNthCalledWith(1, '5');
    expect(onSelect).toHaveBeenNthCalledWith(2, '☕');
  });

  it('keys do nothing once the votes are revealed', async () => {
    const onSelect = vi.fn();
    render(<Deck selected="5" disabled compact onSelect={onSelect} />);
    await userEvent.keyboard('1');
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '5' })).toHaveAttribute('aria-pressed', 'true');
  });
});
