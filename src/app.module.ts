import { DynamicModule, Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { createConfigModule } from './config/app-config.module';
import type { Env } from './config/env';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [createConfigModule(env)],
      controllers: [AppController],
      providers: [AppService],
    };
  }
}
