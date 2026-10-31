import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const development = process.argv.includes('dev');
const env = { ...process.env };
if (development && !env.AUTH_SECRET) {
  env.AUTH_SECRET = randomBytes(32).toString('hex');
  console.log('Yerel oturum anahtarı üretildi; kalıcı oturumlar için .env.rust içinde AUTH_SECRET ayarlayın.');
}
const executable = development ? 'cargo' : path.join(root, 'server', 'target', 'release', process.platform === 'win32' ? 'avlu-server.exe' : 'avlu-server');
const child = spawn(executable, development ? ['run', '--manifest-path', 'server/Cargo.toml'] : [], { cwd: root, env, stdio: 'inherit', windowsHide: true });
child.once('error', error => { console.error(error.code === 'ENOENT' ? 'Rust sunucusu bulunamadı. Önce npm run build çalıştırın; geliştirme için Rust/Cargo kurulu olmalı.' : error.message); process.exitCode = 1; });
child.once('exit', code => { process.exitCode = code ?? 1; });
process.on('SIGTERM', () => child.kill('SIGTERM'));
process.on('SIGINT', () => child.kill('SIGINT'));
