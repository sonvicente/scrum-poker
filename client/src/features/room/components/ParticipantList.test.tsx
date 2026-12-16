import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ParticipantView } from '@scrum-poker/shared';
import { ParticipantList } from './ParticipantList';

const p = (over: Partial<ParticipantView>): ParticipantView => ({
  id: 'x',
  isMe: false,
  name: 'Ana',
  connected: true,
  hasVoted: false,
  vote: null,
  ...over,
});

describe('ParticipantList', () => {
  it('renders <b>x</b> as literal text, not bold', () => {
    const { container } = render(<ParticipantList revealed={false} participants={[p({ name: '<b>x</b>' })]} />);
    expect(screen.getByText('<b>x</b>')).toBeInTheDocument();
    expect(container.querySelector('b')).toBeNull();
  });

  it('shows only "votou" or "pensando" before reveal, never a card', () => {
    render(
      <ParticipantList
        revealed={false}
        participants={[p({ id: 'a', name: 'Ana', hasVoted: true }), p({ id: 'b', name: 'Bruno' })]}
      />,
    );
    expect(screen.getByText('votou')).toBeInTheDocument();
    expect(screen.getByText('pensando')).toBeInTheDocument();
  });

  it('shows the card after reveal and a dash for who did not vote', () => {
    render(
      <ParticipantList
        revealed
        participants={[
          p({ id: 'a', name: 'Ana', hasVoted: true, vote: '13' }),
          p({ id: 'b', name: 'Bruno' }),
        ]}
      />,
    );
    expect(screen.getByText('13')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('votou')).not.toBeInTheDocument();
  });

  it('marks disconnected participants', () => {
    render(<ParticipantList revealed={false} participants={[p({ connected: false })]} />);
    expect(screen.getByText('desconectado')).toBeInTheDocument();
  });
});
