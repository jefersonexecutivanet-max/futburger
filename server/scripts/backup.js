import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';
import { databasePath } from '../src/paths.js';

const backupDir = path.resolve(
  process.cwd(),
  process.env.BACKUP_DIR || path.join(path.dirname(databasePath), 'backups')
);
fs.mkdirSync(backupDir, { recursive: true });

if (!fs.existsSync(databasePath)) {
  console.error('Banco não encontrado:', databasePath);
  process.exit(1);
}

const d = new Date();
const stamp = [
  d.getFullYear(),
  String(d.getMonth() + 1).padStart(2, '0'),
  String(d.getDate()).padStart(2, '0'),
  '-',
  String(d.getHours()).padStart(2, '0'),
  String(d.getMinutes()).padStart(2, '0'),
  String(d.getSeconds()).padStart(2, '0'),
].join('');
const out = path.join(backupDir, `futburger-${stamp}.db`);

const source = new DatabaseSync(databasePath, { readOnly: true });
backup(source, out);
source.close();

const files = fs.readdirSync(backupDir)
  .filter(f => /^futburger-.*\.db$/.test(f))
  .sort()
  .reverse();
for (const f of files.slice(14)) fs.unlinkSync(path.join(backupDir, f));

console.log('Backup criado:', out);
