// Checks for the two dashboard pages: wording that must not come back, the rules
// that keep the figures honest, and the page scripts run against a stand in page.
// Run: node tests/dashboard-pages.check.js   (optional argument: another dashboard folder)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = process.argv[2] || path.join(__dirname, '..', 'BioViL - India', 'dashboard');
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
const pages = { 'index.html': read('index.html'), 'project1.html': read('project1.html') };
const all = { ...pages, 'script.js': read('script.js'), 'project1.js': read('project1.js'), 'data.js': read('data.js') };
const css = read('style.css');

// Claims of liveness or measurement, figures of the old model, inflated wording, and dashes used as punctuation
const banned = [/\blive\b/i, /real.?time/i, /pioneer/i, /10 m³/, /\bpvt\b/i, /private equity/i, /exceeded/i, /27°/, /—/, /–/,
    /active & reporting/i, /awaiting iot/i, /438\.1/, /220\.1/, /1\.02 tons/, /smoke/i, /funds raised/i, /\bexperts?\b/i, /\blocals\b/i,
    /community/i, /system health/i, /rampur/i];
for (const [name, text] of Object.entries(all))
    for (const re of banned) assert.ok(!re.test(text), `${name} contains ${re}`);
for (const [name, text] of Object.entries(pages)) assert.ok(!/\b98\b/.test(text), `${name} contains 98 as a number`);

// The same disclosure on both pages, word for word
const disclosure = '<p class="disclosure">Estimates, not measurements. No meters are installed yet, so these figures are calculated from the planned feed of 600 kg of dung a month and published emission factors. <a href="project1.html#environmental-tab">How we calculate them</a></p>';
for (const [name, text] of Object.entries(pages)) assert.ok(text.includes(disclosure), `${name} lacks the disclosure`);

// Every figure of the model sits under a label that says "(estimate)"
const modelFigures = { 'index.html': ['kpi-net', 'kpi-dung', 'kpi-gas', 'kpi-wood'], 'project1.html': ['kpi-net', 'env-net', 'env-wood', 'env-methane'] };
for (const [name, ids] of Object.entries(modelFigures))
    for (const id of ids) {
        const before = pages[name].slice(0, pages[name].indexOf(`id="${id}"`));
        const label = before.slice(before.lastIndexOf('class="kpi-label"'));
        assert.ok(label.includes('(estimate)'), `${name}: the label of #${id} does not say "(estimate)"`);
    }

// Every chart is an image with a text alternative, which the scripts fill in (checked below)
for (const [name, text] of Object.entries(pages)) {
    const canvases = text.match(/<canvas[^>]*>/g) || [];
    assert.equal(canvases.length, 2, `${name}: expected 2 charts`);
    for (const tag of canvases) assert.ok(tag.includes('role="img"'), `${name}: ${tag} lacks role="img"`);
}

// Every element a script writes to exists in its page, so no script stops on a missing id
const idsIn = js => [...js.matchAll(/(?:setText|getElementById)\('([\w-]+)'/g)].map(m => m[1]);
for (const [page, script] of [['index.html', 'script.js'], ['project1.html', 'project1.js']]) {
    const ids = idsIn(all[script]);
    assert.ok(ids.length > 5, `${script}: found only ${ids.length} ids, the pattern no longer fits`);
    for (const id of ids) assert.ok(pages[page].includes(`id="${id}"`), `${page} lacks #${id}, which ${script} uses`);
}
for (const id of ['method', 'tracker-tab', 'environmental-tab', 'social-tab', 'health-tab'])
    assert.ok(pages['project1.html'].includes(`id="${id}"`), `project1.html lacks #${id}`);

// The place name of the main site, and the pinned outside scripts untouched
for (const [name, text] of Object.entries(pages)) {
    assert.ok(text.includes('Jagun, Assam'), `${name} lacks the place name`);
    assert.ok(text.includes('lucide@0.344.0/dist/umd/lucide.min.js" integrity="sha384-tTkFttkBclaU1cloKwOi9xk3pbao3VZxTjLNBt8iFABWDBQibbAbWpVmO28zMuxq" crossorigin="anonymous"'), `${name}: the Lucide tag changed`);
    assert.ok(text.includes('chart.js@4.4.3/dist/chart.umd.min.js" integrity="sha384-JUh163oCRItcbPme8pYnROHQMC6fNKTBWtRG3I3I0erJkzNgL7uxKlNwcrcFKeqF" crossorigin="anonymous"'), `${name}: the Chart.js tag changed`);
}

// No label may be cut off: a cut label can hide the word "estimate"
assert.ok(!/text-overflow:\s*ellipsis/.test(css), 'style.css cuts text with an ellipsis');
// The script writes the tab into the address. Without this rule the browser then scrolls the page past its title and the disclosure
assert.ok(/\.tab-content\s*\{[^}]*scroll-margin-top/.test(css), 'style.css: .tab-content has no scroll-margin-top');

// The bold Outfit file for Latin text (outfit-700-latin.woff2) is missing from the site, so the label rules use weight 600
for (const sel of ['.specs-list li strong', '.method li strong']) {
    const rule = css.slice(css.indexOf(sel + ' {'), css.indexOf('}', css.indexOf(sel + ' {')));
    assert.ok(rule && /font-weight:\s*600/.test(rule), `style.css: ${sel} must use font-weight 600`);
}

// The breakdown chart must stay readable on a phone: Chart.js cuts a label that is too long for the canvas
const { generateProjectData, breakdownChartConfig } = require(path.join(path.resolve(dir), 'data.js'));
const chart = breakdownChartConfig(generateProjectData(new Date(2026, 10, 13)).totals);
for (const label of chart.data.labels)
    for (const line of [].concat(label)) assert.ok(line.length <= 15, `breakdown label too long for a phone: "${line}"`);
assert.equal(chart.options.scales.y.ticks.autoSkip, false, 'Chart.js may skip one of the three bar labels on a small screen');
for (const line of [].concat(chart.options.scales.x.title.text)) assert.ok(line.length <= 26, `axis title too long for a phone: "${line}"`);
assert.equal(chart.options.plugins.tooltip.callbacks.title([{ chart: { data: chart.data }, dataIndex: 1 }]),
    'Methane a heap would have released', 'the tooltip title must join the lines of a label with spaces');

// The method text names the same factors the model uses
const { MODEL } = require(path.join(path.resolve(dir), 'data.js'));
const method = pages['project1.html'].slice(pages['project1.html'].indexOf('id="method"'));
const pct = x => Math.round(x * 100) + '%';
for (const text of [`${MODEL.DUNG_KG_MONTH} kg a month, the planned rate`, `up to the ${MODEL.WOOD_KG_MONTH} kg a month`,
    `${MODEL.YIELD[0]} m³ per kg of dung in January`, `${Math.max(...MODEL.YIELD)} m³ in June and July`,
    `Only ${pct(MODEL.FNRB)} of the wood`, `releases ${pct(MODEL.HEAP_MCF)} of the dung`, `${pct(MODEL.LEAK_FRACTION)} of the dung's methane potential (Gold Standard`])
    assert.ok(method.includes(text), `the method text and the model disagree: the page lacks "${text}"`);

// The page scripts, run against a stand in for the page: no layout, only the elements the scripts touch
function runPage(page, script, { hash = '', narrow = false, withChart = false } = {}) {
    const html = pages[page], charts = [];
    const make = (props = {}) => {
        const on = new Set(props.classes || []);
        return { textContent: '', attrs: {}, dataset: {}, ...props,
            classList: { toggle: (c, v) => (v ? on.add(c) : on.delete(c)), contains: c => on.has(c) },
            setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {}, scrollTo() {} };
    };
    const byId = {};
    for (const m of html.matchAll(/<\w+[^>]*\bid="([\w-]+)"[^>]*>/g))
        byId[m[1]] = make({ id: m[1], classes: (/class="([^"]*)"/.exec(m[0]) || [0, ''])[1].split(' ') });
    const tabs = Object.values(byId).filter(e => e.classList.contains('tab-content'));
    const navs = [...html.matchAll(/<a [^>]*class="nav-item[^"]*"[^>]*>/g)].map(m => make({ dataset: { tab: (/data-tab="([\w-]+)"/.exec(m[0]) || [])[1] } }));
    const ctx = { console, location: { hash }, addEventListener() {}, matchMedia: () => ({ matches: narrow }),
        history: { replaceState: (state, title, url) => { ctx.location.hash = url; } },
        document: { getElementById: id => byId[id] || null, querySelector: () => make(),
            querySelectorAll: sel => (sel === '.tab-content' ? tabs : sel === '.nav-item' ? navs : navs.filter(n => n.dataset.tab)) } };
    if (withChart) {
        ctx.Chart = function (canvas, config) { charts.push(config); };
        ctx.Chart.defaults = { font: {}, scale: { grid: {} } };
    }
    ctx.window = ctx;
    vm.runInNewContext(all['data.js'] + '\n' + all[script], ctx);
    return { charts, hash: ctx.location.hash, text: id => byId[id].textContent, aria: id => byId[id].attrs['aria-label'],
        active: tabs.filter(t => t.classList.contains('active')).map(t => t.id) };
}

// Without Chart.js and without Lucide every text figure is written, and the net figure is the same in all five places
const overview = runPage('index.html', 'script.js'), project = runPage('project1.html', 'project1.js', { hash: '#foo' });
const net = overview.text('kpi-net');
assert.match(net, /^\d[\d,]*$/, 'index.html: no net figure without Chart.js');
for (const got of [project.text('kpi-net'), project.text('env-net')]) assert.equal(got, net, 'the net figure differs between two places');
for (const note of [overview.text('climate-net-impact'), project.text('breakdown-net')])
    assert.ok(note.includes(` ${net} kg CO₂e (estimate)`), `the net note must repeat ${net} and say estimate: "${note}"`);
for (const id of ['kpi-dung', 'kpi-gas', 'kpi-wood', 'last-updated']) assert.ok(overview.text(id), `index.html: #${id} stays empty without Chart.js`);
for (const id of ['env-wood', 'env-wood-co2', 'env-methane', 'env-methane-note', 'sens-net']) assert.ok(project.text(id), `project1.html: #${id} stays empty without Chart.js`);
for (const [run, id] of [[overview, 'trendChart'], [overview, 'climateImpactChart'], [project, 'breakdownChart'], [project, 'budgetChart']])
    assert.ok(run.aria(id), `#${id} gets no aria-label`);

// Tabs: an unknown hash shows the first tab, a tab hash opens its tab
assert.deepEqual(project.active, ['tracker-tab'], 'an unknown hash must show the tracker tab');
assert.deepEqual(runPage('project1.html', 'project1.js', { hash: '#social-tab' }).active, ['social-tab'], 'a tab hash must open its tab');

// On a narrow screen the legend of the budget chart goes below the ring: at the side Chart.js cuts its labels
const legendAt = narrow => runPage('project1.html', 'project1.js', { hash: '#social-tab', narrow, withChart: true }).charts.at(-1).options.plugins.legend.position;
assert.equal(legendAt(true), 'bottom', 'narrow screen: the budget legend must sit below the ring');
assert.equal(legendAt(false), 'right', 'wide screen: the budget legend stays at the side');

console.log('page checks passed');
