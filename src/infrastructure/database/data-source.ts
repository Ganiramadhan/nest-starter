import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { loadEnv } from '../../config/load-env';
import { createTypeOrmOptions } from './typeorm.options';

// For the TypeORM CLI, which runs on the compiled output.
export default new DataSource({
  ...createTypeOrmOptions(loadEnv()),
  entities: ['dist/modules/**/*.orm-entity.js'],
});
