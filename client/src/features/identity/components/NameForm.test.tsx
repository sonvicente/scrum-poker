import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NameForm } from './NameForm';

describe('NameForm', () => {
  it('blocks whitespace-only name and shows "Digite seu nome"', async () => {
    const onSubmit = vi.fn();
    render(<NameForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Seu nome'), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Digite seu nome')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('trims and submits; input maxLength is 30', async () => {
    const onSubmit = vi.fn();
    render(<NameForm onSubmit={onSubmit} />);
    const input = screen.getByLabelText('Seu nome');
    expect(input).toHaveAttribute('maxlength', '30');
    await userEvent.type(input, '  Ana ');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onSubmit).toHaveBeenCalledWith('Ana');
  });

  it('says why the name is asked and offers a placeholder', () => {
    render(<NameForm onSubmit={vi.fn()} />);
    expect(screen.getByText('Seu nome aparecerá para a equipe durante as votações.')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Digite seu nome…')).toBe(screen.getByLabelText('Seu nome'));
  });
});
