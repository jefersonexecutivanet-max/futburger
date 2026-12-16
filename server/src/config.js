import { isProduction } from './paths.js';

const DEV_SECRET = 'futburger-dev-secret-change-me';
const secret = process.env.JWT_SECRET || DEV_SECRET;

if (isProduction && (secret === DEV_SECRET || secret.length < 32)) {
  throw new Error(
    'JWT_SECRET obrigatório em produção. Defina uma chave aleatória com pelo menos 32 caracteres.'
  );
}

export const JWT_SECRET = secret;
