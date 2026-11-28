export interface Session {
  id: string;
  userId: string;
  /** Shared by a login and every token it is later exchanged for. */
  familyId: string;
  tokenHash: string;
  tokenVersion: number;
  createdAt: Date;
  expiresAt: Date;
  /** Set once exchanged; using it again is suspicious. */
  rotatedAt: Date | null;
}

export function isExpired(session: Session, now: Date): boolean {
  return session.expiresAt.getTime() <= now.getTime();
}
