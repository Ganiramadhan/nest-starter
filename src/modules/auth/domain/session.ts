/** A refresh token that was issued to a user. Only its hash is kept. */
export interface Session {
  id: string;
  userId: string;
  tokenHash: string;
  /** The user's token version when the token was issued. */
  tokenVersion: number;
  createdAt: Date;
  expiresAt: Date;
  /** Set once the token has been exchanged. Using it again is suspicious. */
  rotatedAt: Date | null;
}

export function isExpired(session: Session, now: Date): boolean {
  return session.expiresAt.getTime() <= now.getTime();
}
