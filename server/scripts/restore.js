import fs from 'node:fs';
import path from 'node:path';
import { databasePath } from '../src/paths.js';

// Restaura um backup manualmente:
// 1) pare o servidor
// 2) node scripts/restore.js <caminho-do-backup.db>
// 3) inicie o servidor

const arg = process.argv[2];
if (!arg) {
  console.error('Uso: node scripts/restore.js <caminho-do-backup.db>');
  process.exit(1);
}
const backupPath = path.resolve(process.cwd(), arg);
if (!fs.existsSync(backupPath)) { console.error('Backup não encontrado:', backupPath); process.exit(1); }
if (!fs.existsSync(path.dirname(databasePath))) fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const safety = `${databasePath}.before-restore-${Date.now()}`;
if (fs.existsSync(databasePath)) fs.copyFileSync(databasePath, safety);
fs.copyFileSync(backupPath, databasePath);
console.log('Banco restaurado de:', backupPath);
console.log('Cópia de segurança do banco anterior:', safety);
