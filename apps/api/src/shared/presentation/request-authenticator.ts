import type { IncomingMessage } from 'node:http';
import type { UserDto } from '@nova/shared';

export type SignedInRequest = {
  user: UserDto;
  sessionId: string;
  /** Sessiya hali ham amaldami; uzoq turadigan ulanishlar uchun */
  isActive: () => Promise<boolean>;
};

/** So'rovdagi cookie'lar bo'yicha kim kirganini aniqlaydi. `userId` berilsa aynan o'sha hisob kerak. */
export abstract class RequestAuthenticator {
  abstract authenticate(req: IncomingMessage, userId?: string): Promise<SignedInRequest | null>;
}
