import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingRoute } from './landing';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const TAGLINE = /Cada um escolhe sua carta em segredo\. Quando todos votaram, o time revela junto/;

function renderLanding() {
  return render(
    <MemoryRouter>
      <LandingRoute />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('scrum-poker:clientId', 'client-1');
});

describe('landing route', () => {
  it('asks for the name first and already says what the app is', () => {
    renderLanding();
    expect(screen.getByRole('heading', { level: 1, name: 'Scrum Poker' })).toBeInTheDocument();
    expect(screen.getByText(TAGLINE)).toBeInTheDocument();
    expect(screen.getByLabelText('Seu nome')).toBeInTheDocument();
  });

  it('greets the person inside the join card, with the same explanation beside it', () => {
    localStorage.setItem('scrum-poker:name', 'Anderson');
    renderLanding();
    expect(screen.getByText(TAGLINE)).toBeInTheDocument();
    expect(screen.getByText('Anderson')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trocar nome' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Entrar em uma sala' })).toBeInTheDocument();
  });
});
