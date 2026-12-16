import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ParticipantView } from '@scrum-poker/shared';
import { Result } from './Result';

const p = (name: string, vote: ParticipantView['vote']): ParticipantView => ({
  id: name,
  isMe: false,
  name,
  connected: true,
  hasVoted: vote !== null,
  vote,
});

describe('Result', () => {
  it('shows the average and the divergence warning', () => {
    render(<Result participants={[p('Ana', '3'), p('Bruno', '5'), p('Carla', '8')]} />);
    expect(screen.getByText('5,3')).toBeInTheDocument();
    expect(screen.getByText(/Votos divergentes/)).toBeInTheDocument();
  });

  it('shows "—" and no divergence warning when nobody voted numerically', () => {
    render(<Result participants={[p('Ana', '?'), p('Bruno', '☕')]} />);
    expect(screen.getByTestId('average')).toHaveTextContent('—');
    expect(screen.queryByText(/Votos divergentes/)).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });

  it('shows "—" when nobody voted at all', () => {
    render(<Result participants={[p('Ana', null), p('Bruno', null)]} />);
    expect(screen.getByTestId('average')).toHaveTextContent('—');
  });

  it('shows "Sem voto" for participants who did not vote', () => {
    render(<Result participants={[p('Ana', '5'), p('Bruno', null)]} />);
    expect(screen.getByText('Sem voto')).toBeInTheDocument();
    expect(screen.getByText('Bruno')).toBeInTheDocument();
  });

  it('does not show "Sem voto" when everybody voted', () => {
    render(<Result participants={[p('Ana', '5'), p('Bruno', '5')]} />);
    expect(screen.queryByText('Sem voto')).not.toBeInTheDocument();
  });
});
