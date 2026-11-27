import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { loadEnv } from '../../config/load-env';
import { createTypeOrmOptions } from './typeorm.options';

// Entry point for the TypeORM CLI. It runs against the compiled output.
export default new DataSource({
  ...createTypeOrmOptions(loadEnv()),
  entities: ['dist/modules/**/*.orm-entity.js'],
});
