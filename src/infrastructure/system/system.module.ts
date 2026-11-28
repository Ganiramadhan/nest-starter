import { randomUUID } from 'node:crypto';
import { Global, Module } from '@nestjs/common';
import { Clock, CLOCK } from '../../shared/kernel/clock';
import { ID_GENERATOR, IdGenerator } from '../../shared/kernel/id-generator';

const systemClock: Clock = { now: () => new Date() };
const uuidGenerator: IdGenerator = { generate: () => randomUUID() };

/** Real implementations of ports that tests may want to replace. */
@Global()
@Module({
  providers: [
    { provide: CLOCK, useValue: systemClock },
    { provide: ID_GENERATOR, useValue: uuidGenerator },
  ],
  exports: [CLOCK, ID_GENERATOR],
})
export class SystemModule {}
