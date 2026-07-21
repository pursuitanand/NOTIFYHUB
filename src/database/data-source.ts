import 'dotenv/config';
import { DataSource } from 'typeorm';

/**
 * Standalone TypeORM DataSource used only by the `typeorm` CLI for
 * generating/running migrations. The running application configures
 * TypeORM itself via DatabaseModule (see database.module.ts).
 */
export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'notifyhub',
  password: process.env.DB_PASSWORD || 'notifyhub',
  database: process.env.DB_NAME || 'notifyhub',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
});
