import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): TypeOrmModuleOptions => {
        const autoLoadEntities = true;
        const synchronize = config.get<boolean>('database.synchronize');
        const logging: ('error' | 'warn')[] =
          config.get<string>('env') === 'development'
            ? ['error', 'warn']
            : ['error'];

        if (config.get<string>('database.driver') === 'sqlite') {
          const sqlitePath = config.get<string>('database.sqlitePath')!;
          fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
          return {
            type: 'better-sqlite3',
            database: sqlitePath,
            autoLoadEntities,
            synchronize,
            logging,
          };
        }

        return {
          type: 'postgres',
          host: config.get<string>('database.host'),
          port: config.get<number>('database.port'),
          username: config.get<string>('database.username'),
          password: config.get<string>('database.password'),
          database: config.get<string>('database.name'),
          autoLoadEntities,
          synchronize,
          logging,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
