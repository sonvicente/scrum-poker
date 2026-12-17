import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RoomHeader } from './RoomHeader';

describe('RoomHeader', () => {
  it('Sair calls onExit', async () => {
    const onExit = vi.fn();
    render(<RoomHeader code="ABC234" onExit={onExit} onCopyLink={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('shows the code and Copiar link only when the code is known', () => {
    const { rerender } = render(<RoomHeader onExit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Copiar link' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
    rerender(<RoomHeader code="ABC234" onExit={vi.fn()} onCopyLink={vi.fn()} />);
    expect(screen.getByText('ABC234')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar link' })).toBeInTheDocument();
  });
});
