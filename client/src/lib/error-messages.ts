import { MAX_NAME_LENGTH, MAX_PARTICIPANTS, type ErrorCode } from '@scrum-poker/shared';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  ROOM_NOT_FOUND: 'Sala não encontrada ou expirada',
  NAME_TAKEN: 'Já existe alguém com esse nome na sala. Escolha outro.',
  ROOM_FULL: `A sala já tem ${MAX_PARTICIPANTS} pessoas, que é o limite.`,
  INVALID_NAME: `Use de 1 a ${MAX_NAME_LENGTH} caracteres.`,
  INVALID_CARD: 'Carta inválida.',
  NOT_IN_ROOM: 'Você saiu desta sala em outra aba. Recarregue a página para entrar de novo.',
  VOTES_LOCKED: 'Os votos já foram revelados. Clique em Nova votação para votar de novo.',
  INVALID_PAYLOAD: 'Não foi possível concluir. Tente de novo.',
  SERVER_BUSY: 'O servidor está cheio no momento. Tente de novo em alguns minutos.',
  RATE_LIMITED: 'Muitas tentativas seguidas. Aguarde um minuto.',
};
