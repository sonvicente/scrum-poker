import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { JoinForm } from './JoinForm';

describe('JoinForm', () => {
  it('sends " ab3k9z " as AB3K9Z', async () => {
    const onJoin = vi.fn();
    render(<JoinForm onJoin={onJoin} onCreate={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Código da sala'), ' ab3k9z ');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(onJoin).toHaveBeenCalledWith('AB3K9Z');
  });

  it('does not join with an empty code and says so', async () => {
    const onJoin = vi.fn();
    render(<JoinForm onJoin={onJoin} onCreate={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(onJoin).not.toHaveBeenCalled();
    expect(screen.getByText('Digite o código da sala')).toBeInTheDocument();
  });

  it('"Criar sala" calls onCreate', async () => {
    const onCreate = vi.fn();
    render(<JoinForm onJoin={vi.fn()} onCreate={onCreate} />);
    await userEvent.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(onCreate).toHaveBeenCalled();
  });
});
