import {
  Column,
  Entity,
  ForeignKey,
  Index,
  PrimaryColumn,
  Unique,
} from 'typeorm';

@Entity({ name: 'sessions' })
@Unique('uq_sessions_token_hash', ['tokenHash'])
export class SessionOrmEntity {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'pk_sessions' })
  id: string;

  // The target is named as a string so that this module does not import the
  // internals of the users module. Deleting a user deletes their sessions.
  @ForeignKey('UserOrmEntity', {
    onDelete: 'CASCADE',
    name: 'fk_sessions_user',
  })
  @Index('idx_sessions_user_id')
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'token_hash', type: 'varchar', length: 64 })
  tokenHash: string;

  @Column({ name: 'token_version', type: 'integer' })
  tokenVersion: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'rotated_at', type: 'timestamptz', nullable: true })
  rotatedAt: Date | null;
}
