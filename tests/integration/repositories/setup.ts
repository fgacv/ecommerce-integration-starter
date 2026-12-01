import {PrismaClient} from '@prisma/client';
import {execSync} from 'child_process';

export function getTestPrisma(): PrismaClient | null {
  const url = process.env['DATABASE_URL_TEST'];
  if (!url) return null;
  return new PrismaClient({datasourceUrl: url});
}

export async function runMigrations(url: string): Promise<void> {
  execSync('npx prisma migrate deploy', {
    env: {...process.env, DATABASE_URL: url},
    stdio: 'pipe',
  });
}
