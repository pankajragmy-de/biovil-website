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
const d = generateProjectData();
const setText = (id, text) => { document.getElementById(id).textContent = text; };

setText('kpi-net', fmt(d.totals.net));
setText('kpi-dung', fmt(d.totals.dung));
setText('kpi-gas', fmt(d.totals.gas));
setText('kpi-wood', fmt(d.totals.wood));
setText('last-updated', 'Estimate as of ' + new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));
setText('climate-net-impact', `Net GHGe avoided: ${fmt(d.totals.net)} kg CO₂e (estimate)`);

// Charts
const trendCanvas = document.getElementById('trendChart');
const climateCanvas = document.getElementById('climateImpactChart');
trendCanvas.setAttribute('aria-label', `Weekly estimate since 15 Jan 2026 over ${d.weeks} completed weeks: ${fmt(d.totals.dung)} kg of dung in, ${fmt(d.totals.gas)} m³ of biogas out.`);
climateCanvas.setAttribute('aria-label', breakdownSummary(d.totals));

if (window.Chart) {
    Chart.defaults.locale = 'en-US';
    Chart.defaults.color = '#94a3b8';
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.scale.grid.color = 'rgba(255, 255, 255, 0.05)';

    new Chart(trendCanvas, {
        type: 'line',
        data: {
            labels: d.labels,
            datasets: [
                {
                    label: 'Dung input (kg)',
                    data: d.dungData,
                    borderColor: '#38bdf8',
                    backgroundColor: 'rgba(56, 189, 248, 0.18)',
                    borderWidth: 2.5, tension: 0.4, fill: true, yAxisID: 'y1',
                    pointRadius: d.labels.length > 20 ? 0 : 4,
                    pointHoverRadius: 6
                },
                {
                    label: 'Biogas (m³)',
                    data: d.gasData,
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.18)',
                    borderWidth: 2.5, tension: 0.4, fill: true, yAxisID: 'y',
                    pointRadius: d.labels.length > 20 ? 0 : 4,
                    pointHoverRadius: 6
                }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8, padding: 16 } },
                tooltip: {
                    backgroundColor: 'rgba(18, 25, 33, 0.9)', padding: 12, cornerRadius: 8,
                    // weekly biogas to one decimal (about 2 to 5 m³), dung as a whole number
                    callbacks: { label: ctx => `${ctx.dataset.label}: ${ctx.dataset.yAxisID === 'y' ? ctx.raw.toLocaleString('en-US', { maximumFractionDigits: 1 }) : fmt(ctx.raw)}` }
                }
            },
            scales: {
                x:  { grid: { display: false }, ticks: { maxRotation: 45, autoSkip: true, maxTicksLimit: 16, font: { size: 11 } } },
                y:  { type: 'linear', position: 'left',  beginAtZero: true, grid: { drawBorder: false },      title: { display: true, text: 'Biogas (m³)', color: '#10b981' } },
                y1: { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, title: { display: true, text: 'Dung (kg)',   color: '#38bdf8' } }
            },
            interaction: { mode: 'index', intersect: false }
        }
    });

    new Chart(climateCanvas, breakdownChartConfig(d.totals));
}
