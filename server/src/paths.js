import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const isProduction = process.env.NODE_ENV === 'production';

export const databasePath = path.resolve(
  process.cwd(),
  process.env.DATABASE_PATH || path.join('data', 'futburger.db')
);

export const webDistPath = process.env.WEB_DIST_PATH
  ? path.resolve(process.cwd(), process.env.WEB_DIST_PATH)
  : fileURLToPath(new URL('../../web/dist', import.meta.url));
