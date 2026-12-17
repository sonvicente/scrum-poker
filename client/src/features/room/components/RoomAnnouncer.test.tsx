import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ParticipantView } from '@scrum-poker/shared';
import { RoomAnnouncer } from './RoomAnnouncer';

const p = (id: string, name: string, over: Partial<ParticipantView> = {}): ParticipantView => ({
  id,
  isMe: false,
  name,
  connected: true,
  hasVoted: false,
  vote: null,
  ...over,
});

const live = (container: HTMLElement) => container.querySelector('[aria-live="polite"]')!;

describe('RoomAnnouncer', () => {
  it('stays quiet on the first render', () => {
    const { container } = render(
      <RoomAnnouncer participants={[p('a', 'Ana', { hasVoted: true })]} revealed={false} />,
    );
    expect(live(container)).toHaveTextContent('');
  });

  it('announces who voted and how many have voted', () => {
    const { container, rerender } = render(
      <RoomAnnouncer participants={[p('a', 'Ana'), p('b', 'Bruno')]} revealed={false} />,
    );
    rerender(
      <RoomAnnouncer participants={[p('a', 'Ana'), p('b', 'Bruno', { hasVoted: true })]} revealed={false} />,
    );
    expect(live(container)).toHaveTextContent('Bruno votou. 1 de 2 votaram.');
  });

  it('does not announce your own vote', () => {
    const { container, rerender } = render(<RoomAnnouncer participants={[p('a', 'Ana', { isMe: true })]} revealed={false} />);
    rerender(<RoomAnnouncer participants={[p('a', 'Ana', { isMe: true, hasVoted: true })]} revealed={false} />);
    expect(live(container)).toHaveTextContent('');
  });

  it('announces the reveal and the new round', () => {
    const people = [p('a', 'Ana', { hasVoted: true })];
    const { container, rerender } = render(<RoomAnnouncer participants={people} revealed={false} />);
    rerender(<RoomAnnouncer participants={people} revealed />);
    expect(live(container)).toHaveTextContent('Votos revelados.');
    rerender(<RoomAnnouncer participants={[p('a', 'Ana')]} revealed={false} />);
    expect(live(container)).toHaveTextContent('Nova votação iniciada.');
  });
});
