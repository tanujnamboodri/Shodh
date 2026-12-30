// Browser tests for the 1.1.1 fixes. Needs Playwright + Chromium.
// Run: node tests/security.test.js [path/to/shodh.html]
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const file = path.resolve(process.argv[2] || path.join(__dirname, '..', 'shodh.html'));
const html = fs.readFileSync(file);
let pass = 0, fail = 0;
const ck = (n, c, extra) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c || extra === undefined ? '' : '  -> ' + JSON.stringify(extra))); };

// A tiny valid PDF with a text layer.
function pdf(text) {
  const st = 'BT /F1 18 Tf 40 700 Td (' + text + ') Tj ET';
  const o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    '<</Length ' + st.length + '>>\nstream\n' + st + '\nendstream', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let b = '%PDF-1.4\n'; const off = [];
  o.forEach((x, i) => { off.push(b.length); b += (i + 1) + ' 0 obj\n' + x + '\nendobj\n'; });
  const x = b.length;
  b += 'xref\n0 6\n0000000000 65535 f \n' + off.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer<</Size 6/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF';
  return Buffer.from(b, 'latin1');
}
const ref = (id, title, more) => Object.assign({ id, title, authors: ['Smith, J.'], year: '2020', journal: 'J', doi: '', abstract: 'Chatter vibration in turning.', keywords: [], source: 'RIS', addedAt: 1, status: 'active', dupOf: null, decisions: {}, verdict: null, final: null, ft: null, pdf: null }, more || {});
const backup = (refs, more) => Object.assign({ project: { name: 'R', question: 'q', type: 'Systematic Review', domain: 'Materials', createdAt: 1 }, refs, reviewers: [{ id: 'rev1', name: 'T' }], settings: { required: 1 } }, more || {});

(async () => {
  const srv = http.createServer((q, r) => { if (q.url.startsWith('/shodh.html')) { r.setHeader('content-type', 'text/html'); r.end(html); } else { r.statusCode = 404; r.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/shodh.html';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true });
  const page = await ctx.newPage();
  const csp = [], errs = [];
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(base); await page.waitForSelector('#tabs button, #tabs [role=tab]');
  const restore = async (d) => { await page.evaluate(t => restoreFromJSON(t), JSON.stringify(d)); await page.waitForTimeout(250); };

  // 1. PDFs
  await restore(backup([ref('r1', 'Chatter in turning', { verdict: 'include', decisions: { rev1: { vote: 'include', at: 1 } } })]));
  const p = path.join(os.tmpdir(), 'shodh-t.pdf'); fs.writeFileSync(p, pdf('Chatter vibration measured in turning experiments'));
  await page.evaluate(() => ensurePdfjs().then(() => { window.__opts = []; const o = pdfjsLib.getDocument; Object.defineProperty(window, 'pdfjsLib', { value: new Proxy(pdfjsLib, { get: (t, k) => k === 'getDocument' ? a => { __opts.push(a); return o(a); } : t[k] }) }); }));
  await page.evaluate(b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); attachPDF(S.refs[0], new File([u], 'a.pdf')); }, fs.readFileSync(p).toString('base64'));
  await page.waitForFunction(() => S.refs[0].pdf, null, { timeout: 8000 }).catch(() => {});
  ck('PDF attaches and its text is read', await page.evaluate(() => !!S.refs[0].pdf && S.refs[0].pdf.chars > 20));
  await page.evaluate(b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); importPDFs([new File([u], 'b.pdf')], null); }, fs.readFileSync(p).toString('base64'));
  await page.waitForFunction(() => __opts.length >= 2 && S.refs.length >= 2, null, { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => go('ask')); await page.waitForTimeout(150);
  await page.evaluate(() => runAsk('chatter vibration measured turning'));
  await page.waitForFunction(() => { const c = document.getElementById('srcCanvas'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] < 100) return true; return false; }, null, { timeout: 8000 }).catch(() => {});
  ck('PDF page is drawn in Ask', await page.evaluate(() => { const c = document.getElementById('srcCanvas'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] < 100) return true; return false; }));
  const opts = await page.evaluate(() => __opts.map(o => o.isEvalSupported));
  ck('all 3 PDF openings switch eval off', opts.length === 3 && opts.every(x => x === false), opts);

  // 2. Backups
  const evil = '<img src=x onerror="window.__pwned=1">';
  await page.evaluate(() => { window.__pwned = 0; });
  await restore(backup([ref('r1', evil, { abstract: evil, authors: [evil], journal: evil, decisions: { rev1: { vote: evil, at: evil }, __proto__x: { vote: 'include', at: 1 } }, ft: { vote: evil, reason: evil }, notes: [{ text: evil, at: 'x' }], pdf: { name: evil, pages: evil } }), null, 'x', ref('bad id"><b>', 'Second')],
    { settings: { required: evil, llm: { url: 'http://evil.example', model: 'm', enabled: true } }, reviewers: [{ id: 'rev1', name: evil }, { id: evil, name: 'x' }] }));
  for (const r of ['dashboard', 'import', 'dedupe', 'screen', 'conflicts', 'fulltext', 'ask', 'export']) { await page.evaluate(x => go(x), r); await page.waitForTimeout(80); }
  const st = await page.evaluate(() => ({ p: window.__pwned, req: S.settings.required, url: S.settings.llm.url, en: S.settings.llm.enabled, n: S.refs.length, ids: S.refs.map(r => r.id), votes: Object.values(S.refs[0].decisions || {}).map(d => d.vote), img: document.querySelectorAll('img').length }));
  ck('code in a backup does not run', st.p === 0, st);
  ck('no HTML from the backup reaches the page', st.img === 0, st);
  ck('bad "votes needed" becomes 1', st.req === 1, st.req);
  ck('backup cannot change the Ollama address', st.url === 'http://localhost:11434' && !st.en, st.url);
  ck('broken records are dropped, bad ids replaced', st.n === 2 && st.ids.every(i => /^[\w-]+$/.test(i)), st);
  ck('invalid votes are dropped', st.votes.every(v => ['include', 'exclude', 'maybe'].includes(v)), st.votes);
  await page.evaluate(() => { S.settings.required = '<img src=x onerror="window.__pwned=2">'; go('dashboard'); }); await page.waitForTimeout(150);
  ck('settings are shown as text even if already stored', await page.evaluate(() => window.__pwned !== 2 && !document.querySelector('img')));
  await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<img src=x onerror="window.__inl=1">'; document.body.appendChild(d); try { new Function('window.__ev=1')(); } catch (e) {} }); await page.waitForTimeout(150);
  const inl = await page.evaluate(() => [window.__inl, window.__ev]);
  ck('policy blocks injected handlers', !inl[0]);

  // A real backup must survive a round trip.
  const good = backup([
    ref('ra', 'Paper A', { doi: '10.1/a', verdict: 'include', decisions: { rev1: { vote: 'include', at: 1700000000000 }, rev2: { vote: 'include', at: 1700000000001 } }, ft: { vote: 'exclude', reason: 'Wrong outcome', by: 'rev1', at: 1700000000002, via: 'keyword-rule', rule: 'any: x' }, notes: [{ id: 'n1', seq: 3, text: 'note <b>', quote: 'q', source: 'Stage 2', by: 'rev1', at: 1700000000003 }] }),
    ref('rb', 'Paper B <i>x</i>', { doi: '10.1/b', verdict: 'exclude', decisions: { rev1: { vote: 'include', at: 1 }, rev2: { vote: 'exclude', at: 2 } }, final: { vote: 'exclude', by: 'rev1', at: 3 } }),
    ref('rc', 'Paper A', { doi: '10.1/a', status: 'duplicate', dupOf: 'ra', _why: 'same DOI' })
  ], { reviewers: [{ id: 'rev1', name: 'T' }, { id: 'rev2', name: 'Ü' }], settings: { required: 2 } });
  await restore(good);
  const back = await page.evaluate(() => JSON.parse(JSON.stringify({ refs: S.refs, reviewers: S.reviewers, project: S.project, required: S.settings.required })));
  const norm = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x);
  const same = good.refs.every((g, i) => Object.keys(g).every(k => norm(g[k]) === norm(back.refs[i][k])));
  ck('a normal backup restores with nothing lost', same && back.required === 2 && JSON.stringify(back.project) === JSON.stringify(good.project) && back.reviewers[1].name === 'Ü', back);

  // 3. Duplicates
  const dd = (a, b) => page.evaluate(([x, y]) => { const d = LR.findDuplicates([LR.makeRef(x), LR.makeRef(y)]); return [d.exact.length, d.fuzzy.length]; }, [a, b]).then(String);
  const T = 'Editorial';
  ck('same title, different DOI: asks', await dd({ title: T, doi: '10.1/a', authors: ['Lee, K.'], year: '2019' }, { title: T, doi: '10.1/b', authors: ['Roy, P.'], year: '2021' }) === '0,1');
  ck('same title, different DOI, same author and year: asks', await dd({ title: T, doi: '10.1/a', authors: ['Lee, K.'], year: '2019' }, { title: T, doi: '10.1/b', authors: ['Lee, K.'], year: '2019' }) === '0,1');
  ck('same title, no DOI, different authors: asks', await dd({ title: T, authors: ['Lee, K.'], year: '2019' }, { title: T, authors: ['Roy, P.'], year: '2019' }) === '0,1');
  ck('same title, no DOI, years far apart: asks', await dd({ title: T, authors: ['Lee, K.'], year: '2015' }, { title: T, authors: ['Lee, K.'], year: '2021' }) === '0,1');
  ck('same paper from two databases: still automatic', await dd({ title: 'Tool wear in turning', doi: '10.1/a', authors: ['Müller, Hans'], year: '2019' }, { title: 'Tool Wear in Turning.', authors: ['H. Muller'], year: '2020' }) === '1,0');
  ck('same DOI: still automatic', await dd({ title: 'A one', doi: '10.1/a' }, { title: 'B two', doi: 'https://doi.org/10.1/A' }) === '1,0');
  await restore(backup([ref('e1', T, { doi: '10.1/a' }), ref('e2', T, { doi: '10.1/b' }), ref('e3', T, { doi: '10.1/b' })]));
  await page.evaluate(() => go('dedupe')); await page.waitForTimeout(100);
  const n1 = await page.evaluate(() => [S.refs.filter(r => r.status === 'duplicate').map(r => r.id).join(), document.getElementById('view').innerText.includes('10.1/b')]);
  ck('Duplicates tab shows both DOIs to compare', n1[0] === 'e3' && n1[1], n1);
  await page.getByRole('button', { name: 'Not a duplicate' }).first().click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(200); await page.reload(); await page.waitForTimeout(500);
  ck('"Not a duplicate" is remembered after a restart', await page.evaluate(() => S.refs.length === 3 && (S._fuzzy || []).length === 0));
  await page.evaluate(() => go('dedupe')); await page.getByRole('button', { name: 'Restore', exact: true }).first().click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(200); await page.reload(); await page.waitForTimeout(500);
  ck('a restored paper stays restored after a restart', await page.evaluate(() => S.refs.length === 3 && S.refs.every(r => r.status === 'active')));

  // 4. CSV
  const cell = await page.evaluate(() => LR.toCSV([['=1+1', '+a', '-b', '@c', '-5', '=HYPERLINK("x")', 'plain', '\t=1']]));
  ck('formula cells are made harmless', cell === `'=1+1,'+a,'-b,'@c,-5,"'=HYPERLINK(""x"")",plain,'\t=1`, cell);
  ck('CSV survives export and import', await page.evaluate(() => LR.csvToRefs(LR.toCSV([['title', 'authors'], ['=Best paper', "'t Hooft, G."]])).refs.map(r => r.title + '|' + r.authors[0]).join()) === "=Best paper|'t Hooft, G.");

  // 5. Normal use under the policy
  ck('a policy is present', /http-equiv="Content-Security-Policy"/.test(html));
  const before = csp.length;
  for (const r of ['dashboard', 'import', 'dedupe', 'screen', 'conflicts', 'fulltext', 'ask', 'export']) { await page.evaluate(x => go(x), r); await page.waitForTimeout(80); }
  const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null); await page.evaluate(() => exportPNG(LR.prismaSVG(LR.prismaCounts(S.refs), '2026-01-01')));
  ck('PRISMA PNG export works', !!(await dl));
  await page.evaluate(() => { openGuide(); }); await page.waitForTimeout(200);
  ck('walkthrough opens and shows one step', await page.evaluate(() => document.querySelectorAll('.gw .chapter.on').length === 1));
  ck('no policy errors in normal use', csp.length === before, csp.slice(before));
  ck('no page errors', errs.length === 0, errs);
  // Ollama
  await page.route('http://localhost:11434/api/tags', r => r.fulfill({ json: { models: [{ name: 'm1' }] }, headers: { 'access-control-allow-origin': '*' } }));
  await page.evaluate(() => testOllama('http://localhost:11434', document.createElement('select'))); await page.waitForTimeout(200);
  ck('local Ollama still connects', await page.evaluate(() => S.settings.llm.enabled && S.settings.llm.model === 'm1'));
  // file://
  const p2 = await ctx.newPage(); const e2 = []; p2.on('pageerror', e => e2.push(e.message));
  await p2.goto('file://' + file); await p2.waitForTimeout(500);
  const f = await p2.evaluate(async b => { await ensurePdfjs(); const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); const d = await pdfjsLib.getDocument({ data: u, isEvalSupported: false }).promise; return d.numPages + '|' + document.getElementById('buildStamp').textContent; }, fs.readFileSync(p).toString('base64')).catch(e => String(e));
  ck('works when opened as a file', /^1\|v\d/.test(f) && !e2.length, [f, e2]);
  await browser.close(); srv.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
