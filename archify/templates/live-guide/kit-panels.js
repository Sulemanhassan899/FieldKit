const KIT_TABS = ['overview','system','qa','review','security','skills','github','release'];

const state = {
  overview: null,
  modalAction: null,
  busy: false,
  skills: null,
  library: null,
  skillQuery: '',
  openCategory: '',
};

function el(id) {
  return document.getElementById(id);
}

function setText(id, text) {
  const node = el(id);
  if (node) node.textContent = text || '';
}

function setHtml(id, html) {
  const node = el(id);
  if (node) node.innerHTML = html;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function findingLines(findings) {
  if (!findings || !findings.length) return '<p>No findings.</p>';
  return '<ul class="kit-list">' + findings.map((f) => {
    const sev = f.severity ? escapeHtml(f.severity) + ' · ' : '';
    const loc = escapeHtml(f.location || f.file || '');
    const text = escapeHtml(f.finding || f.message || '');
    return `<li>${sev}${loc}${loc && text ? ' · ' : ''}${text}</li>`;
  }).join('') + '</ul>';
}

function renderLastPush(push) {
  if (!push) return 'No GitHub push data yet.';
  if (push.error && !push.sha) return escapeHtml(push.error);
  const lines = [
    `<p><strong>${escapeHtml(push.repo || 'GitHub')}</strong></p>`,
    `<p>Branch: ${escapeHtml(push.branch || push.default_branch || 'unknown')}</p>`,
    `<p>Commit: ${escapeHtml(push.sha || 'unknown')} · ${escapeHtml(push.date || push.pushed_at || '')}</p>`,
    `<p>${escapeHtml(push.message || 'No commit message.')}</p>`,
  ];
  if (push.author) lines.push(`<p class="kit-meta">Author: ${escapeHtml(push.author)}</p>`);
  if (push.pushed_at) lines.push(`<p class="kit-meta">Repo last push: ${escapeHtml(push.pushed_at)}</p>`);
  if (push.url) lines.push(`<p class="kit-meta">${escapeHtml(push.url)}</p>`);
  if (push.error) lines.push(`<p>${escapeHtml(push.error)}</p>`);
  return lines.join('');
}

function renderSecurity(sec) {
  if (!sec) return 'No scan yet.';
  const lines = [`<p>${escapeHtml(sec.summary || '')}</p>`];
  if (sec.updated) lines.push(`<p class="kit-meta">Scan: ${escapeHtml(sec.updated)}</p>`);
  if (sec.findings && sec.findings.length) lines.push(findingLines(sec.findings));
  return lines.join('');
}

function renderWork(work, extra) {
  if (!work && !extra) return 'No work summary yet.';
  const lines = [];
  if (extra) lines.push(`<p>${escapeHtml(extra)}</p>`);
  if (work && work.text) lines.push(`<p>${escapeHtml(work.text)}</p>`);
  if (work && work.next_step) lines.push(`<p><strong>Next:</strong> ${escapeHtml(work.next_step)}</p>`);
  return lines.join('') || 'No work summary yet.';
}

function actionButtons(targetId) {
  const box = el(targetId);
  if (!box) return;
  const actions = (state.overview && state.overview.github_actions) || [];
  const key = actions.map((a) => a.id + ':' + a.label).join('|');
  if (box.dataset.actionsKey === key && box.childElementCount) return;
  box.dataset.actionsKey = key;
  box.innerHTML = actions.map((a) =>
    `<button type="button" class="gh-btn" data-gh-action="${escapeHtml(a.id)}">${escapeHtml(a.label)}</button>`
  ).join('');
}

function renderOverview(data) {
  state.overview = data || {};
  const tabs = data.tab_summaries || {};
  setHtml('kit-overview', `<p>${escapeHtml(data.full_summary || data.text || 'No summary yet. Say wake up.')}</p>`);
  setHtml('kit-last-push', renderLastPush(data.last_push));
  setHtml('kit-overview-security', renderSecurity(data.security));
  setHtml('kit-work-summary', renderWork(data.work_summary));
  setHtml('kit-work-system', `<p>${escapeHtml(tabs.system || 'This tab shows the current system architecture.')}</p>`);
  const frame = el('system-frame');
  if (frame) frame.hidden = data.attached === false;
  setHtml('kit-work-qa', `<p>${escapeHtml(tabs.qa || 'No QA run yet.')}</p>`);
  setHtml('kit-work-review', renderWork(data.work_summary, tabs.review));
  setHtml('kit-work-security', renderWork(data.work_summary, tabs.security));
  setHtml('kit-work-skills', `<p>${escapeHtml(tabs.skills || 'No skill set yet.')}</p>`);
  setHtml('kit-work-github', `<p>${escapeHtml(tabs.github || '')}</p>`);
  setHtml('kit-work-release', `<p>${escapeHtml(tabs.release || '')}</p>`);
  actionButtons('kit-github-actions');
  actionButtons('kit-github-actions-tab');
}

function renderReview(data) {
  const findings = (data && data.findings) || [];
  const reviewer = data && data.reviewer ? `<p class="kit-meta">Reviewer: ${escapeHtml(data.reviewer)}</p>` : '';
  setHtml('kit-review', reviewer + findingLines(findings));
}

function renderSecurityTab(data) {
  const findings = (data && data.findings) || [];
  setHtml('kit-security', findingLines(findings));
}

function commandTable(title, rows) {
  if (!rows || !rows.length) return '';
  const body = rows.map((row) => (
    '<tr>' +
      `<td>${escapeHtml(row.name || '')}</td>` +
      `<td>${escapeHtml(row.does || '')}</td>` +
      `<td><code>${escapeHtml(row.run || '')}</code></td>` +
    '</tr>'
  )).join('');
  return (
    `<h3 class="kit-table-title">${escapeHtml(title)}</h3>` +
    '<div class="kit-table-wrap"><table class="kit-table">' +
      '<thead><tr><th>Name</th><th>What it does</th><th>How to run</th></tr></thead>' +
      `<tbody>${body}</tbody>` +
    '</table></div>'
  );
}

function matchesQuery(row, query) {
  if (!query) return true;
  const hay = [row.name, row.does, row.run, row.category].join(' ').toLowerCase();
  return hay.includes(query);
}

function librarySection(library, query) {
  if (!library || !library.categories) {
    return '<h3 class="kit-table-title">Awesome Skills library</h3><p>Library catalog is loading…</p>';
  }
  const cats = library.categories || [];
  const total = library.count || cats.reduce((n, c) => n + (c.count || 0), 0);
  let html = `<h3 class="kit-table-title">Awesome Skills library · ${escapeHtml(total)} skills · ${escapeHtml(cats.length)} categories</h3>`;
  if (query) {
    const hits = [];
    cats.forEach((cat) => {
      (cat.skills || []).forEach((skill) => {
        if (matchesQuery(skill, query)) hits.push(skill);
      });
    });
    html += `<p class="kit-meta">${hits.length} library skill(s) match “${escapeHtml(query)}”.</p>`;
    html += commandTable('Search results', hits.slice(0, 300));
    if (hits.length > 300) html += '<p class="kit-meta">Showing the first 300 matches. Narrow the search to see more.</p>';
    return html;
  }
  html += '<div class="kit-table-wrap"><table class="kit-table"><thead><tr><th>Category</th><th>Skills</th><th>How to run</th></tr></thead><tbody>';
  html += cats.map((cat) => (
    '<tr>' +
      `<td><button type="button" class="gh-btn" data-skill-category="${escapeHtml(cat.name)}">${escapeHtml(cat.name)}</button></td>` +
      `<td>${escapeHtml(cat.count)}</td>` +
      '<td><code>Say: use &lt;skill name&gt;</code></td>' +
    '</tr>'
  )).join('');
  html += '</tbody></table></div>';
  const open = cats.find((c) => c.name === state.openCategory) || cats[0];
  if (open) {
    html += commandTable(`${open.name} · ${open.count} skills`, open.skills || []);
  }
  return html;
}

function renderSkills(data) {
  if (data) state.skills = data;
  const tables = (state.skills && state.skills.tables) || {};
  const query = (state.skillQuery || '').trim().toLowerCase();
  const core = (tables.core_skills || []).filter((row) => matchesQuery(row, query));
  const active = (tables.agent_skills || []).filter((row) => matchesQuery(row, query));
  const commands = (tables.agent_commands || []).filter((row) => matchesQuery(row, query));
  const github = (tables.github_commands || []).filter((row) => matchesQuery(row, query));
  const html = [
    commandTable('Core kit skills', core),
    commandTable('Active project skills', active),
    commandTable('Agent commands', commands),
    commandTable('GitHub command groups', github),
    librarySection(state.library, query),
  ].join('');
  if (html) {
    setHtml('kit-skills', html);
    return;
  }
  setText('kit-skills', 'No skill set yet.');
}

async function loadLibrary() {
  if (state.library) return;
  try {
    const res = await fetch('/api/kit/skills/library?t=' + Date.now(), { cache: 'no-store' });
    state.library = await res.json();
  } catch (err) {
    state.library = { count: 0, categories: [] };
  }
}

function renderGithub(data) {
  const push = (data && data.last_push) || (state.overview && state.overview.last_push) || {};
  const lines = [
    `<p>Branch: ${escapeHtml((data && data.branch) || 'unknown')}</p>`,
    `<p>Uncommitted files: ${escapeHtml((data && data.dirty_count) ?? '')}</p>`,
    renderLastPush(push),
  ];
  setHtml('kit-github', lines.join(''));
}

function renderRelease(data) {
  const lines = [
    `<p>Project: ${escapeHtml(data.project_name || '')} (${escapeHtml(data.project_type || '')})</p>`,
    `<p>Run: ${escapeHtml(data.run || '')}</p>`,
    `<p>Test: ${escapeHtml(data.test || '')}</p>`,
    `<p>Build: ${escapeHtml(data.build || '')}</p>`,
    `<p>${escapeHtml((data.work_summary && data.work_summary.next_step) || data.next_step || '')}</p>`,
  ];
  setHtml('kit-release', lines.join(''));
}

async function loadKitPanels() {
  if (state.busy) return;
  if (state.modalAction) return;
  try {
    const overviewRes = await fetch('/api/kit/overview?t=' + Date.now(), { cache: 'no-store' });
    const overview = await overviewRes.json();
    renderOverview(overview);
  } catch (err) {
    setText('kit-overview', 'Could not load project summary.');
  }
  const jobs = [
    ['/api/kit/review', renderReview],
    ['/api/kit/security', renderSecurityTab],
    ['/api/kit/skills', async (data) => { await loadLibrary(); renderSkills(data); }],
    ['/api/kit/github', renderGithub],
    ['/api/kit/release', renderRelease],
  ];
  for (const [url, render] of jobs) {
    try {
      const res = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' });
      const payload = await res.json();
      await render(payload);
    } catch (err) {
      /* keep last good render */
    }
  }
}

function currentAction(id) {
  return ((state.overview && state.overview.github_actions) || []).find((a) => a.id === id);
}

function fieldValue(form, id) {
  const field = form.elements[id];
  if (!field) return '';
  if (field instanceof RadioNodeList) return field.value;
  if (field.type === 'checkbox') return field.checked ? 'yes' : '';
  return (field.value || '').trim();
}

function visiblePrompts(action, values) {
  return (action.prompts || []).filter((p) => {
    if (!p.when) return true;
    return Object.entries(p.when).every(([k, v]) => values[k] === v);
  });
}

function renderModalFields(action, values) {
  const box = el('gh-fields');
  const prompts = visiblePrompts(action, values);
  box.innerHTML = prompts.map((p) => {
    if (p.type === 'choice') {
      const opts = (p.options || []).map((o) => {
        const checked = values[p.id] === o.id ? ' checked' : '';
        return `<label><input type="radio" name="${escapeHtml(p.id)}" value="${escapeHtml(o.id)}"${checked}> ${escapeHtml(o.label)}</label>`;
      }).join('');
      return `<div class="gh-field"><label>${escapeHtml(p.label)}</label><div class="gh-choice">${opts}</div></div>`;
    }
    if (p.type === 'confirm') {
      const checked = values.confirm === 'yes' ? ' checked' : '';
      return `<div class="gh-field"><label><input type="checkbox" name="confirm" value="yes"${checked}> ${escapeHtml(p.label)}</label></div>`;
    }
    const val = escapeHtml(values[p.id] || '');
    return `<div class="gh-field"><label for="gh-${escapeHtml(p.id)}">${escapeHtml(p.label)}</label><input id="gh-${escapeHtml(p.id)}" name="${escapeHtml(p.id)}" type="text" value="${val}"></div>`;
  }).join('');
}

function collectValues(form) {
  const values = {};
  Array.from(form.elements).forEach((field) => {
    if (!field.name) return;
    if (field.type === 'radio' && !field.checked) return;
    if (field.type === 'checkbox') {
      values[field.name] = field.checked ? 'yes' : '';
      return;
    }
    values[field.name] = (field.value || '').trim();
  });
  return values;
}

function openModal(actionId) {
  const action = currentAction(actionId) || { id: actionId, label: actionId, prompts: [] };
  state.modalAction = action;
  el('gh-modal-title').textContent = action.label || actionId;
  el('gh-modal-help').textContent = action.mutates
    ? 'Fill the details this command needs. Nothing is changed until you confirm.'
    : 'This command only reads status. It does not change the repo.';
  el('gh-modal-error').hidden = true;
  const defaults = {};
  if (actionId === 'push') defaults.branch_mode = 'current';
  renderModalFields(action, defaults);
  el('gh-modal').hidden = false;
}

function closeModal() {
  el('gh-modal').hidden = true;
  state.modalAction = null;
}

async function postAction(payload) {
  const res = await fetch('/api/kit/github/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  return { res, data };
}

function showResult(data) {
  const box = el('kit-github-result');
  if (!box) return;
  box.hidden = false;
  const title = data.ok ? 'Done.' : 'Could not finish.';
  box.textContent = title + '\n' + (data.output || data.message || JSON.stringify(data, null, 2));
}

async function submitModal(event) {
  event.preventDefault();
  const action = state.modalAction;
  if (!action) return;
  const form = el('gh-form');
  const values = collectValues(form);
  const error = el('gh-modal-error');
  error.hidden = true;

  if (action.id === 'push' && !values.branch_mode) {
    error.textContent = 'Choose the current branch or a new branch.';
    error.hidden = false;
    return;
  }
  if (action.id === 'push' && values.branch_mode === 'new' && !values.branch_name) {
    error.textContent = 'Enter the new branch name.';
    error.hidden = false;
    renderModalFields(action, values);
    return;
  }

  const prompts = visiblePrompts(action, values);
  for (const p of prompts) {
    if (p.optional || p.type === 'confirm') continue;
    if (p.type === 'choice' && !values[p.id]) {
      error.textContent = p.label;
      error.hidden = false;
      return;
    }
    if (p.type === 'text' && !values[p.id]) {
      error.textContent = 'Please fill: ' + p.label;
      error.hidden = false;
      return;
    }
  }
  if (action.mutates && values.confirm !== 'yes') {
    error.textContent = 'Confirm this command before it runs.';
    error.hidden = false;
    return;
  }

  state.busy = true;
  el('gh-submit').disabled = true;
  try {
    const payload = { action: action.id, ...values };
    const { data } = await postAction(payload);
    if (!data.ok && data.need && data.need.length) {
      if (data.prompts) action.prompts = data.prompts;
      renderModalFields(action, values);
      error.textContent = data.message || 'Need more details.';
      error.hidden = false;
      return;
    }
    closeModal();
    showResult(data);
    await loadKitPanels();
  } catch (err) {
    error.textContent = 'The command could not be sent.';
    error.hidden = false;
  } finally {
    state.busy = false;
    el('gh-submit').disabled = false;
  }
}

document.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-gh-action]');
  if (btn) {
    const action = currentAction(btn.dataset.ghAction);
    if (action && !action.mutates && !(action.prompts || []).length) {
      state.busy = true;
      postAction({ action: action.id }).then(({ data }) => {
        showResult(data);
        return loadKitPanels();
      }).finally(() => { state.busy = false; });
      return;
    }
    openModal(btn.dataset.ghAction);
    return;
  }
  if (event.target.closest('[data-gh-close]')) closeModal();
});

document.addEventListener('change', (event) => {
  if (!state.modalAction) return;
  if (event.target.name === 'branch_mode') {
    renderModalFields(state.modalAction, collectValues(el('gh-form')));
  }
});

el('gh-form')?.addEventListener('submit', submitModal);

el('kit-skill-search')?.addEventListener('input', (event) => {
  state.skillQuery = event.target.value || '';
  renderSkills();
});

document.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-skill-category]');
  if (!btn) return;
  state.openCategory = btn.dataset.skillCategory || '';
  renderSkills();
});

document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.tab;
    if (!KIT_TABS.includes(id)) return;
    document.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.tab === id;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.panel').forEach((panel) => {
      const on = panel.id === 'panel-' + id;
      panel.classList.toggle('is-active', on);
      panel.hidden = !on;
    });
    const url = new URL(window.location.href);
    url.searchParams.set('tab', id);
    url.hash = id;
    history.replaceState(null, '', url);
    if (id !== 'system' && id !== 'qa') loadKitPanels();
  });
});

const startTab = new URLSearchParams(location.search).get('tab') || (location.hash || '').replace('#','') || 'overview';
const startBtn = document.querySelector('.tab[data-tab="' + startTab + '"]');
if (startBtn) startBtn.click();
loadKitPanels();
setInterval(loadKitPanels, 4000);
