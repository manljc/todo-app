import { spawn } from 'node:child_process';
import path from 'node:path';

const nodeBin = process.execPath;
const tsxCli = path.resolve(process.cwd(), 'node_modules/tsx/dist/cli.mjs');
const viteCli = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js');

const server = spawn(nodeBin, [tsxCli, 'watch', 'server/index.ts'], {
  stdio: ['ignore', 'inherit', 'inherit'],
});
const client = spawn(nodeBin, [viteCli], {
  stdio: ['ignore', 'inherit', 'inherit'],
});

function shutdown(code = 0) {
  if (!server.killed) server.kill();
  if (!client.killed) client.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

server.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});
client.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});
