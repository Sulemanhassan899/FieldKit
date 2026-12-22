#!/usr/bin/env node
/**
 * Tiny static + watch server for FieldKit Live Guide.
 *
 * Serves /Users/hassan/Documents/obecno-archify/ as document root so relative
 * paths to architecture-* folders and qa/ resolve.
 *
 * Run:  node live-guide/server.mjs
 * Open: http://127.0.0.1:8765/live-guide/
 */

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { watch } from 'node:fs';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.ARCHIFY_ROOT
  ? path.resolve(process.env.ARCHIFY_ROOT)
  : path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 8765);
const DEFAULT_PATH = '/live-guide/';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.csv': 'text/csv; charset=utf-8',
};

const sseClients = new Set();

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function json(res, status, obj) {
  send(res, status, JSON.stringify(obj, null, 2), {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
}

function kitHome() {
  if (process.env.FIELDKIT_HOME) return path.resolve(process.env.FIELDKIT_HOME);
  const candidates = [
    ROOT,
    path.resolve(ROOT, '..'),
    path.resolve(ROOT, '..', '..'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'github', 'run-action.py'))) return candidate;
  }
  return path.resolve(ROOT, '..');
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

function runPython(script, args) {
  return new Promise((resolve) => {
    const child = spawn('python3', [script, ...args], { cwd: ROOT });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => resolve({ code, out, err }));
    child.on('error', (e) => resolve({ code: 1, out, err: e.message }));
  });
}

async function workspaceFromOverview() {
  const overviewPath = path.join(ROOT, 'overview.json');
  if (await fileExists(overviewPath)) {
    try {
      const data = JSON.parse(await fsp.readFile(overviewPath, 'utf8'));
      if (data.workspace) return data.workspace;
    } catch { /* ignore */ }
  }
  return '';
}

function safeResolve(urlPath) {
  const decoded = decodeURIComponent((urlPath || '/').split('?')[0]);
  const cleaned = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  const abs = path.resolve(ROOT, '.' + (cleaned.startsWith('/') ? cleaned : `/${cleaned}`));
  if (!abs.startsWith(ROOT)) return null;
  return abs;
}

async function fileExists(p) {
  try {
    await fsp.access(p);
    return true;
  } catch {
    return false;
  }
}

async function serveStatic(req, res, urlPath) {
  let abs = safeResolve(urlPath);
  if (!abs) return send(res, 403, 'Forbidden');

  let stat;
  try {
    stat = await fsp.stat(abs);
  } catch {
    if (String(urlPath || '').startsWith('/live-guide')) {
      const stripped = String(urlPath).replace(/^\/live-guide/, '') || '/index.html';
      abs = safeResolve(stripped === '/' ? '/index.html' : stripped);
      if (!abs) return send(res, 403, 'Forbidden');
      try {
        stat = await fsp.stat(abs);
      } catch {
        return send(res, 404, 'Not found');
      }
    } else {
      return send(res, 404, 'Not found');
    }
  }

  if (stat.isDirectory()) {
    const index = path.join(abs, 'index.html');
    if (await fileExists(index)) {
      abs = index;
    } else {
      return send(res, 404, 'Not found');
    }
  }

  const ext = path.extname(abs).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const data = await fsp.readFile(abs);
  const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  const forceDownload = url.searchParams.get('download') === '1' || url.searchParams.get('dl') === '1';
  const headers = {
    'Content-Type': type,
    'Cache-Control': 'no-store',
  };
  if (forceDownload || ext === '.xlsx' || ext === '.csv') {
    const name = path.basename(abs);
    headers['Content-Disposition'] = `attachment; filename="${name.replace(/"/g, '')}"`;
  }
  send(res, 200, data, headers);
}

async function loadExcelPreview(runId) {
  const reportsDir = path.join(ROOT, 'qa', 'reports', runId);
  if (!(await fileExists(reportsDir))) return null;

  const entries = await fsp.readdir(reportsDir);
  const xlsxName =
    entries.find((n) => n.toLowerCase().endsWith('.xlsx') && !n.startsWith('~$')) ||
    null;
  if (!xlsxName) return null;

  const abs = path.join(reportsDir, xlsxName);
  let ExcelJS;
  const exceljsCandidates = [
    path.join(ROOT, 'qa', 'tools', 'node_modules', 'exceljs', 'excel.js'),
    // QA_ROOT may live outside ARCHIFY_ROOT (symlink/copy layouts)
    path.join(ROOT, '..', '..', '..', 'obecno-archify', 'qa', 'tools', 'node_modules', 'exceljs', 'excel.js'),
    path.resolve(process.env.HOME || '', 'Documents/obecno-archify/qa/tools/node_modules/exceljs/excel.js'),
  ];
  try {
    let loaded = false;
    let lastErr;
    for (const exceljsEntry of exceljsCandidates) {
      try {
        if (!(await fileExists(exceljsEntry))) continue;
        ExcelJS = (await import(pathToFileURL(exceljsEntry).href)).default;
        loaded = true;
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!loaded) {
      console.warn('[excel] exceljs unavailable', lastErr?.message || 'no candidate path');
      return null;
    }
  } catch (err) {
    console.warn('[excel] exceljs unavailable', err.message);
    return null;
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(abs);
  const st = await fsp.stat(abs);
  const sheets = wb.worksheets.map((ws) => {
    const rows = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const cells = [];
      const max = Math.max(ws.columnCount || 0, row.cellCount || 0);
      for (let i = 1; i <= max; i++) {
        const cell = row.getCell(i);
        let value = cell.value;
        if (value && typeof value === 'object') {
          if (value.text != null) value = value.text;
          else if (value.result != null) value = value.result;
          else if (value.richText) value = value.richText.map((t) => t.text).join('');
          else value = String(value);
        }
        if (value == null) value = '';
        const fill = cell.fill?.fgColor?.argb || '';
        cells.push({ v: String(value), fill });
      }
      // trim trailing empties
      while (cells.length && cells[cells.length - 1].v === '' && !cells[cells.length - 1].fill) {
        cells.pop();
      }
      if (cells.length) rows.push(cells);
    });
    return { name: ws.name, rows };
  });

  let title = titleFromRunId(runId);
  let excelTitle = excelTitleFromRunTitle(title, runId);
  const summaryPath = path.join(ROOT, 'qa', 'results', runId, 'summary.json');
  if (await fileExists(summaryPath)) {
    try {
      const summary = JSON.parse(await fsp.readFile(summaryPath, 'utf8'));
      if (summary.title) title = String(summary.title);
      if (summary.excel_title) excelTitle = String(summary.excel_title);
      else excelTitle = excelTitleFromRunTitle(title, runId);
    } catch { /* ignore */ }
  }

  const downloadName = `${excelTitle.replace(/[^\w\s-]+/g, '').replace(/\s+/g, '_')}.xlsx`;

  return {
    runId,
    title,
    excelTitle,
    name: excelTitle,
    fileName: xlsxName,
    downloadName,
    rel: `${runId}/${xlsxName}`,
    href: `/qa/reports/${encodeURIComponent(runId)}/${encodeURIComponent(xlsxName)}`,
    downloadHref: `/qa/reports/${encodeURIComponent(runId)}/${encodeURIComponent(xlsxName)}?download=1`,
    mtime: st.mtimeMs,
    size: st.size,
    sheets,
  };
}

function titleFromRunId(runId) {
  const raw = String(runId || '').trim();
  if (!raw || raw === 'sample_run') return raw;
  const stripped = raw.replace(/^\d{8}-\d{4}-/, '');
  const parts = stripped.split(/[-_]+/).filter(Boolean);
  if (!parts.length) return raw.toUpperCase();
  // e.g. debug-clock_screen → DEBUG-CLOCK SCREEN
  const head = parts[0].toUpperCase();
  const rest = parts.slice(1).map((p) => p.toUpperCase()).join(' ');
  return rest ? `${head}-${rest}` : head;
}

function excelTitleFromRunTitle(title, runId) {
  const base = String(title || titleFromRunId(runId) || runId)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  if (!base) return 'EXCEL REPORT';
  if (/EXCEL REPORT$/i.test(base)) return base;
  return `${base} EXCEL REPORT`;
}

async function isDirEntry(parentDir, ent) {
  if (ent.isDirectory()) return true;
  // readdir Dirent.isDirectory() is false for symlinks — follow them
  if (ent.isSymbolicLink()) {
    try {
      const st = await fsp.stat(path.join(parentDir, ent.name));
      return st.isDirectory();
    } catch {
      return false;
    }
  }
  return false;
}

async function listRuns() {
  const resultsDir = path.join(ROOT, 'qa', 'results');
  const runs = [];
  if (!(await fileExists(resultsDir))) return runs;

  const entries = await fsp.readdir(resultsDir, { withFileTypes: true });
  for (const ent of entries) {
    if (!(await isDirEntry(resultsDir, ent))) continue;
    if (ent.name.startsWith('.')) continue;
    // Hide demo/sample scaffolding runs from the UI
    if (ent.name === 'sample_run' || ent.name.startsWith('sample_')) continue;
    const dir = path.join(resultsDir, ent.name);
    const summaryPath = path.join(dir, 'summary.json');
    let mtime = 0;
    let hasSummary = false;
    let title = titleFromRunId(ent.name);
    let excelTitle = excelTitleFromRunTitle(title, ent.name);
    try {
      const st = await fsp.stat(dir);
      mtime = st.mtimeMs;
    } catch { /* ignore */ }
    if (await fileExists(summaryPath)) {
      hasSummary = true;
      try {
        const st = await fsp.stat(summaryPath);
        mtime = Math.max(mtime, st.mtimeMs);
      } catch { /* ignore */ }
      try {
        const summary = JSON.parse(await fsp.readFile(summaryPath, 'utf8'));
        if (summary.title) title = String(summary.title);
        if (summary.excel_title) excelTitle = String(summary.excel_title);
        else excelTitle = excelTitleFromRunTitle(title, ent.name);
      } catch { /* ignore */ }
    }
    runs.push({ id: ent.name, title, excelTitle, hasSummary, mtime });
  }
  runs.sort((a, b) => b.mtime - a.mtime);
  return runs;
}

async function walkFiles(dir, base = dir, acc = []) {
  if (!(await fileExists(dir))) return acc;
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (ent.name.startsWith('.')) continue;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      await walkFiles(abs, base, acc);
    } else {
      const st = await fsp.stat(abs);
      acc.push({
        rel: path.relative(base, abs).split(path.sep).join('/'),
        mtime: st.mtimeMs,
        size: st.size,
      });
    }
  }
  return acc;
}

async function listReports() {
  const reportsDir = path.join(ROOT, 'qa', 'reports');
  const files = await walkFiles(reportsDir);
  files.sort((a, b) => b.mtime - a.mtime);
  return files;
}

function broadcastChange(payload) {
  const data = `event: change\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

function watchDir(label, dir) {
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {
      console.warn(`[watch] cannot create ${dir}`);
      return;
    }
  }
  try {
    const w = watch(dir, { recursive: true }, (eventType, filename) => {
      broadcastChange({
        at: new Date().toISOString(),
        scope: label,
        eventType,
        filename: filename || null,
      });
    });
    w.on('error', (err) => console.warn(`[watch] ${label}`, err.message));
    console.log(`[watch] ${label} → ${dir}`);
  } catch (err) {
    console.warn(`[watch] failed ${label}:`, err.message);
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    let pathname = url.pathname;

    if (pathname === '/') {
      res.writeHead(302, { Location: DEFAULT_PATH });
      return res.end();
    }

    if (pathname === '/api/watch') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(`event: hello\ndata: ${JSON.stringify({ ok: true, root: ROOT })}\n\n`);
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      const ping = setInterval(() => {
        try {
          res.write(`: ping ${Date.now()}\n\n`);
        } catch {
          clearInterval(ping);
        }
      }, 15000);
      req.on('close', () => clearInterval(ping));
      return;
    }

    if (pathname === '/api/qa/runs') {
      const runs = await listRuns();
      return json(res, 200, { runs, root: 'qa/results' });
    }

    if (pathname === '/api/qa/reports') {
      const reports = await listReports();
      return json(res, 200, { reports, root: 'qa/reports' });
    }

    if (pathname === '/api/qa/excel') {
      const runId = String(url.searchParams.get('run') || '').trim();
      if (!runId || runId.includes('..') || runId.includes('/') || runId.includes('\\')) {
        return json(res, 400, { error: 'Invalid run id' });
      }
      const payload = await loadExcelPreview(runId);
      if (!payload) {
        return json(res, 404, { error: 'No Excel workbook for this run' });
      }
      return json(res, 200, payload);
    }


    if (pathname === '/api/kit/overview') {
      const summary = path.join(ROOT, 'summary.md');
      const overview = path.join(ROOT, 'overview.json');
      if (await fileExists(overview)) {
        const data = JSON.parse(await fsp.readFile(overview, 'utf8'));
        if (!data.full_summary && (await fileExists(summary))) {
          data.text = await fsp.readFile(summary, 'utf8');
        }
        return json(res, 200, data);
      }
      let text = '';
      if (await fileExists(summary)) text = await fsp.readFile(summary, 'utf8');
      return json(res, 200, { text: text || 'No summary yet. Say wake up.' });
    }
    if (pathname === '/api/kit/github/action' && req.method === 'POST') {
      let payload = {};
      try {
        payload = JSON.parse((await readBody(req)) || '{}');
      } catch {
        return json(res, 400, { ok: false, message: 'Invalid JSON' });
      }
      const action = String(payload.action || '').trim();
      const allowed = new Set(['status', 'fetch', 'pull', 'commit', 'push', 'branch', 'checkout', 'pr_create', 'pr_merge']);
      if (!allowed.has(action)) return json(res, 400, { ok: false, message: 'Unknown action' });
      const workspace = await workspaceFromOverview();
      if (!workspace) return json(res, 400, { ok: false, message: 'No workspace yet. Say wake up.' });
      const script = path.join(kitHome(), 'github', 'run-action.py');
      const args = ['--workspace', workspace, '--action', action, '--json'];
      const map = {
        branch_mode: '--branch-mode',
        branch_name: '--branch-name',
        commit_message: '--commit-message',
        title: '--title',
        body: '--body',
        base: '--base',
        pr_number: '--pr-number',
        confirm: '--confirm',
      };
      for (const [key, flag] of Object.entries(map)) {
        if (payload[key]) args.push(flag, String(payload[key]));
      }
      const result = await runPython(script, args);
      let data;
      try {
        data = JSON.parse(result.out || '{}');
      } catch {
        data = { ok: false, message: result.err || result.out || 'Command failed' };
      }
      if (result.code === 0 && ['pull', 'commit', 'push', 'branch', 'checkout', 'pr_create', 'pr_merge', 'fetch'].includes(action)) {
        const builder = path.join(kitHome(), 'core', 'build-overview.py');
        await runPython(builder, [workspace, ROOT]);
      }
      return json(res, result.code === 0 ? 200 : 409, data);
    }
    if (pathname === '/api/kit/review') {
      const p = path.join(ROOT, 'review', 'findings.json');
      if (!(await fileExists(p))) return json(res, 200, { findings: [] });
      return json(res, 200, JSON.parse(await fsp.readFile(p, 'utf8')));
    }
    if (pathname === '/api/kit/security') {
      const p = path.join(ROOT, 'security', 'scan.json');
      if (!(await fileExists(p))) return json(res, 200, { findings: [] });
      return json(res, 200, JSON.parse(await fsp.readFile(p, 'utf8')));
    }
    if (pathname === '/api/kit/skills') {
      const p = path.join(ROOT, 'skills.json');
      if (!(await fileExists(p))) return json(res, 200, { active: [], tables: {} });
      return json(res, 200, JSON.parse(await fsp.readFile(p, 'utf8')));
    }
    if (pathname === '/api/kit/skills/library') {
      const p = path.join(kitHome(), 'library', 'skills-by-category.json');
      if (!(await fileExists(p))) return json(res, 200, { count: 0, categories: [] });
      return json(res, 200, JSON.parse(await fsp.readFile(p, 'utf8')));
    }
    if (pathname === '/api/kit/github') {
      const p = path.join(ROOT, 'github', 'status.json');
      if (!(await fileExists(p))) return json(res, 200, { branch: '', ci: 'unknown' });
      return json(res, 200, JSON.parse(await fsp.readFile(p, 'utf8')));
    }
    if (pathname === '/api/kit/release') {
      const overview = path.join(ROOT, 'overview.json');
      if (!(await fileExists(overview))) return json(res, 200, { doctor: 'Run wake up first' });
      return json(res, 200, JSON.parse(await fsp.readFile(overview, 'utf8')));
    }

    return await serveStatic(req, res, pathname);
  } catch (err) {
    console.error(err);
    send(res, 500, 'Internal Server Error');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('FieldKit Live Guide');
  console.log(`  root   ${ROOT}`);
  console.log(`  open   http://127.0.0.1:${PORT}${DEFAULT_PATH}`);
  console.log(`  watch  /api/watch (SSE)`);
  console.log(`  run    node live-guide/server.mjs`);
  console.log('');

  watchDir('qa/catalog', path.join(ROOT, 'qa', 'catalog'));
  watchDir('qa/results', path.join(ROOT, 'qa', 'results'));
  watchDir('qa/reports', path.join(ROOT, 'qa', 'reports'));
  watchDir(
    'architecture/enhanced',
    path.join(ROOT, 'architecture-obecno-api-guide-20261006-222000', 'enhanced')
  );
});
