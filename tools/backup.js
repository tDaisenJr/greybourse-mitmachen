// Sichert Datenbank und Bilder: npm run backup  (Zielordner: data/backups, die letzten 14 bleiben)
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, cpSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.env.DATA_DIR || 'data', out = join(dir, 'backups'), name = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
mkdirSync(join(out, name), { recursive: true });
const db = new DatabaseSync(join(dir, 'unruh.db'));
db.exec(`VACUUM INTO '${join(out, name, 'unruh.db').replace(/'/g, "''")}'`); db.close();
if (existsSync(join(dir, 'uploads'))) cpSync(join(dir, 'uploads'), join(out, name, 'uploads'), { recursive: true });
for (const f of ['geheimnis.txt', 'push-schluessel.json']) if (existsSync(join(dir, f))) cpSync(join(dir, f), join(out, name, f));
for (const old of readdirSync(out).sort().slice(0, -14)) rmSync(join(out, old), { recursive: true });
console.log('Gesichert:', join(out, name));
