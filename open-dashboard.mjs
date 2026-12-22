#!/usr/bin/env node
/**
 * Cross-platform Live Guide launcher for macOS and Windows.
 * Works with no project attached.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8765);
const unattached = process.env.KIT_UNATTACHED === '1' || process.argv.includes('--unattached');
const projectRoot = process.env.ARCHIFY_ROOT || '';
const base = `http://127.0.0.1:${port}/live-guide/?tab=skills#skills`;

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: 'inherit', ...opts });
    child.on('close', (code) => resolve(code ?? 1));
    child.on('error', () => resolve(1));
  });
}

function ping() {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/live-guide/`, (res) => {
      res.resume();
      resolve(res.statusCode && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function openBrowser(url) {
  const platform = process.platform;
  if (platform === 'darwin') spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
  else if (platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  else spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
}

async function main() {
  const pyCandidates = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
  let py = pyCandidates[0];
  for (const candidate of pyCandidates) {
    const code = await run(candidate, ['--version']);
    if (code === 0) {
      py = candidate;
      break;
    }
  }
  await run(py, [path.join(kit, 'core', 'build-skills-library.py')]);
  await run(py, [path.join(kit, 'core', 'build-unattached-dashboard.py')]);

  let root = path.join(kit, 'dashboard');
  let mode = 'unattached';
  if (!unattached && projectRoot && fs.existsSync(path.join(projectRoot, 'live-guide', 'server.mjs'))) {
    root = projectRoot;
    mode = 'attached';
  } else if (!unattached) {
    const projects = path.join(kit, 'projects');
    if (fs.existsSync(projects)) {
      const names = fs.readdirSync(projects).filter((n) => fs.existsSync(path.join(projects, n, 'live-guide', 'server.mjs')));
      if (names.length === 1) {
        root = path.join(projects, names[0]);
        mode = 'attached';
      }
    }
  }

  if (!(await ping())) {
    const server = mode === 'attached'
      ? path.join(root, 'live-guide', 'server.mjs')
      : path.join(kit, 'dashboard', 'server.mjs');
    const child = spawn(process.execPath, [server], {
      cwd: root,
      detached: true,
      stdio: 'ignore',
      env: {
        ...process.env,
        PORT: String(port),
        ARCHIFY_ROOT: root,
        FIELDKIT_HOME: kit,
        KIT_UNATTACHED: mode === 'unattached' ? '1' : '0',
      },
    });
    child.unref();
    for (let i = 0; i < 40; i++) {
      if (await ping()) break;
      await new Promise((r) => setTimeout(r, 150));
    }
  }

  if (!(await ping())) {
    console.error('Dashboard failed to start on', base);
    process.exit(1);
  }
  console.log(`Dashboard ready (${mode}): ${base}`);
  if (!process.argv.includes('--no-open')) openBrowser(base);
}

main();
