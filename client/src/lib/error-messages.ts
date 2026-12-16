import type { ErrorCode } from '@scrum-poker/shared';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  ROOM_NOT_FOUND: 'Sala não encontrada ou expirada',
  NAME_TAKEN: 'Já existe alguém com esse nome na sala. Escolha outro.',
  ROOM_FULL: 'A sala está cheia.',
  INVALID_NAME: 'Nome inválido.',
  INVALID_CARD: 'Carta inválida.',
  NOT_IN_ROOM: 'Você não está nesta sala.',
  VOTES_LOCKED: 'Os votos já foram revelados. Inicie uma nova votação.',
  INVALID_PAYLOAD: 'Algo deu errado. Tente de novo.',
  SERVER_BUSY: 'O servidor está cheio no momento. Tente de novo em alguns minutos.',
  RATE_LIMITED: 'Muitas tentativas seguidas. Aguarde um minuto.',
};
