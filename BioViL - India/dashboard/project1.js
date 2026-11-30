// Every figure comes from data.js, loaded before this file.

// Sidebar toggle, wired first so a later error cannot leave it dead
const sidebar = document.getElementById('sidebar');
const toggleBtn = document.getElementById('sidebar-toggle');
if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('expanded');
        window.lucide && lucide.createIcons();
    });
}

window.lucide && lucide.createIcons();

// Text first, so every figure shows even if Chart.js fails to load
const now = new Date();
const d = generateProjectData(now);
const s = generateProjectData(now, 0.07); // fNRB sensitivity named in the method
const setText = (id, text) => { document.getElementById(id).textContent = text; };

setText('kpi-net', fmt(d.totals.net));
setText('env-net', fmt(d.totals.net));
setText('env-wood', fmt(d.totals.wood));
setText('env-wood-co2', fmt(d.totals.woodCO2));
setText('env-methane', fmt(d.totals.heap - d.totals.leak));
setText('sens-net', fmt(s.totals.net));
setText('env-methane-note', `${fmt(d.totals.leak)} kg CO₂e leaked, against ${fmt(d.totals.heap)} kg CO₂e the heap would have released`);
setText('breakdown-net', `Net GHGe avoided: ${fmt(d.totals.net)} kg CO₂e (estimate)`);

// Charts, each made the first time its tab is shown
// Category totals only. Line items stay in the internal budget workbook.
const budget = [['Construction materials', 1559], ['Laptop, website and logo', 952], ['Construction labour', 303.35], ['Transport', 115], ['Domain', 70.65]];
const euro = n => '€' + n.toLocaleString('en-US');
const breakdownCanvas = document.getElementById('breakdownChart');
const budgetCanvas = document.getElementById('budgetChart');
breakdownCanvas.setAttribute('aria-label', breakdownSummary(d.totals));
budgetCanvas.setAttribute('aria-label', 'How the €3,000 grant was spent: ' + budget.map(([label, n]) => `${label} ${euro(n)}`).join('; ') + '.');

const chartMakers = {
    'tracker-tab': () => new Chart(breakdownCanvas, breakdownChartConfig(d.totals)),
    'social-tab': () => new Chart(budgetCanvas, {
        type: 'doughnut',
        data: {
            labels: budget.map(b => b[0]),
            datasets: [{
                data: budget.map(b => b[1]),
                backgroundColor: ['#10b981', '#3b82f6', '#fbbf24', '#f87171', '#a78bfa'],
                borderWidth: 0, hoverOffset: 4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '70%',
            plugins: {
                // at the side Chart.js cuts the labels on a phone. Decided when the chart is made, a later resize keeps it
                legend: { position: matchMedia('(max-width: 900px)').matches ? 'bottom' : 'right', labels: { usePointStyle: true, boxWidth: 8, color: '#94a3b8', font: { size: 11 } } },
                tooltip: {
                    backgroundColor: 'rgba(18, 25, 33, 0.9)', padding: 12, cornerRadius: 8,
                    callbacks: { label: ctx => ` ${ctx.label}: ${euro(ctx.raw)}` }
                }
            }
        }
    }),
};

if (window.Chart) {
    Chart.defaults.locale = 'en-US';
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.scale.grid.color = 'rgba(255, 255, 255, 0.05)';
}

// Tabs: the sidebar and the hash stay in sync
function showTab(id) {
    const tab = document.getElementById(id);
    if (!tab || !tab.classList.contains('tab-content')) id = 'tracker-tab';

    document.querySelectorAll('.tab-content').forEach(t => t.classList.toggle('active', t.id === id));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.tab === id));
    history.replaceState(null, '', '#' + id);
    document.querySelector('.main-content').scrollTo(0, 0);

    if (window.Chart && chartMakers[id]) {
        chartMakers[id]();
        delete chartMakers[id];
    }
}

document.querySelectorAll('.nav-item[data-tab]').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        showTab(link.dataset.tab);
    });
});
window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
showTab(location.hash.slice(1));
