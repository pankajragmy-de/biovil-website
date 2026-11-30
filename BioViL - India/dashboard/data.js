// The one estimate behind every figure on both dashboard pages. Method and sources: project1.html, "How These Estimates Are Calculated".
const MODEL = {
    START: new Date(2026, 0, 15), // commissioning and first gas; the family cooked with biogas right after (Pankaj)
    DUNG_KG_MONTH: 600, // dung fed, kg a month (GHG calculation PDF, confirmed by Pankaj)
    WOOD_KG_MONTH: 120, // cooking firewood demand, kg a month (GHG calculation PDF)
    YIELD: [0.016, 0.018, 0.026, 0.030, 0.033, 0.035, 0.035, 0.034, 0.032, 0.028, 0.022, 0.017], // m³ biogas per kg fresh dung, Jan to Dec, plausible against KVIC rules of thumb
    WOOD_PER_M3: 21.5 * 0.55 / (15.6 * 0.125), // kg wood per m³: biogas 21.5 MJ/m³ (Gold Standard 433) at 55% stove efficiency, wood 15.6 MJ/kg at 12.5%
    FNRB: 0.3, // fraction of nonrenewable biomass, CDM TOOL30 conservative default when no local study exists
    POTENTIAL_PER_KG: 0.13 * 0.24 * 0.67 * 27, // kg CO₂e per kg dung: VS 0.13 (GHG calculation PDF), B0 0.24 (IPCC 2019 Table 10.16A), 0.67 kg/m³ CH₄, GWP 27.0
    HEAP_MCF: 0.05, // IPCC 2019 Table 10.17: solid storage, warm climate, 5%
    LEAK_FRACTION: 0.10, // Gold Standard 433 §3.6.3: 10% of the maximum methane potential of the manure fed
};

// ISO week number, 1 to 53
function getISOWeek(d) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
}

// Weekly series and totals over completed weeks since MODEL.START. Totals are unrounded.
function generateProjectData(now = new Date(), fnrb = MODEL.FNRB) {
    const dungWeek = MODEL.DUNG_KG_MONTH * 12 / 52.1775;
    const woodDemandWeek = MODEL.WOOD_KG_MONTH * 12 / 52.1775;
    // kg CO₂e per kg wood, IPCC 2006 Vol 2 Table 2.5 with AR6 GWP: CO₂ times fNRB, plus CH₄ and N₂O
    const efWood = 1.747 * fnrb + 0.00468 * 27 + 0.0000624 * 273;
    const heapWeek = dungWeek * MODEL.POTENTIAL_PER_KG * MODEL.HEAP_MCF;
    const leakWeek = dungWeek * MODEL.POTENTIAL_PER_KG * MODEL.LEAK_FRACTION;

    const labels = [], months = [], dungData = [], gasData = [];
    const totals = { dung: 0, gas: 0, wood: 0, woodCO2: 0, heap: 0, leak: 0, net: 0 };

    for (let d = new Date(MODEL.START); ;) {
        const end = new Date(d);
        end.setDate(end.getDate() + 7);
        if (!(end <= now)) break; // only completed weeks count; an Invalid Date also stops here

        const month = d.getMonth();
        const gas = dungWeek * MODEL.YIELD[month];
        const wood = Math.min(woodDemandWeek, gas * MODEL.WOOD_PER_M3);

        labels.push(`W${getISOWeek(d)} ${d.toLocaleString('en-US', { month: 'short' })} '${String(d.getFullYear()).slice(-2)}`);
        months.push(month);
        dungData.push(dungWeek);
        gasData.push(gas);

        totals.dung += dungWeek;
        totals.gas += gas;
        totals.wood += wood;
        totals.woodCO2 += wood * efWood;
        totals.heap += heapWeek;
        totals.leak += leakWeek;
        d = end;
    }
    totals.net = totals.woodCO2 + totals.heap - totals.leak;

    return {
        labels, months, dungData, gasData, totals,
        weeks: labels.length,
        daysActive: Math.max(0, Math.floor((now - MODEL.START) / 864e5)),
    };
}

// Whole number with thousands separators; a true minus sign, and never "-0"
function fmt(n) {
    const r = Math.round(n);
    return (r < 0 ? '−' : '') + Math.abs(r).toLocaleString('en-US');
}

// One breakdown chart for both pages, as a plain Chart.js config (no Chart global, so Node can load this file)
function breakdownChartConfig(totals) {
    return {
        type: 'bar',
        data: {
            labels: [['Firewood', 'not burned'], ['Methane a heap', 'would have', 'released'], ['Methane the', 'digester leaks']], // short lines, so a phone shows them whole
            datasets: [{
                data: [totals.woodCO2, totals.heap, -totals.leak],
                backgroundColor: ['#34d399', '#38bdf8', '#fbbf24'],
                borderRadius: 6,
            }],
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: items => [].concat(items[0].chart.data.labels[items[0].dataIndex]).join(' '), // a label is several lines, the tooltip shows it as one
                        label: ctx => fmt(ctx.raw) + ' kg CO₂e',
                    },
                },
            },
            scales: {
                x: { title: { display: true, text: ['kg CO₂e since 15 Jan 2026', '(estimate)'] } },
                y: { ticks: { autoSkip: false } }, // all three labels, also on a small screen
            },
        },
    };
}

function breakdownSummary(totals) {
    return `Estimate since 15 Jan 2026: firewood not burned ${fmt(totals.woodCO2)} kg CO₂e, heap methane avoided ${fmt(totals.heap)}, digester leakage ${fmt(totals.leak)}, net ${fmt(totals.net)}.`;
}

if (typeof module !== 'undefined') module.exports = { MODEL, getISOWeek, generateProjectData, fmt, breakdownChartConfig, breakdownSummary };
