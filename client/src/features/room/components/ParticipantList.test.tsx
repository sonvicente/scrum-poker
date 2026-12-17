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

  it('speaks in shapes before the reveal: dots while thinking, a check once voted', () => {
    const { container } = render(
      <ParticipantList
        revealed={false}
        participants={[p({ id: 'a', name: 'Ana', hasVoted: true }), p({ id: 'b', name: 'Bruno' })]}
      />,
    );
    const voted = container.querySelector('[data-state="voted"]')!;
    const thinking = container.querySelector('[data-state="thinking"]')!;
    expect(voted.querySelector('svg')).not.toBeNull();
    expect(thinking.querySelector('svg')).toBeNull();
    expect(thinking.querySelectorAll('.rounded-full')).toHaveLength(3);
    // The words are still there for screen readers.
    expect(voted).toHaveTextContent('votou');
    expect(thinking).toHaveTextContent('pensando');
  });

  it('shows presence in the icon square and keeps the vote state in the tile', () => {
    const { container } = render(
      <ParticipantList revealed={false} participants={[p({ connected: false, hasVoted: true })]} />,
    );
    const icon = container.querySelector('[data-presence="offline"]')!;
    expect(icon.querySelector('svg')).not.toBeNull();
    expect(icon).toHaveTextContent('desconectado');
    // A person who voted and dropped still shows the check: the vote is kept for a while.
    expect(container.querySelector('[data-state="voted"]')).not.toBeNull();
  });

  it('marks who you are and shows the hover text of each state', () => {
    const { container } = render(
      <ParticipantList
        revealed={false}
        participants={[
          p({ id: 'a', name: 'Ana', isMe: true, hasVoted: true }),
          p({ id: 'b', name: 'Bruno' }),
          p({ id: 'c', name: 'Carla', connected: false }),
        ]}
      />,
    );
    expect(screen.getAllByText('(você)')).toHaveLength(1);
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(container.querySelector('[title="Votou"]')).not.toBeNull();
    expect(container.querySelector('[title="Pensando"]')).not.toBeNull();
    expect(container.querySelector('[title^="Desconectado."]')).toHaveAttribute(
      'title',
      expect.stringContaining('2 minutos'),
    );
  });
});
