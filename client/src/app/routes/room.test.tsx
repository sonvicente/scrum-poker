import { act, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { socket as realSocket } from '@/lib/socket';
import type { FakeSocket } from '@/testing/fake-socket';
import { RoomRoute } from './room';

vi.mock('@/lib/socket', async () => {
  const { createFakeSocket } = await import('@/testing/fake-socket');
  return { socket: createFakeSocket() };
});
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const socket = realSocket as unknown as FakeSocket;

function renderRoom(code: string) {
  return render(
    <MemoryRouter initialEntries={[`/sala/${code}`]}>
      <Routes>
        <Route path="/sala/:code" element={<RoomRoute />} />
        <Route path="/" element={<p>landing</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const joinAck = () => {
  const calls = socket.emit.mock.calls.filter((c) => c[0] === 'room:join');
  return calls[calls.length - 1]![2] as (r: unknown) => void;
};

beforeEach(() => {
  vi.clearAllMocks();
  socket.connected = false;
  localStorage.setItem('scrum-poker:clientId', 'client-1');
  localStorage.setItem('scrum-poker:name', 'Ana');
});

describe('room route', () => {
  it('asks for a name when there is none', () => {
    localStorage.removeItem('scrum-poker:name');
    renderRoom('ABC234');
    expect(screen.getByLabelText('Seu nome')).toBeInTheDocument();
  });

  it('shows "Sala não encontrada ou expirada" with a Criar nova sala button', () => {
    renderRoom('ZZZZZZ');
    act(() => socket.trigger('connect'));
    act(() => joinAck()({ ok: false, error: 'ROOM_NOT_FOUND' }));
    expect(screen.getByText('Sala não encontrada ou expirada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar nova sala' })).toBeInTheDocument();
  });

  it('explains a missing room with its code and the empty-room lifetime', () => {
    renderRoom('zzzzzz');
    act(() => socket.trigger('connect'));
    act(() => joinAck()({ ok: false, error: 'ROOM_NOT_FOUND' }));
    expect(screen.getByText(/O código ZZZZZZ não existe ou a sala ficou 2 horas vazia/)).toBeInTheDocument();
    expect(screen.getByText(/Confira o código com quem te convidou/)).toBeInTheDocument();
  });

  it('asks for another name when the name is taken', () => {
    renderRoom('ABC234');
    act(() => socket.trigger('connect'));
    act(() => joinAck()({ ok: false, error: 'NAME_TAKEN' }));
    expect(
      screen.getByText('Já existe alguém chamado Ana nesta sala. Escolha outro nome.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Entrar na sala ABC234/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Seu nome')).toBeInTheDocument();
  });

  it('names the room on the name form when someone arrives through a link', () => {
    localStorage.removeItem('scrum-poker:name');
    renderRoom('abc234');
    expect(screen.getByRole('heading', { name: 'Entrar na sala ABC234' })).toBeInTheDocument();
    expect(screen.getByText('Como você se chama?')).toBeInTheDocument();
  });

  it('shows the room code and the participants once joined', () => {
    renderRoom('ABC234');
    act(() => socket.trigger('connect'));
    act(() => joinAck()({ ok: true, data: null }));
    act(() =>
      socket.trigger('room:state', {
        code: 'ABC234',
        revealed: false,
        myVote: null,
        participants: [{ id: 'p1', isMe: true, name: 'Ana', connected: true, hasVoted: false, vote: null }],
      }),
    );
    expect(screen.getByText('ABC234')).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });

  const joinedView = (over: Record<string, unknown> = {}) => ({
    code: 'ABC234',
    revealed: false,
    myVote: null,
    participants: [
      { id: 'p1', isMe: true, name: 'Ana', connected: true, hasVoted: false, vote: null },
      { id: 'p2', isMe: false, name: 'Bruno', connected: true, hasVoted: false, vote: null },
    ],
    ...over,
  });

  function joinRoom(view: Record<string, unknown>) {
    renderRoom('ABC234');
    act(() => socket.trigger('connect'));
    act(() => joinAck()({ ok: true, data: null }));
    act(() => socket.trigger('room:state', view));
  }

  it('shows the deck and emits vote:cast when a card is clicked', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    joinRoom(joinedView());
    await userEvent.click(screen.getByRole('button', { name: '13' }));
    expect(socket.emit).toHaveBeenCalledWith('vote:cast', { card: '13' });
  });

  it('does not show the result before reveal', () => {
    joinRoom(joinedView({ myVote: '5' }));
    expect(screen.queryByTestId('average')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '5' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('after reveal shows the result and locks the deck', () => {
    joinRoom(
      joinedView({
        revealed: true,
        myVote: '3',
        participants: [
          { id: 'p1', isMe: true, name: 'Ana', connected: true, hasVoted: true, vote: '3' },
          { id: 'p2', isMe: false, name: 'Bruno', connected: true, hasVoted: true, vote: '8' },
        ],
      }),
    );
    expect(screen.getByTestId('average')).toHaveTextContent('5,5');
    expect(screen.getByText(/Votos divergentes/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '13' })).toBeDisabled();
  });

  it('Revelar and Nova votação emit their events', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    joinRoom(joinedView());
    await userEvent.click(screen.getByRole('button', { name: 'Revelar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nova votação' }));
    expect(socket.emit).toHaveBeenCalledWith('vote:reveal');
    expect(socket.emit).toHaveBeenCalledWith('vote:reset');
  });
  describe('connection notice', () => {
    const status = () => screen.getByRole('status');

    it('warns when the connection drops and confirms when it is back', () => {
      vi.useFakeTimers();
      try {
        joinRoom(joinedView());
        expect(status()).toBeEmptyDOMElement();

        act(() => socket.trigger('disconnect'));
        expect(status()).toHaveTextContent(/Sem conexão\. Tentando reconectar/);
        expect(status()).toHaveTextContent(/guardados por 2 minutos/);

        act(() => socket.trigger('connect'));
        act(() => joinAck()({ ok: true, data: null }));
        expect(status()).toHaveTextContent('Reconectado.');

        act(() => {
          vi.advanceTimersByTime(3000);
        });
        expect(status()).toBeEmptyDOMElement();
      } finally {
        vi.useRealTimers();
      }
    });

    it('stays quiet on the first connection', () => {
      joinRoom(joinedView());
      expect(status()).toBeEmptyDOMElement();
    });
  });

  describe('Copiar link', () => {
    const clipboard = (writeText: () => Promise<void>) =>
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    it('confirms only after the link was actually copied', async () => {
      const { default: userEvent } = await import('@testing-library/user-event');
      clipboard(() => Promise.resolve());
      joinRoom(joinedView());
      await userEvent.click(screen.getByRole('button', { name: 'Copiar link' }));
      expect(toast.success).toHaveBeenCalledWith('Link copiado');
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('says so when copying fails', async () => {
      const { default: userEvent } = await import('@testing-library/user-event');
      clipboard(() => Promise.reject(new Error('denied')));
      joinRoom(joinedView());
      await userEvent.click(screen.getByRole('button', { name: 'Copiar link' }));
      expect(toast.error).toHaveBeenCalledWith(
        'Não foi possível copiar. Copie o endereço na barra do navegador.',
      );
      expect(toast.success).not.toHaveBeenCalled();
    });
  });

  describe('pages outside the voting room', () => {
    const TAGLINE = /Cada um escolhe sua carta em segredo\. Quando todos votaram, o time revela junto/;

    it('the name form reached through a link says what the app is', () => {
      localStorage.removeItem('scrum-poker:name');
      renderRoom('ABC234');
      expect(screen.getByText(TAGLINE)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: 'Scrum Poker' })).toBeInTheDocument();
    });

    it('the room-not-found page says what the app is', () => {
      renderRoom('ZZZZZZ');
      act(() => socket.trigger('connect'));
      act(() => joinAck()({ ok: false, error: 'ROOM_NOT_FOUND' }));
      expect(screen.getByText(TAGLINE)).toBeInTheDocument();
    });

    it('the name-taken page says what the app is', () => {
      renderRoom('ABC234');
      act(() => socket.trigger('connect'));
      act(() => joinAck()({ ok: false, error: 'NAME_TAKEN' }));
      expect(screen.getByText(TAGLINE)).toBeInTheDocument();
    });

    it('offers to try again when the room is full', () => {
      renderRoom('ABC234');
      act(() => socket.trigger('connect'));
      act(() => joinAck()({ ok: false, error: 'ROOM_FULL' }));
      expect(screen.getByText('A sala já tem 20 pessoas, que é o limite.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
    });

    it('does not offer to try again when the room does not exist', () => {
      renderRoom('ZZZZZZ');
      act(() => socket.trigger('connect'));
      act(() => joinAck()({ ok: false, error: 'ROOM_NOT_FOUND' }));
      expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    });

    it('the voting room does not repeat the landing text', () => {
      joinRoom(joinedView());
      expect(screen.queryByText(TAGLINE)).not.toBeInTheDocument();
    });
  });

  describe('voting room structure', () => {
    it('has one h1 and counts how many people voted', () => {
      joinRoom(
        joinedView({
          participants: [
            { id: 'p1', isMe: true, name: 'Ana', connected: true, hasVoted: true, vote: null },
            { id: 'p2', isMe: false, name: 'Bruno', connected: true, hasVoted: false, vote: null },
          ],
        }),
      );
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(screen.getByText('1 de 2 votaram')).toBeInTheDocument();
    });

    it('puts the result before the controls once revealed', () => {
      joinRoom(
        joinedView({
          revealed: true,
          participants: [
            { id: 'p1', isMe: true, name: 'Ana', connected: true, hasVoted: true, vote: '3' },
            { id: 'p2', isMe: false, name: 'Bruno', connected: true, hasVoted: true, vote: '13' },
          ],
        }),
      );
      const result = screen.getByRole('heading', { name: 'Votos revelados' });
      const nova = screen.getByRole('button', { name: 'Nova votação' });
      expect(result.compareDocumentPosition(nova) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getByText('menor')).toBeInTheDocument();
      expect(screen.getByText('maior')).toBeInTheDocument();
    });

    it('announces another person voting to screen readers', () => {
      joinRoom(joinedView());
      act(() =>
        socket.trigger(
          'room:state',
          joinedView({
            participants: [
              { id: 'p1', isMe: true, name: 'Ana', connected: true, hasVoted: false, vote: null },
              { id: 'p2', isMe: false, name: 'Bruno', connected: true, hasVoted: true, vote: null },
            ],
          }),
        ),
      );
      expect(screen.getByText('Bruno votou. 1 de 2 votaram.')).toBeInTheDocument();
    });
  });

  it('lets the person leave while the room is still connecting', () => {
    renderRoom('ABC234');
    expect(screen.getByText('Conectando…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });
});
