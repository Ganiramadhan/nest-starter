import { Global, Module } from '@nestjs/common';
import { UNIT_OF_WORK } from '../../shared/kernel/unit-of-work';
import { TransactionManager } from './transaction-manager';

@Global()
@Module({
  providers: [
    TransactionManager,
    { provide: UNIT_OF_WORK, useExisting: TransactionManager },
  ],
  exports: [TransactionManager, UNIT_OF_WORK],
})
export class TransactionModule {}
