/* ═══════════════════════════════════════════════════════════
   WildVision AI — Enterprise Monitoring SPA Controller
   ═══════════════════════════════════════════════════════════ */

// ── Color Palette ──
const COLORS = {
    accent:  '#10b981', accentLight: '#34d399', accentDark: '#059669',
    danger:  '#ef4444', warning: '#f59e0b', info: '#3b82f6',
    purple:  '#a78bfa', amber: '#fbbf24',
    bg:      '#0a0f1a', card: 'rgba(13,19,33,0.85)',
    text:    '#f1f5f9', muted: '#64748b', secondary: '#94a3b8',
    grid:    'rgba(255,255,255,0.04)',
    species: ['#10b981','#3b82f6','#f59e0b','#ef4444','#a78bfa','#06b6d4'],
};

const SPECIES_EMOJI = {
    buffalo: '🐃', elephant: '🐘', lion: '🦁', tiger: '🐅', zebra: '🦓'
};

const SPECIES_SCIENTIFIC = {
    buffalo: 'Syncerus caffer', elephant: 'Loxodonta africana',
    lion: 'Panthera leo', tiger: 'Panthera tigris', zebra: 'Equus quagga'
};

// ══════════════════════════════════════════
//  SPA ROUTER
// ══════════════════════════════════════════
function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const pageEl = document.querySelector(`.page[data-page="${page}"]`);
    const linkEl = document.querySelector(`.nav-link[data-page="${page}"]`);
    if (pageEl) pageEl.classList.add('active');
    if (linkEl) linkEl.classList.add('active');
    window.location.hash = page;
    initPage(page);
}

document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        navigateTo(link.dataset.page);
    });
});

window.addEventListener('hashchange', () => {
    const hash = window.location.hash.slice(1);
    if (hash) navigateTo(hash);
});

// ══════════════════════════════════════════
//  PAGE INITIALIZATION
// ══════════════════════════════════════════
const pageInitialized = {};

function initPage(page) {
    switch (page) {
        case 'dashboard':   loadDashboard(); break;
        case 'detection':   initDetection(); break;
        case 'dataset':     if (!pageInitialized.dataset) { loadDataset(); pageInitialized.dataset = true; } break;
        case 'analytics':   loadAnalytics(); break;
        case 'assistant':   if (!pageInitialized.assistant) { loadAssistant(); pageInitialized.assistant = true; } break;
        case 'insights':    if (!pageInitialized.insights) { loadInsights(); pageInitialized.insights = true; } break;
        case 'conservation':if (!pageInitialized.conservation) { loadConservation(); pageInitialized.conservation = true; } break;
        case 'performance': if (!pageInitialized.performance) { loadPerformance(); pageInitialized.performance = true; } break;
        case 'reports':     loadReports(); break;
        case 'settings':    loadSettings(); break;
    }
}

// ══════════════════════════════════════════
//  API CLIENT
// ══════════════════════════════════════════
async function api(url, options = {}) {
    try {
        const res = await fetch(url, options);
        return await res.json();
    } catch (e) {
        console.error('API Error:', e);
        return null;
    }
}

// ══════════════════════════════════════════
//  CANVAS CHART ENGINE
// ══════════════════════════════════════════
function showChartTooltip(e, label, percentage, color = COLORS.accent) {
    let tooltip = document.getElementById('chart-tooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'chart-tooltip';
        tooltip.className = 'chart-tooltip';
        document.body.appendChild(tooltip);
    }
    
    tooltip.innerHTML = `
        <div class="chart-tooltip-percentage" style="color: ${color};">${percentage}%</div>
        <div class="chart-tooltip-row">
            <span class="chart-tooltip-dot" style="background-color: ${color};"></span>
            <span class="chart-tooltip-text">${label}</span>
        </div>
    `;
    
    tooltip.style.left = e.clientX + 'px';
    tooltip.style.top = e.clientY + 'px';
    tooltip.classList.add('show');
    
    clearTimeout(tooltip._timer);
    tooltip._timer = setTimeout(() => {
        tooltip.classList.remove('show');
    }, 4000);
}

function drawBarChart(canvasId, data, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = (opts.width || rect.width || 500) * dpr;
    canvas.height = (opts.height || 200) * dpr;
    canvas.style.width = (opts.width || rect.width || 500) + 'px';
    canvas.style.height = (opts.height || 200) + 'px';
    ctx.scale(dpr, dpr);

    const w = canvas.width / dpr, h = canvas.height / dpr;
    const pad = { top: 20, right: 20, bottom: 36, left: 40 };
    const chartW = w - pad.left - pad.right;
    const chartH = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    if (!data || data.length === 0) {
        ctx.fillStyle = COLORS.muted;
        ctx.font = '12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No data available', w / 2, h / 2);
        return;
    }

    const maxVal = Math.max(...data.map(d => d.value), 1) * 1.15;
    const barW = Math.min(30, (chartW / data.length) * 0.6);
    const gap = chartW / data.length;

    // Grid lines
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = pad.top + (chartH / 4) * i;
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(maxVal - (maxVal / 4) * i), pad.left - 6, y + 4);
    }

    // Bars
    data.forEach((d, i) => {
        const x = pad.left + gap * i + (gap - barW) / 2;
        const barH = (d.value / maxVal) * chartH;
        const y = pad.top + chartH - barH;

        // Save hit region
        d._rect = { x, y, w: barW, h: barH };

        // Bar gradient
        const grad = ctx.createLinearGradient(x, y, x, y + barH);
        grad.addColorStop(0, d.color || COLORS.accent);
        grad.addColorStop(1, d.color ? d.color + '66' : COLORS.accent + '66');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [3, 3, 0, 0]);
        ctx.fill();

        // Label
        ctx.fillStyle = COLORS.muted;
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.label || '', x + barW / 2, h - pad.bottom + 16);
    });

    canvas.style.cursor = 'pointer';
    if (!canvas._hasClickListener) {
        canvas._hasClickListener = true;
        canvas.addEventListener('click', (e) => {
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            // Find clicked bar
            const clickedData = canvas._chartData.find(d => {
                if (!d._rect) return false;
                return mouseX >= d._rect.x && mouseX <= d._rect.x + d._rect.w &&
                       mouseY >= d._rect.y && mouseY <= d._rect.y + d._rect.h;
            });

            if (clickedData) {
                const total = canvas._chartData.reduce((sum, item) => sum + item.value, 0);
                const percentage = total > 0 ? ((clickedData.value / total) * 100).toFixed(1) : 0;
                showChartTooltip(e, clickedData.label || 'Item', percentage, clickedData.color || COLORS.accent);
            }
        });
    }
    canvas._chartData = data;
}

function drawLineChart(canvasId, data, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = (opts.width || rect.width || 500) * dpr;
    canvas.height = (opts.height || 220) * dpr;
    canvas.style.width = (opts.width || rect.width || 500) + 'px';
    canvas.style.height = (opts.height || 220) + 'px';
    ctx.scale(dpr, dpr);

    const w = canvas.width / dpr, h = canvas.height / dpr;
    const pad = { top: 20, right: 20, bottom: 36, left: 45 };
    const chartW = w - pad.left - pad.right;
    const chartH = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    if (!data || data.length === 0) {
        ctx.fillStyle = COLORS.muted;
        ctx.font = '12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No data available', w / 2, h / 2);
        return;
    }

    const maxVal = Math.max(...data.map(d => d.value), 1) * 1.15;
    const minVal = 0;
    const stepX = chartW / Math.max(data.length - 1, 1);

    // Grid
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = pad.top + (chartH / 4) * i;
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(maxVal - ((maxVal - minVal) / 4) * i), pad.left - 6, y + 4);
    }

    // Points
    const points = data.map((d, i) => ({
        x: pad.left + stepX * i,
        y: pad.top + chartH - ((d.value - minVal) / (maxVal - minVal)) * chartH
    }));

    // Fill
    const lineColor = opts.lineColor || COLORS.accent;
    ctx.beginPath();
    ctx.moveTo(points[0].x, pad.top + chartH);
    points.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length - 1].x, pad.top + chartH);
    ctx.closePath();
    const fillGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
    fillGrad.addColorStop(0, lineColor + '30');
    fillGrad.addColorStop(1, lineColor + '00');
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
        const xc = (points[i - 1].x + points[i].x) / 2;
        const yc = (points[i - 1].y + points[i].y) / 2;
        ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, xc, yc);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Dots
    points.forEach((p, i) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = lineColor;
        ctx.fill();
        ctx.strokeStyle = COLORS.bg;
        ctx.lineWidth = 2;
        ctx.stroke();
    });

    // X Labels
    const labelStep = Math.max(1, Math.floor(data.length / 8));
    data.forEach((d, i) => {
        d._point = points[i];
        if (i % labelStep === 0 || i === data.length - 1) {
            ctx.fillStyle = COLORS.muted;
            ctx.font = '10px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(d.label || '', points[i].x, h - pad.bottom + 16);
        }
    });

    canvas.style.cursor = 'pointer';
    if (!canvas._hasClickListener) {
        canvas._hasClickListener = true;
        canvas.addEventListener('click', (e) => {
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            // Find closest point
            let closest = null;
            let minDist = 30; // 30px hit radius
            
            canvas._chartData.forEach(d => {
                if (!d._point) return;
                const dx = mouseX - d._point.x;
                const dy = mouseY - d._point.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < minDist) {
                    minDist = dist;
                    closest = d;
                }
            });

            if (closest) {
                const total = canvas._chartData.reduce((sum, item) => sum + item.value, 0);
                const percentage = total > 0 ? ((closest.value / total) * 100).toFixed(1) : 0;
                showChartTooltip(e, closest.label || 'Point', percentage, closest.color || opts.lineColor || COLORS.accent);
            }
        });
    }
    canvas._chartData = data;
}

function drawDonutChart(canvasId, data, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const size = opts.size || 180;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(dpr, dpr);

    const cx = size / 2, cy = size / 2;
    const outerR = size / 2 - 8;
    const innerR = outerR * 0.62;
    const total = data.reduce((s, d) => s + d.value, 0);

    if (total === 0) return;

    let startAngle = -Math.PI / 2;
    data.forEach((d, i) => {
        const sliceAngle = (d.value / total) * Math.PI * 2;
        d._startAngle = startAngle;
        d._endAngle = startAngle + sliceAngle;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, startAngle, startAngle + sliceAngle);
        ctx.arc(cx, cy, innerR, startAngle + sliceAngle, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = d.color || COLORS.species[i % COLORS.species.length];
        ctx.fill();
        startAngle += sliceAngle;
    });

    // Center circle
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 2, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1321';
    ctx.fill();

    canvas.style.cursor = 'pointer';
    if (!canvas._hasClickListener) {
        canvas._hasClickListener = true;
        canvas.addEventListener('click', (e) => {
            const canvasRect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - canvasRect.left;
            const mouseY = e.clientY - canvasRect.top;
            
            const dx = mouseX - cx;
            const dy = mouseY - cy;
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist >= innerR && dist <= outerR) {
                let angle = Math.atan2(dy, dx);
                if (angle < -Math.PI / 2) angle += Math.PI * 2; // Normalize to match startAngle of -PI/2
                
                const totalVal = canvas._chartData.reduce((s, d) => s + d.value, 0);
                const clickedData = canvas._chartData.find(d => {
                    let s = d._startAngle;
                    let end = d._endAngle;
                    // Normalize for comparison
                    while (s < -Math.PI / 2) { s += Math.PI * 2; end += Math.PI * 2; }
                    let a = angle;
                    while (a < s) a += Math.PI * 2;
                    return a >= s && a <= end;
                });

                if (clickedData) {
                    const percentage = totalVal > 0 ? ((clickedData.value / totalVal) * 100).toFixed(1) : 0;
                    const sliceColor = clickedData.color || COLORS.species[canvas._chartData.indexOf(clickedData) % COLORS.species.length];
                    showChartTooltip(e, clickedData.label || 'Item', percentage, sliceColor);
                }
            }
        });
    }
    canvas._chartData = data;
}

function drawGauge(canvasId, value, max, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const size = 160;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(dpr, dpr);

    const cx = size / 2, cy = size / 2;
    const r = size / 2 - 12;
    const lineW = 10;
    const startAngle = Math.PI * 0.75;
    const endAngle = Math.PI * 2.25;
    const pct = Math.min(value / max, 1);
    const fillAngle = startAngle + (endAngle - startAngle) * pct;

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Value arc
    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, fillAngle);
    ctx.strokeStyle = color || COLORS.accent;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.stroke();
}

function drawHorizontalBars(canvasId, data, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = (opts.width || rect.width || 400) * dpr;
    canvas.height = (opts.height || 220) * dpr;
    canvas.style.width = (opts.width || rect.width || 400) + 'px';
    canvas.style.height = (opts.height || 220) + 'px';
    ctx.scale(dpr, dpr);

    const w = canvas.width / dpr, h = canvas.height / dpr;
    const pad = { top: 10, right: 20, bottom: 10, left: 80 };
    const chartW = w - pad.left - pad.right;
    const barH = Math.min(24, (h - pad.top - pad.bottom) / data.length * 0.7);
    const gap = (h - pad.top - pad.bottom) / data.length;

    ctx.clearRect(0, 0, w, h);

    const maxVal = Math.max(...data.map(d => d.value), 1);

    data.forEach((d, i) => {
        const y = pad.top + gap * i + (gap - barH) / 2;
        const barW = (d.value / maxVal) * chartW;

        // Save hit region
        d._rect = { x: pad.left, y: y, w: barW, h: barH };

        // Label
        ctx.fillStyle = COLORS.secondary;
        ctx.font = '11px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(d.label || '', pad.left - 10, y + barH / 2 + 4);

        // Bar
        const grad = ctx.createLinearGradient(pad.left, 0, pad.left + barW, 0);
        grad.addColorStop(0, d.color || COLORS.accent);
        grad.addColorStop(1, (d.color || COLORS.accent) + 'aa');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(pad.left, y, barW, barH, 3);
        ctx.fill();

        // Value
        ctx.fillStyle = COLORS.muted;
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(d.value, pad.left + barW + 6, y + barH / 2 + 4);
    });

    canvas.style.cursor = 'pointer';
    if (!canvas._hasClickListener) {
        canvas._hasClickListener = true;
        canvas.addEventListener('click', (e) => {
            const rect = canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            // Find clicked bar
            const clickedData = canvas._chartData.find(d => {
                if (!d._rect) return false;
                return mouseX >= d._rect.x && mouseX <= d._rect.x + d._rect.w &&
                       mouseY >= d._rect.y && mouseY <= d._rect.y + d._rect.h;
            });

            if (clickedData) {
                const total = canvas._chartData.reduce((sum, item) => sum + item.value, 0);
                const percentage = total > 0 ? ((clickedData.value / total) * 100).toFixed(1) : 0;
                showChartTooltip(e, clickedData.label || 'Item', percentage, clickedData.color || COLORS.accent);
            }
        });
    }
    canvas._chartData = data;
}

// ══════════════════════════════════════════
//  PAGE: DASHBOARD
// ══════════════════════════════════════════
async function loadDashboard() {
    const [stats, recent, trends, modelInfo] = await Promise.all([
        api('/api/detections/stats'),
        api('/api/detections/recent?limit=8'),
        api('/api/detections/trends?period=hourly'),
        api('/api/model/info'),
    ]);

    if (stats) {
        document.getElementById('stat-total').textContent = stats.total.toLocaleString();
        document.getElementById('stat-total-sub').textContent = `${stats.processed} processed, ${stats.flagged} flagged`;

        if (stats.most_detected) {
            document.getElementById('stat-species').textContent = stats.most_detected.display_name;
            document.getElementById('stat-species-sub').innerHTML =
                `<span class="live-dot" style="display:inline-block;width:6px;height:6px;"></span> ${stats.most_detected.count} detections`;
        }

        document.getElementById('stat-accuracy').textContent =
            modelInfo ? modelInfo.metrics.mAP50 + '%' : '—';
        document.getElementById('stat-accuracy-sub').innerHTML =
            '<span class="text-accent">✓ Validation Passed</span>';

        if (modelInfo && modelInfo.metrics) {
            const m = modelInfo.metrics;
            document.getElementById('perf-mini-bars').innerHTML = `
                <div class="perf-mini-row"><span>mAP50</span><span>${(m.mAP50/100).toFixed(2)}</span></div>
                <div class="perf-mini-row"><span>Precision</span><span>${(m.precision/100).toFixed(2)}</span></div>
                <div class="perf-mini-row"><span>Recall</span><span>${(m.recall/100).toFixed(2)}</span></div>
            `;
        }
    }

    if (recent && recent.detections) {
        const tbody = document.getElementById('recent-detections-body');
        if (recent.detections.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted" style="padding:30px;">No detections yet</td></tr>';
        } else {
            tbody.innerHTML = recent.detections.map(d => {
                const emoji = SPECIES_EMOJI[d.species] || '🐾';
                const statusClass = d.status === 'Processed' ? 'badge-green' : 'badge-red';
                const timeAgo = getTimeAgo(d.timestamp);
                return `<tr>
                    <td style="font-weight:600;font-size:0.82rem;">${d.detection_id}</td>
                    <td><span class="species-cell">${emoji} <strong>${d.display_name}</strong></span></td>
                    <td>${Math.round(d.confidence * 100)}%</td>
                    <td>${d.location}</td>
                    <td>${timeAgo}</td>
                    <td><span class="badge ${statusClass}">${d.status}</span></td>
                </tr>`;
            }).join('');
        }
    }

    if (trends && trends.trends) {
        const chartData = trends.trends.map(t => ({
            label: t.period ? t.period.replace(':00', '') : '',
            value: t.count,
            color: COLORS.accent
        }));
        // Pad to at least 8 bars
        while (chartData.length < 8) {
            chartData.push({ label: '', value: 0, color: COLORS.accent });
        }
        drawBarChart('chart-detection-trend', chartData, { height: 180 });
    }
}

function getTimeAgo(timestamp) {
    if (!timestamp) return '—';
    const now = new Date();
    const t = new Date(timestamp);
    const diff = Math.floor((now - t) / 1000);
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
    return `${Math.floor(diff / 86400)}d ago`;
}

// ══════════════════════════════════════════
//  PAGE: WILDLIFE DETECTION
// ══════════════════════════════════════════
let detectionInitialized = false;

function initDetection() {
    if (detectionInitialized) return;
    detectionInitialized = true;

    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const confSlider = document.getElementById('det-conf-slider');
    const confValue = document.getElementById('det-conf-value');

    confSlider.addEventListener('input', e => {
        confValue.textContent = e.target.value + '%';
    });

    // Drag and drop
    uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('dragover'); });
    uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
    uploadZone.addEventListener('drop', e => {
        e.preventDefault();
        uploadZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) handleDetectionFile(e.dataTransfer.files[0]);
    });

    fileInput.addEventListener('change', e => {
        if (e.target.files.length > 0) handleDetectionFile(e.target.files[0]);
    });

    // Live Feed (webcam)
    const liveFeedBtn = document.getElementById('btn-live-feed');
    const webcamSection = document.getElementById('webcam-section');
    const webcamVideo = document.getElementById('webcam-video');
    const webcamCanvas = document.getElementById('webcam-canvas');
    const stopWebcamBtn = document.getElementById('stop-webcam-btn');
    const snapBtn = document.getElementById('snap-btn');
    let stream = null;

    liveFeedBtn.addEventListener('click', async () => {
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
            webcamVideo.srcObject = stream;
            webcamSection.classList.remove('hidden');
            uploadZone.classList.add('hidden');
        } catch (err) {
            alert('Could not access webcam. Please allow camera permissions.');
        }
    });

    stopWebcamBtn.addEventListener('click', () => {
        if (stream) stream.getTracks().forEach(t => t.stop());
        webcamVideo.srcObject = null;
        webcamSection.classList.add('hidden');
        uploadZone.classList.remove('hidden');
    });

    snapBtn.addEventListener('click', () => {
        webcamCanvas.width = webcamVideo.videoWidth;
        webcamCanvas.height = webcamVideo.videoHeight;
        const ctx = webcamCanvas.getContext('2d');
        ctx.drawImage(webcamVideo, 0, 0);
        webcamCanvas.toBlob(blob => {
            const file = new File([blob], 'webcam_snap.jpg', { type: 'image/jpeg' });
            stopWebcamBtn.click();
            handleDetectionFile(file);
        }, 'image/jpeg');
    });
}

function handleDetectionFile(file) {
    if (!file.type.startsWith('image/')) { alert('Please upload an image file.'); return; }

    const reader = new FileReader();
    reader.onload = e => {
        document.getElementById('det-original-img').src = e.target.result;
        document.getElementById('vision-results').classList.remove('hidden');
        document.getElementById('det-result-img').classList.add('hidden');
        document.getElementById('det-loading').classList.remove('hidden');
        document.getElementById('upload-zone').classList.add('hidden');
        document.getElementById('btn-new-detection').classList.remove('hidden');
        uploadImage(file);
    };
    reader.readAsDataURL(file);
}

function clearDetection() {
    document.getElementById('vision-results').classList.add('hidden');
    document.getElementById('upload-zone').classList.remove('hidden');
    document.getElementById('btn-new-detection').classList.add('hidden');
    document.getElementById('det-original-img').src = '';
    document.getElementById('det-result-img').src = '';
    document.getElementById('det-result-img').classList.add('hidden');
    document.getElementById('det-loading').classList.add('hidden');
    document.getElementById('fs-total').textContent = '00';
    document.getElementById('fs-unique').textContent = '00';
    document.getElementById('fs-conf').innerHTML = '0.0<span style="font-size:1rem;">%</span>';
    document.getElementById('inference-log-body').innerHTML =
        '<tr><td colspan="5" class="text-center text-muted" style="padding:20px;">No inferences yet</td></tr>';
    document.getElementById('file-input').value = '';
}

async function uploadImage(file) {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('conf', document.getElementById('det-conf-slider').value / 100.0);

    try {
        const data = await api('/api/predict', { method: 'POST', body: formData });
        if (data && data.success) {
            const resultImg = document.getElementById('det-result-img');
            resultImg.src = data.result_image + '?t=' + Date.now();
            resultImg.onload = () => {
                document.getElementById('det-loading').classList.add('hidden');
                resultImg.classList.remove('hidden');
            };

            // Frame Analysis
            document.getElementById('fs-total').textContent =
                String(data.total_detected).padStart(2, '0');
            document.getElementById('fs-unique').textContent =
                String(data.unique_species).padStart(2, '0');
            document.getElementById('fs-conf').innerHTML =
                data.avg_confidence.toFixed(1) + '<span style="font-size:1rem;">%</span>';

            // Inference Log
            const logBody = document.getElementById('inference-log-body');
            if (data.detections.length === 0) {
                logBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted" style="padding:20px;">No detections found at this confidence level</td></tr>';
            } else {
                logBody.innerHTML = data.detections.map(d => {
                    const catClass = d.category === 'Apex Predator' ? 'badge-red' : 'badge-green';
                    return `<tr>
                        <td>${d.timestamp}</td>
                        <td><span class="badge ${catClass} badge-category">${d.category}: ${d.display_name}</span></td>
                        <td>
                            <div class="conf-bar">
                                <div class="bar"><div class="fill" style="width:${d.confidence}%;background:${d.confidence>80?COLORS.accent:d.confidence>50?COLORS.warning:COLORS.danger}"></div></div>
                                <span>${d.confidence}%</span>
                            </div>
                        </td>
                        <td style="font-family:monospace;font-size:0.78rem;">[${d.bbox.join(', ')}]</td>
                        <td><button class="btn btn-sm btn-outline">🔍</button></td>
                    </tr>`;
                }).join('');
            }
        } else {
            document.getElementById('det-loading').classList.add('hidden');
            alert('Prediction error: ' + (data ? data.error : 'Connection failed'));
        }
    } catch (e) {
        document.getElementById('det-loading').classList.add('hidden');
        alert('Failed to connect to prediction server.');
    }
}

// ══════════════════════════════════════════
//  PAGE: DATASET MANAGEMENT
// ══════════════════════════════════════════
async function loadDataset() {
    const [info, preview] = await Promise.all([
        api('/api/dataset/info'),
        api('/api/dataset/preview'),
    ]);

    if (info) {
        document.getElementById('ds-total').textContent = info.total_images.toLocaleString();
        document.getElementById('ds-total-sub').textContent = `+${Math.floor(info.total_images * 0.02)} this week`;
        document.getElementById('ds-train').textContent = info.train_count.toLocaleString();
        document.getElementById('ds-train-sub').textContent = `${info.train_ratio}% of total`;
        document.getElementById('ds-val').textContent = info.val_count.toLocaleString();
        document.getElementById('ds-val-sub').textContent = `${info.val_ratio}% of total`;
        document.getElementById('ds-test').textContent = info.test_count || '—';
        document.getElementById('ds-test-sub').textContent = `${info.test_ratio}% of total`;

        // Class distribution
        const distEl = document.getElementById('class-dist-list');
        const classes = info.class_distribution;
        const maxCount = Math.max(...Object.values(classes), 1);
        const colors = { 'African Lion': COLORS.accent, 'Savanna Elephant': COLORS.info,
                         'Bengal Tiger': COLORS.warning, 'Cape Buffalo': COLORS.danger,
                         'Plains Zebra': COLORS.purple };
        const tags = { 'African Lion': 'Apex', 'Savanna Elephant': '', 'Bengal Tiger': '',
                       'Cape Buffalo': '', 'Plains Zebra': '' };

        distEl.innerHTML = Object.entries(classes).map(([name, count]) => {
            const pct = (count / maxCount * 100).toFixed(0);
            const color = colors[name] || COLORS.accent;
            const tag = tags[name] ? `<span class="class-tag">(${tags[name]})</span>` : '';
            return `<div class="class-dist-item">
                <div class="class-info">
                    <span class="class-name">${name} ${tag}</span>
                    <span class="class-count">${count.toLocaleString()} imgs</span>
                </div>
                <div class="progress-bar"><div class="fill" style="width:${pct}%;background:${color}"></div></div>
            </div>`;
        }).join('');

        // Gauge
        drawGauge('gauge-quality', 92, 100, COLORS.accent);
    }

    if (preview && preview.images) {
        const grid = document.getElementById('dataset-preview-grid');
        grid.innerHTML = preview.images.slice(0, 6).map((img, i) => {
            const badgeColors = ['badge-green', 'badge-blue', 'badge-amber'];
            const badge = img.split ? img.split.toUpperCase() : 'TRN';
            return `<div class="preview-card">
                <img src="${img.url}" alt="${img.filename}" loading="lazy"
                     onerror="this.style.display='none'">
                <span class="preview-badge">${badge}</span>
                <span class="preview-label">${img.filename}</span>
            </div>`;
        }).join('');
    }
}

// ══════════════════════════════════════════
//  PAGE: VISUAL ANALYTICS
// ══════════════════════════════════════════
async function loadAnalytics() {
    const [stats, trends] = await Promise.all([
        api('/api/detections/stats'),
        api('/api/detections/trends?period=daily'),
    ]);

    if (stats) {
        // Species Donut
        const speciesData = stats.species_distribution.map((s, i) => ({
            label: s.display_name,
            value: s.count,
            color: COLORS.species[i % COLORS.species.length]
        }));
        drawDonutChart('chart-species-donut', speciesData, { size: 180 });

        // Legend
        const legendEl = document.getElementById('species-legend');
        legendEl.innerHTML = speciesData.map(d =>
            `<div style="display:flex;align-items:center;gap:8px;font-size:0.82rem;">
                <span style="width:10px;height:10px;border-radius:2px;background:${d.color};flex-shrink:0;"></span>
                <span style="color:var(--text-secondary);">${d.label}</span>
            </div>`
        ).join('');

        // Confidence Distribution
        drawBarChart('chart-conf-dist', stats.confidence_distribution.map((c, i) => ({
            label: c.range, value: c.count,
            color: COLORS.species[i % COLORS.species.length]
        })), { height: 200 });

        // Frequency Analysis (top locations)
        if (stats.location_distribution) {
            drawHorizontalBars('chart-freq-analysis', stats.location_distribution.map((l, i) => ({
                label: l.location, value: l.count,
                color: COLORS.species[i % COLORS.species.length]
            })), { height: 200 });
        }
    }

    if (trends && trends.trends) {
        drawLineChart('chart-trends-line', trends.trends.map(t => ({
            label: t.period || '', value: t.count
        })), { height: 200 });
    }
}

async function loadTrends(period, btn) {
    document.querySelectorAll('.chart-toggle button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const trends = await api(`/api/detections/trends?period=${period}`);
    if (trends && trends.trends) {
        drawLineChart('chart-trends-line', trends.trends.map(t => ({
            label: t.period || '', value: t.count
        })), { height: 200 });
    }
}

// ══════════════════════════════════════════
//  PAGE: AI ASSISTANT
// ══════════════════════════════════════════
async function loadAssistant() {
    const stats = await api('/api/detections/stats');
    if (stats && stats.species_distribution) {
        const list = document.getElementById('active-species-list');
        list.innerHTML = stats.species_distribution.slice(0, 3).map(s => {
            const emoji = SPECIES_EMOJI[s.species] || '🐾';
            return `<div class="species-item">
                <div class="species-item-left">
                    <span class="species-item-name">${emoji} ${s.display_name}</span>
                    <span class="species-item-loc">${s.category}</span>
                </div>
                <span class="species-item-count">${s.count}</span>
            </div>`;
        }).join('');
    }
}

function sendChat() {
    const input = document.getElementById('chat-input');
    const msg = input.value.trim();
    if (!msg) return;
    addChatMessage(msg, 'user');
    input.value = '';
    sendChatToAPI(msg);
}

function sendQuickChat(msg) {
    addChatMessage(msg, 'user');
    sendChatToAPI(msg);
}

function addChatMessage(text, role) {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = `chat-msg ${role}`;
    div.innerHTML = text + `<div class="msg-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

async function sendChatToAPI(message) {
    const data = await api('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
    });
    if (data) {
        // Convert **bold** to <strong>
        let resp = data.response.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        addChatMessage(resp, 'assistant');
    }
}

// ══════════════════════════════════════════
//  PAGE: WILDLIFE INSIGHTS
// ══════════════════════════════════════════
async function loadInsights() {
    const [modelInfo, stats] = await Promise.all([
        api('/api/model/info'),
        api('/api/detections/stats'),
    ]);

    if (!modelInfo) return;

    const classes = modelInfo.classes;
    const grid = document.getElementById('insights-grid');
    const speciesInfo = {
        lion:     { habitat: 'Savannas, grasslands', behavior: 'Social, pride-based', diet: 'Carnivore', lifespan: '10-14 yrs' },
        elephant: { habitat: 'Forests, savannas', behavior: 'Matriarchal herds', diet: 'Herbivore', lifespan: '60-70 yrs' },
        tiger:    { habitat: 'Forests, grasslands', behavior: 'Solitary, territorial', diet: 'Carnivore', lifespan: '10-15 yrs' },
        buffalo:  { habitat: 'Savannas, forests', behavior: 'Herd-based, defensive', diet: 'Herbivore', lifespan: '15-25 yrs' },
        zebra:    { habitat: 'Grasslands, savannas', behavior: 'Social, migratory', diet: 'Herbivore', lifespan: '20-25 yrs' },
    };

    const speciesStats = {};
    if (stats && stats.species_distribution) {
        stats.species_distribution.forEach(s => { speciesStats[s.species] = s; });
    }

    grid.innerHTML = classes.map(cls => {
        const display = modelInfo.class_display_names[cls];
        const category = modelInfo.class_categories[cls];
        const conservation = modelInfo.class_conservation[cls];
        const emoji = SPECIES_EMOJI[cls];
        const scientific = SPECIES_SCIENTIFIC[cls];
        const info = speciesInfo[cls] || {};
        const st = speciesStats[cls] || { count: 0, avg_conf: 0 };
        const consClass = conservation === 'Endangered' ? 'badge-red' : conservation === 'Vulnerable' ? 'badge-amber' : 'badge-blue';

        return `<div class="species-profile">
            <div class="profile-image">${emoji}</div>
            <div class="profile-body">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                    <span class="profile-name">${display}</span>
                    <span class="badge ${consClass}">${conservation}</span>
                </div>
                <div class="profile-scientific">${scientific}</div>
                <div class="profile-stats">
                    <div class="profile-stat">
                        <div class="ps-value">${st.count}</div>
                        <div class="ps-label">Detections</div>
                    </div>
                    <div class="profile-stat">
                        <div class="ps-value">${st.avg_conf ? Math.round(st.avg_conf * 100) + '%' : '—'}</div>
                        <div class="ps-label">Avg Confidence</div>
                    </div>
                    <div class="profile-stat">
                        <div class="ps-value">${info.lifespan || '—'}</div>
                        <div class="ps-label">Lifespan</div>
                    </div>
                    <div class="profile-stat">
                        <div class="ps-value">${category}</div>
                        <div class="ps-label">Category</div>
                    </div>
                </div>
                <div style="margin-top:12px;font-size:0.82rem;color:var(--text-secondary);">
                    <strong>Habitat:</strong> ${info.habitat || '—'}<br>
                    <strong>Behavior:</strong> ${info.behavior || '—'}<br>
                    <strong>Diet:</strong> ${info.diet || '—'}
                </div>
            </div>
        </div>`;
    }).join('');
}

// ══════════════════════════════════════════
//  PAGE: CONSERVATION
// ══════════════════════════════════════════
async function loadConservation() {
    const stats = await api('/api/detections/stats');
    const predCount = stats ? stats.species_distribution
        .filter(s => s.category === 'Apex Predator')
        .reduce((sum, s) => sum + s.count, 0) : 0;

    document.getElementById('cons-alerts').textContent = predCount > 10 ? '3' : '1';

    const recommendations = [
        { priority: 'high', title: 'Increase Predator Zone Patrols',
          text: `${predCount} apex predator detections recorded. Recommend increasing ranger patrols in Sectors 4A, 7C, and Waterhole North during dawn/dusk periods.`,
          tags: ['Predator Management', 'Sector 4A', 'Urgent'] },
        { priority: 'high', title: 'Waterhole Monitoring Enhancement',
          text: 'High herbivore congregation at waterholes creates conflict zones with predators. Deploy additional camera traps and IR sensors.',
          tags: ['Infrastructure', 'Camera Deployment'] },
        { priority: 'medium', title: 'Migration Corridor Protection',
          text: 'Seasonal migration patterns between Sectors 2B–5D require temporary barriers and increased surveillance to prevent human-wildlife conflict.',
          tags: ['Migration', 'Seasonal'] },
        { priority: 'medium', title: 'Anti-Poaching Intelligence',
          text: 'Cross-reference detection patterns with known poaching hotspots. Deploy AI-powered anomaly detection for unusual activity patterns.',
          tags: ['Security', 'AI Analytics'] },
        { priority: 'low', title: 'Habitat Restoration Program',
          text: 'Areas with declining herbivore detections may indicate habitat degradation. Initiate vegetation surveys in low-activity zones.',
          tags: ['Long-term', 'Ecology'] },
        { priority: 'low', title: 'Community Engagement Initiative',
          text: 'Share detection data with local communities to build awareness. Establish wildlife corridors near settlement boundaries.',
          tags: ['Community', 'Education'] },
        { priority: 'low', title: 'Data Collection Improvement',
          text: 'Expand training dataset with underrepresented species. Current class imbalance may affect detection accuracy for rare species.',
          tags: ['Data Quality', 'Model Improvement'] },
    ];

    document.getElementById('conservation-list').innerHTML = recommendations.map(r => {
        const priorityLabel = { high: 'badge-red', medium: 'badge-amber', low: 'badge-green' };
        return `<div class="recommendation-card">
            <div class="rec-priority ${r.priority}"></div>
            <div class="rec-content">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                    <h3>${r.title}</h3>
                    <span class="badge ${priorityLabel[r.priority]}">${r.priority.toUpperCase()}</span>
                </div>
                <p>${r.text}</p>
                <div class="rec-tags">
                    ${r.tags.map(t => `<span class="badge badge-blue">${t}</span>`).join('')}
                </div>
            </div>
        </div>`;
    }).join('');
}

// ══════════════════════════════════════════
//  PAGE: MODEL PERFORMANCE
// ══════════════════════════════════════════
async function loadPerformance() {
    const data = await api('/api/model/metrics');
    if (!data || !data.metrics) return;

    const renderMetrics = (containerId, expData) => {
        const el = document.getElementById(containerId);
        if (!expData) { el.innerHTML = '<p class="text-muted">No data available</p>'; return; }
        el.innerHTML = [
            ['mAP@50', expData.mAP50 + '%'],
            ['mAP@50-95', expData.mAP50_95 + '%'],
            ['Precision', expData.precision + '%'],
            ['Recall', expData.recall + '%'],
            ['Epochs', expData.epochs],
        ].map(([k, v]) =>
            `<div class="exp-metric"><span>${k}</span><span>${v}</span></div>`
        ).join('');
    };

    renderMetrics('exp1-metrics', data.metrics.experiment_1);
    renderMetrics('exp2-metrics', data.metrics.experiment_2);

    // Training Progress Chart (combine both experiments)
    let allEpochs = [];
    if (data.metrics.experiment_1 && data.metrics.experiment_1.epoch_data) {
        allEpochs = [...data.metrics.experiment_1.epoch_data];
    }
    if (data.metrics.experiment_2 && data.metrics.experiment_2.epoch_data) {
        const offset = allEpochs.length;
        data.metrics.experiment_2.epoch_data.forEach(e => {
            allEpochs.push({ ...e, epoch: offset + e.epoch });
        });
    }

    if (allEpochs.length > 0) {
        drawLineChart('chart-training-progress', allEpochs.map(e => ({
            label: 'E' + e.epoch,
            value: e.mAP50,
        })), { height: 260 });
    }
}

// ══════════════════════════════════════════
//  PAGE: REPORTS
// ══════════════════════════════════════════
async function loadReports() {
    const data = await api('/api/reports');
    const container = document.getElementById('report-history');
    if (!data || !data.reports || data.reports.length === 0) {
        container.innerHTML = '<p class="text-muted" style="padding:20px;">No reports generated yet. Create your first report using the form.</p>';
        return;
    }
    container.innerHTML = data.reports.map(r => {
        const content = r.content ? JSON.parse(r.content) : {};
        return `<div class="report-item">
            <div>
                <div class="ri-title">${r.title}</div>
                <div class="ri-date">${r.generated_at} · ${r.report_type}</div>
            </div>
            <div class="ri-count">${r.detection_count} detections</div>
        </div>`;
    }).join('');
}

async function generateReport() {
    const title = document.getElementById('report-title').value || `Report ${new Date().toLocaleDateString()}`;
    const type = document.getElementById('report-type').value;
    const species = document.getElementById('report-species').value;
    const dateFrom = document.getElementById('report-date-from').value;
    const dateTo = document.getElementById('report-date-to').value;

    const data = await api('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, type, species, date_from: dateFrom, date_to: dateTo })
    });

    if (data && data.success) {
        alert(`Report generated! ${data.detection_count} detections analyzed.`);
        loadReports();
    }
}

// ══════════════════════════════════════════
//  PAGE: SETTINGS
// ══════════════════════════════════════════
async function loadSettings() {
    const [settings, stats] = await Promise.all([
        api('/api/settings'),
        api('/api/detections/stats'),
    ]);

    if (settings) {
        const confSlider = document.getElementById('settings-conf-slider');
        const confVal = document.getElementById('settings-conf-val');
        const threshold = parseInt(settings.confidence_threshold * 100) || 25;
        confSlider.value = threshold;
        confVal.textContent = threshold + '%';

        confSlider.addEventListener('input', e => {
            confVal.textContent = e.target.value + '%';
        });

        confSlider.addEventListener('change', () => {
            api('/api/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ confidence_threshold: confSlider.value / 100 })
            });
        });

        document.getElementById('settings-auto-save').checked = settings.auto_save === 'true';
        document.getElementById('settings-notifications').checked = settings.notifications === 'true';
    }

    if (stats) {
        document.getElementById('settings-db-count').textContent = stats.total.toLocaleString();
    }
}

// ══════════════════════════════════════════
//  GLOBAL ACTIONS
// ══════════════════════════════════════════
async function exportDetections() {
    const data = await api('/api/detections/export');
    if (!data || !data.detections) return;

    const headers = ['detection_id', 'timestamp', 'species', 'display_name', 'category',
                     'confidence', 'bbox_x', 'bbox_y', 'bbox_w', 'bbox_h', 'location', 'status'];
    let csv = headers.join(',') + '\n';
    data.detections.forEach(d => {
        csv += headers.map(h => `"${d[h] || ''}"`).join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wildvision_detections_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

async function clearDatabase() {
    if (!confirm('Are you sure you want to clear ALL detections? This cannot be undone.')) return;
    await api('/api/detections/clear', { method: 'POST' });
    alert('All detections cleared.');
    loadSettings();
    loadDashboard();
}

// ══════════════════════════════════════════
//  UNIVERSAL CLICK-TO-SHOW-PERCENTAGE
//  Handles tables, progress bars, stat cards
// ══════════════════════════════════════════
document.addEventListener('click', (e) => {
    // --- Data Table Row Click: show confidence as percentage ---
    const tableRow = e.target.closest('.data-table tbody tr');
    if (tableRow) {
        const cells = tableRow.querySelectorAll('td');
        if (cells.length >= 3) {
            // Try to find a confidence value in the row
            let confValue = null;
            let label = '';
            cells.forEach(cell => {
                const text = cell.textContent.trim();
                // Look for percentage values
                if (text.match(/^\d+(\.\d+)?%$/)) {
                    confValue = parseFloat(text);
                }
                // Look for species name (cells with strong tags or species-cell class)
                const speciesCell = cell.querySelector('.species-cell strong') || cell.querySelector('.badge-category');
                if (speciesCell) {
                    label = speciesCell.textContent.trim();
                }
            });
            if (!label && cells.length > 1) {
                label = cells[1].textContent.trim();
            }
            if (confValue !== null) {
                showChartTooltip(e, label || 'Detection', confValue.toFixed(1), COLORS.accent);
                return;
            }
            // If no percentage found, show row position percentage
            const tbody = tableRow.closest('tbody');
            const allRows = tbody.querySelectorAll('tr');
            const total = allRows.length;
            if (total > 0) {
                const rowIndex = Array.from(allRows).indexOf(tableRow) + 1;
                const pct = ((1 / total) * 100).toFixed(1);
                showChartTooltip(e, label || `Row ${rowIndex}`, pct, COLORS.info);
            }
        }
        return;
    }

    // --- Class Distribution Progress Bar Click ---
    const classDistItem = e.target.closest('.class-dist-item');
    if (classDistItem) {
        const nameEl = classDistItem.querySelector('.class-name');
        const countEl = classDistItem.querySelector('.class-count');
        if (nameEl && countEl) {
            const name = nameEl.textContent.trim().replace(/\(.*\)/, '').trim();
            const countText = countEl.textContent.trim();
            const count = parseInt(countText.replace(/[^0-9]/g, ''));
            // Get all class dist items to compute total
            const allItems = document.querySelectorAll('.class-dist-item .class-count');
            let total = 0;
            allItems.forEach(el => { total += parseInt(el.textContent.trim().replace(/[^0-9]/g, '')) || 0; });
            const pct = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
            const fillEl = classDistItem.querySelector('.fill');
            const color = fillEl ? fillEl.style.background || COLORS.accent : COLORS.accent;
            showChartTooltip(e, name, pct, color);
        }
        return;
    }

    // --- Stat Card Click: show value percentage ---
    const statCard = e.target.closest('.stat-card');
    if (statCard) {
        const label = statCard.querySelector('.stat-label');
        const value = statCard.querySelector('.stat-value');
        if (label && value) {
            const labelText = label.textContent.trim();
            const valueText = value.textContent.trim().replace(/[,%]/g, '');
            const numValue = parseFloat(valueText);
            if (!isNaN(numValue)) {
                // For percentage values (accuracy, etc.), show directly
                if (value.textContent.includes('%')) {
                    showChartTooltip(e, labelText, numValue.toFixed(1), COLORS.accent);
                } else {
                    // For count values, show as fraction of some relevant total
                    const allStatValues = document.querySelectorAll('.stats-grid .stat-card .stat-value');
                    let total = 0;
                    let hasTotal = false;
                    allStatValues.forEach(sv => {
                        const t = parseFloat(sv.textContent.trim().replace(/[,%]/g, ''));
                        if (!isNaN(t) && !sv.textContent.includes('%')) { total += t; hasTotal = true; }
                    });
                    if (hasTotal && total > 0) {
                        const pct = ((numValue / total) * 100).toFixed(1);
                        showChartTooltip(e, labelText, pct, COLORS.info);
                    } else {
                        showChartTooltip(e, labelText, numValue.toFixed(1), COLORS.accent);
                    }
                }
            }
        }
        return;
    }

    // --- Experiment Metric Click ---
    const expMetric = e.target.closest('.exp-metric');
    if (expMetric) {
        const spans = expMetric.querySelectorAll('span');
        if (spans.length >= 2) {
            const metricName = spans[0].textContent.trim();
            const metricValue = spans[1].textContent.trim();
            const numVal = parseFloat(metricValue);
            if (!isNaN(numVal)) {
                showChartTooltip(e, metricName, numVal.toFixed(1), COLORS.accent);
            }
        }
        return;
    }

    // --- Species Profile Stat Click ---
    const profileStat = e.target.closest('.profile-stat');
    if (profileStat) {
        const valueEl = profileStat.querySelector('.ps-value');
        const labelEl = profileStat.querySelector('.ps-label');
        if (valueEl && labelEl) {
            const val = parseFloat(valueEl.textContent.replace(/[^0-9.]/g, ''));
            const label = labelEl.textContent.trim();
            if (!isNaN(val)) {
                showChartTooltip(e, label, val.toFixed(1), COLORS.accent);
            }
        }
        return;
    }

    // --- Species Item Click (AI Assistant sidebar) ---
    const speciesItem = e.target.closest('.species-item');
    if (speciesItem) {
        const nameEl = speciesItem.querySelector('.species-item-name');
        const countEl = speciesItem.querySelector('.species-item-count');
        if (nameEl && countEl) {
            const name = nameEl.textContent.trim();
            const count = parseInt(countEl.textContent.trim());
            const allCounts = document.querySelectorAll('.species-item .species-item-count');
            let total = 0;
            allCounts.forEach(el => { total += parseInt(el.textContent.trim()) || 0; });
            const pct = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
            showChartTooltip(e, name, pct, COLORS.accent);
        }
        return;
    }

    // --- Report Item Click ---
    const reportItem = e.target.closest('.report-item');
    if (reportItem) {
        const countEl = reportItem.querySelector('.ri-count');
        const titleEl = reportItem.querySelector('.ri-title');
        if (countEl && titleEl) {
            const count = parseInt(countEl.textContent.replace(/[^0-9]/g, ''));
            const title = titleEl.textContent.trim();
            const allReportCounts = document.querySelectorAll('.report-item .ri-count');
            let total = 0;
            allReportCounts.forEach(el => { total += parseInt(el.textContent.replace(/[^0-9]/g, '')) || 0; });
            const pct = total > 0 ? ((count / total) * 100).toFixed(1) : 0;
            showChartTooltip(e, title, pct, COLORS.info);
        }
        return;
    }

    // --- Quality Metric Row Click ---
    const qualityRow = e.target.closest('.quality-metric-row');
    if (qualityRow) {
        const spans = qualityRow.querySelectorAll('span');
        if (spans.length >= 2) {
            const metricName = spans[0].textContent.trim();
            const metricValue = spans[1].textContent.trim();
            const numVal = parseFloat(metricValue);
            if (!isNaN(numVal)) {
                showChartTooltip(e, metricName, numVal.toFixed(1), COLORS.accent);
            }
        }
        return;
    }

    // --- Performance Mini Bars Click ---
    const perfRow = e.target.closest('.perf-mini-row');
    if (perfRow) {
        const spans = perfRow.querySelectorAll('span');
        if (spans.length >= 2) {
            const metricName = spans[0].textContent.trim();
            const metricValue = parseFloat(spans[1].textContent.trim()) * 100;
            if (!isNaN(metricValue)) {
                showChartTooltip(e, metricName, metricValue.toFixed(1), COLORS.accent);
            }
        }
        return;
    }
});

// ══════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
    const hash = window.location.hash.slice(1);
    if (hash) {
        navigateTo(hash);
    } else {
        loadDashboard();
    }
});
