// ═══════════════════════════════════════════════════════════
//  GOD PREDICTION — Ultimate Wingo Oracle
//  Panel 1: Expert Predictor (Streak/Momentum)
//  Panel 2: AI Predictor (Freq/Alternation/Due)
//  Panel 3: God Oracle (Consensus of Both)
// ═══════════════════════════════════════════════════════════

const API_URL = 'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json';
const FETCH_INTERVAL = 3500;
const WINDOW = 30;
const STORAGE_KEY = 'god_prediction_records_v1';

// ── State ──
let latestIssue = '';
let fullHistory = [];
let lastPredP1 = null, lastPredP2 = null, lastPredGod = null;
let scoresP1 = {w:0,l:0}, scoresP2 = {w:0,l:0}, scoresGod = {w:0,l:0};
let records = loadRec();

const $ = id => document.getElementById(id);

// ── Helpers ──
function getSize(n) { return parseInt(n) <= 4 ? 'Small' : 'Big'; }
function getPrimaryColor(c) {
    if (c==='red,violet'||c==='violet,red') return 'red+violet';
    if (c==='green,violet'||c==='violet,green') return 'green+violet';
    if (c.includes('green')) return 'green';
    if (c.includes('red')) return 'red';
    return 'violet';
}
const NUM_COLOR = {0:'red+violet',1:'green',2:'red',3:'green',4:'red',5:'green+violet',6:'red',7:'green',8:'red',9:'green'};

function loadRec() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { return []; } }
function saveRec() { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }

// ── Timer ──
function updateTimer() {
    const left = 60 - new Date().getSeconds();
    const el = $('global-timer');
    el.textContent = `00:${left < 10 ? '0'+left : left}`;
    el.classList.toggle('urgent', left <= 10);
}
setInterval(updateTimer, 500);
updateTimer();

// ═══════════════════════════════════════════════════════════
//  ENGINE A — Expert Predictor (Streak + Momentum + Gap)
// ═══════════════════════════════════════════════════════════
function engineA(history) {
    const data = history.slice(0, WINDOW);
    const items = data.map(d => ({
        number: parseInt(d.number), size: getSize(d.number), color: getPrimaryColor(d.color)
    }));

    // Streak analysis
    let cStreak = 1, sStreak = 1;
    const base = items[0].color.includes('red') ? 'red' : 'green';
    for (let i=1;i<items.length;i++) { if ((items[i].color.includes('red')?'red':'green')===base) cStreak++; else break; }
    for (let i=1;i<items.length;i++) { if (items[i].size===items[0].size) sStreak++; else break; }

    // Momentum (weighted recent)
    let wRed=0, wGreen=0, wBig=0, wSmall=0;
    items.slice(0,15).forEach((it,i) => {
        const w = 15-i;
        if (it.color.includes('red')) wRed+=w; else wGreen+=w;
        it.size==='Big' ? wBig+=w : wSmall+=w;
    });

    // Gap analysis
    const gapMap = {};
    items.forEach((it,i) => { if (!gapMap[it.number]) gapMap[it.number]=i; });
    const hotNums = Object.entries(gapMap).sort((a,b)=>b[1]-a[1]).slice(0,3).map(e=>parseInt(e[0]));

    // Color decision
    let predColor, colorConf, colorReason;
    if (cStreak >= 4) {
        predColor = base==='red' ? 'Red' : 'Green';
        colorConf = Math.min(55+cStreak*6, 85);
        colorReason = `${cStreak}x ${predColor} streak — riding momentum`;
    } else if (cStreak >= 2) {
        predColor = base==='red' ? 'Green' : 'Red';
        colorConf = 60;
        colorReason = `${cStreak}x ${base} — mean reversion to ${predColor}`;
    } else {
        predColor = wRed >= wGreen ? 'Red' : 'Green';
        colorConf = 52 + Math.round(Math.abs(wRed-wGreen)/120*30);
        colorReason = `Momentum Red ${wRed} vs Green ${wGreen} → ${predColor}`;
    }

    // Size
    let predSize, sizeConf;
    if (sStreak >= 4) { predSize = items[0].size; sizeConf = Math.min(55+sStreak*5,82); }
    else if (sStreak >= 2) { predSize = items[0].size==='Big'?'Small':'Big'; sizeConf = 60; }
    else { predSize = wBig>=wSmall?'Big':'Small'; sizeConf = 52; }

    // Numbers
    const predNums = hotNums.filter(n => getSize(n)===predSize).slice(0,2);
    if (predNums.length<2) { for (let n=0;n<10;n++) { if (predNums.length>=2) break; if (getSize(n)===predSize && !predNums.includes(n)) predNums.push(n); } }
    const numConf = 55;
    const confidence = Math.min(Math.round((colorConf+sizeConf+numConf)/3), 85);

    return { color:predColor, size:predSize, numbers:predNums, confidence, reason:colorReason };
}

// ═══════════════════════════════════════════════════════════
//  ENGINE B — AI Predictor (Freq + Alternation + Due)
// ═══════════════════════════════════════════════════════════
function engineB(history) {
    const data = history.slice(0, WINDOW);
    const items = data.map(d => ({
        number: parseInt(d.number), size: getSize(d.number), color: getPrimaryColor(d.color)
    }));

    const freq = {}, sizeFreq = {Big:0,Small:0}, numFreq = Array(10).fill(0);
    items.forEach(it => { freq[it.color]=(freq[it.color]||0)+1; sizeFreq[it.size]++; numFreq[it.number]++; });
    const eRed = (freq.red||0)+(freq['red+violet']||0)*0.5;
    const eGreen = (freq.green||0)+(freq['green+violet']||0)*0.5;

    // Alternation
    let alt=0;
    for (let i=0;i<Math.min(8,items.length-1);i++) {
        const a = items[i].color.includes('red')?'r':'g';
        const b = items[i+1].color.includes('red')?'r':'g';
        if (a!==b) alt++;
    }
    const isAlt = alt >= 6;

    // Due numbers
    const recent10 = items.slice(0,10).map(x=>x.number);
    const dueNums = [0,1,2,3,4,5,6,7,8,9].filter(n=>!recent10.includes(n));

    // Color
    let predColor, colorConf, colorReason;
    let cStreak = 1;
    const f0 = items[0].color.includes('red') ? 'red' : 'green';
    for (let i=1;i<items.length;i++) { if ((items[i].color.includes('red')?'red':'green')===f0) cStreak++; else break; }

    if (cStreak >= 4) {
        predColor = f0==='red'?'Red':'Green'; colorConf = Math.min(55+cStreak*5,82);
        colorReason = `${cStreak}x ${predColor} streak — continuing`;
    } else if (isAlt) {
        predColor = f0==='red'?'Green':'Red'; colorConf = 72;
        colorReason = `Alternating pattern — flip to ${predColor}`;
    } else if (cStreak >= 2) {
        predColor = f0==='red'?'Green':'Red'; colorConf = 58;
        colorReason = `${cStreak}x ${f0} — reversion to ${predColor}`;
    } else {
        predColor = eRed>=eGreen?'Red':'Green';
        colorConf = 50+Math.round(Math.abs(eRed-eGreen)/data.length*80);
        colorReason = `Freq Red ${Math.round(eRed)} | Green ${Math.round(eGreen)}`;
    }

    // Size
    let predSize, sizeConf;
    let sStreak = 1;
    for (let i=1;i<items.length;i++) { if (items[i].size===items[0].size) sStreak++; else break; }
    if (sStreak>=4) { predSize=items[0].size; sizeConf=Math.min(55+sStreak*5,80); }
    else if (sStreak>=2) { predSize=items[0].size==='Big'?'Small':'Big'; sizeConf=60; }
    else { predSize=sizeFreq.Big>=sizeFreq.Small?'Big':'Small'; sizeConf=52; }

    // Numbers
    const cands = [0,1,2,3,4,5,6,7,8,9].filter(n => NUM_COLOR[n].includes(predColor.toLowerCase()) && getSize(n)===predSize);
    const pool = cands.length>0 ? cands : [0,1,2,3,4,5,6,7,8,9].filter(n=>getSize(n)===predSize);
    const due = pool.filter(n=>dueNums.includes(n));
    let predNums, numConf;
    if (due.length>0) { predNums=due.slice(0,2); numConf=62; }
    else { pool.sort((a,b)=>numFreq[a]-numFreq[b]); predNums=pool.slice(0,2); numConf=50; }
    const numReason = `Due: ${predNums.join(',')}`;

    const confidence = Math.min(Math.round((colorConf+sizeConf+numConf)/3), 85);
    return { color:predColor, size:predSize, numbers:predNums, confidence, reason:colorReason };
}

// ═══════════════════════════════════════════════════════════
//  GOD ENGINE — Consensus of A + B
// ═══════════════════════════════════════════════════════════
function godEngine(predA, predB, history) {
    const colorAgree = predA.color === predB.color;
    const sizeAgree = predA.size === predB.size;

    // Color: if both agree, use it with boosted confidence; else pick higher-confidence engine
    let godColor, godColorConf;
    if (colorAgree) {
        godColor = predA.color;
        godColorConf = Math.min(Math.round((predA.confidence + predB.confidence) / 2) + 8, 92);
    } else {
        godColor = predA.confidence >= predB.confidence ? predA.color : predB.color;
        godColorConf = Math.max(predA.confidence, predB.confidence) - 5;
    }

    // Size: same logic
    let godSize, godSizeConf;
    if (sizeAgree) {
        godSize = predA.size;
        godSizeConf = Math.min(Math.round((predA.confidence + predB.confidence) / 2) + 6, 90);
    } else {
        godSize = predA.confidence >= predB.confidence ? predA.size : predB.size;
        godSizeConf = Math.max(predA.confidence, predB.confidence) - 5;
    }

    // Numbers: merge both, prefer overlapping
    const allNums = [...new Set([...predA.numbers, ...predB.numbers])];
    const overlap = predA.numbers.filter(n => predB.numbers.includes(n));
    let godNums;
    if (overlap.length > 0) { godNums = overlap.slice(0, 2); }
    else { godNums = allNums.filter(n => getSize(n) === godSize).slice(0, 2); }
    if (godNums.length < 2) {
        for (let n = 0; n < 10; n++) { if (godNums.length >= 2) break; if (getSize(n) === godSize && !godNums.includes(n)) godNums.push(n); }
    }

    const agreeCount = (colorAgree ? 1 : 0) + (sizeAgree ? 1 : 0) + (overlap.length > 0 ? 1 : 0);
    const godConf = Math.min(Math.round((godColorConf + godSizeConf) / 2) + agreeCount * 3, 95);

    let agreeStatus, agreeIcon, agreeText;
    if (agreeCount === 3) { agreeStatus = 'full-agree'; agreeIcon = '🔥'; agreeText = 'FULL CONSENSUS — Both engines agree on everything!'; }
    else if (agreeCount >= 1) { agreeStatus = 'partial-agree'; agreeIcon = '⚡'; agreeText = `Partial agreement (${agreeCount}/3 match)`; }
    else { agreeStatus = 'no-agree'; agreeIcon = '⚔️'; agreeText = 'Engines disagree — God picks the stronger signal'; }

    // Build reason
    let reason = '';
    if (colorAgree) reason += `✅ Both say ${godColor}. `;
    else reason += `⚡ A says ${predA.color}, B says ${predB.color} → God picks ${godColor}. `;
    if (sizeAgree) reason += `✅ Both say ${godSize}. `;
    else reason += `⚡ Size split → ${godSize}. `;
    if (overlap.length > 0) reason += `✅ Nums overlap: ${overlap.join(',')}.`;
    else reason += `Merged nums: ${godNums.join(',')}.`;

    return {
        color: godColor, size: godSize, numbers: godNums, confidence: godConf,
        reason, agreeStatus, agreeIcon, agreeText, agreeCount,
        colorAgree, sizeAgree, numsAgree: overlap.length > 0
    };
}

// ═══════════════════════════════════════════════════════════
//  RENDER FUNCTIONS
// ═══════════════════════════════════════════════════════════
function setColorBoxMode(el, color) {
    el.classList.remove('green-mode', 'violet-mode');
    if (color === 'Green') el.classList.add('green-mode');
    else if (color === 'Violet') el.classList.add('violet-mode');
}

function renderPanel(prefix, pred) {
    const colorEl = $(prefix+'-color');
    const sizeEl = $(prefix+'-size');
    const numsEl = $(prefix+'-nums');
    colorEl.textContent = pred.color;
    setColorBoxMode(colorEl, pred.color);
    sizeEl.textContent = pred.size;
    numsEl.textContent = pred.numbers.join(' / ');
    $(prefix+'-conf-bar').style.width = pred.confidence + '%';
    $(prefix+'-conf-text').textContent = `Confidence: ${pred.confidence}%`;
    $(prefix+'-reason-text').textContent = pred.reason;
}

function renderGod(pred) {
    const godColorEl = $('god-color');
    godColorEl.textContent = pred.color;
    godColorEl.style.background = pred.color==='Red'
        ? 'linear-gradient(135deg, #ef4444, #f59e0b)'
        : 'linear-gradient(135deg, #22c55e, #06b6d4)';
    godColorEl.style['-webkit-background-clip'] = 'text';
    godColorEl.style['-webkit-text-fill-color'] = 'transparent';

    $('god-size').textContent = pred.size;
    $('god-nums').textContent = pred.numbers.join(' / ');
    $('god-conf-bar').style.width = pred.confidence + '%';
    $('god-conf-text').textContent = `GOD Confidence: ${pred.confidence}%`;
    $('god-reason').textContent = pred.reason;

    const ab = $('agree-box');
    ab.className = 'agree-box ' + pred.agreeStatus;
    $('agree-icon').textContent = pred.agreeIcon;
    $('agree-text').textContent = pred.agreeText;

    // Engine comparison
    $('ec-color').textContent = pred.colorAgree ? '✅ AGREE' : '⚔️ SPLIT';
    $('ec-color').className = 'ec-val ' + (pred.colorAgree ? 'ec-agree' : 'ec-disagree');
    $('ec-size').textContent = pred.sizeAgree ? '✅ AGREE' : '⚔️ SPLIT';
    $('ec-size').className = 'ec-val ' + (pred.sizeAgree ? 'ec-agree' : 'ec-disagree');
    $('ec-nums').textContent = pred.numsAgree ? '✅ OVERLAP' : '🔀 MERGED';
    $('ec-nums').className = 'ec-val ' + (pred.numsAgree ? 'ec-agree' : 'ec-disagree');
}

function renderInsights(prefix, list) {
    const data = list.slice(0, 20);
    let red=0,green=0,big=0,small=0;
    data.forEach(d => {
        const c = getPrimaryColor(d.color);
        if (c.includes('red')) red++;
        if (c.includes('green')) green++;
        getSize(d.number)==='Big' ? big++ : small++;
    });
    const n = data.length;
    const set = (id, v) => { $(id).style.width = v+'%'; };
    set(prefix+'-bar-red', Math.round(red/n*100));
    set(prefix+'-bar-green', Math.round(green/n*100));
    set(prefix+'-bar-big', Math.round(big/n*100));
    set(prefix+'-bar-small', Math.round(small/n*100));
    $(prefix+'-pct-red').textContent = Math.round(red/n*100)+'%';
    $(prefix+'-pct-green').textContent = Math.round(green/n*100)+'%';
    $(prefix+'-pct-big').textContent = Math.round(big/n*100)+'%';
    $(prefix+'-pct-small').textContent = Math.round(small/n*100)+'%';
}

function renderHistory(prefix, list) {
    const el = $(prefix+'-history');
    el.innerHTML = '';
    list.slice(0,15).forEach(d => {
        const c = getPrimaryColor(d.color);
        const cls = c==='red+violet'?'chip-mix':c==='green+violet'?'chip-violet':`chip-${c}`;
        const chip = document.createElement('div');
        chip.className = `hm-chip ${cls}`;
        chip.innerHTML = `<div class="hm-chip-num">${d.number}</div><div class="hm-chip-size">${getSize(d.number)}</div>`;
        el.appendChild(chip);
    });
}

function renderScores(prefix, sc) {
    const total = sc.w + sc.l;
    const rate = total > 0 ? Math.round(sc.w / total * 100) : 0;
    $(prefix+'-wins').textContent = sc.w;
    $(prefix+'-losses').textContent = sc.l;
    $(prefix+'-rate').textContent = rate + '%';
}

// ═══════════════════════════════════════════════════════════
//  COMPARISON
// ═══════════════════════════════════════════════════════════
function processResults(newest) {
    const actualColor = getPrimaryColor(newest.color);
    const actualSize = getSize(newest.number);
    const actualNum = parseInt(newest.number);

    function checkEngine(pred, scores, prefix) {
        if (!pred || pred.forIssue !== newest.issueNumber) return;
        const colorMatch = actualColor.includes(pred.color.toLowerCase());
        const sizeMatch = actualSize === pred.size;
        const res = (colorMatch && sizeMatch) ? '✅ WIN' : '❌ LOSS';
        if (res.includes('WIN')) scores.w++; else scores.l++;
        const compEl = $(prefix+'-last-comp');
        if (compEl) { compEl.style.display = 'flex'; $(prefix+'-last-verdict').textContent = res; $(prefix+'-last-verdict').className = res.includes('WIN') ? 'verdict-win' : 'verdict-loss'; }
        renderScores(prefix, scores);
        records.push({ ts: Date.now(), issue: newest.issueNumber, engine: prefix, predColor: pred.color, predSize: pred.size, predNums: pred.numbers, actualColor, actualSize, actualNum, result: res });
    }

    checkEngine(lastPredP1, scoresP1, 'p1');
    checkEngine(lastPredP2, scoresP2, 'p2');

    // God check
    if (lastPredGod && lastPredGod.forIssue === newest.issueNumber) {
        const colorMatch = actualColor.includes(lastPredGod.color.toLowerCase());
        const sizeMatch = actualSize === lastPredGod.size;
        const res = (colorMatch && sizeMatch) ? '✅ WIN' : '❌ LOSS';
        if (res.includes('WIN')) scoresGod.w++; else scoresGod.l++;
        renderScores('god', scoresGod);
        const compEl = $('god-last-comp');
        compEl.style.display = 'block';
        $('god-last-verdict').textContent = res;
        $('god-last-verdict').className = 'glr-verdict ' + (res.includes('WIN') ? 'verdict-win' : 'verdict-loss');
        records.push({ ts: Date.now(), issue: newest.issueNumber, engine: 'god', predColor: lastPredGod.color, predSize: lastPredGod.size, predNums: lastPredGod.numbers, actualColor, actualSize, actualNum, result: res });
    }

    saveRec();
    if ($('view-records').style.display !== 'none') renderRecordsTable();
}

// ═══════════════════════════════════════════════════════════
//  FETCH & ORCHESTRATE
// ═══════════════════════════════════════════════════════════
async function fetchAndProcess() {
    try {
        const res = await fetch(`${API_URL}?ts=${Date.now()}`);
        const json = await res.json();
        if (json.code !== 0 || !json.data?.list?.length) throw new Error('API');

        $('live-pill').innerHTML = '<span class="live-dot"></span> LIVE';
        $('live-pill').classList.add('connected');

        const list = json.data.list;
        const newest = list[0];

        if (newest.issueNumber !== latestIssue) {
            const isFirst = latestIssue === '';
            latestIssue = newest.issueNumber;
            fullHistory = list;

            if (!isFirst) processResults(newest);

            const nextIssue = (BigInt(latestIssue) + 1n).toString();
            $('global-issue').textContent = '🎰 Next: #' + nextIssue.slice(-6);

            // Run both engines
            const predA = engineA(list);
            const predB = engineB(list);
            const predGod = godEngine(predA, predB, list);

            // Render
            renderPanel('p1', predA);
            renderPanel('p2', predB);
            renderGod(predGod);
            renderInsights('p1', list);
            renderInsights('p2', list);
            renderHistory('p1', list);
            renderHistory('p2', list);

            // Save predictions
            lastPredP1 = { forIssue: nextIssue, ...predA };
            lastPredP2 = { forIssue: nextIssue, ...predB };
            lastPredGod = { forIssue: nextIssue, ...predGod };
        }
    } catch (e) {
        $('live-pill').innerHTML = '<span class="live-dot"></span> OFFLINE';
        $('live-pill').classList.remove('connected');
        console.error(e);
    }
}

// ═══════════════════════════════════════════════════════════
//  TAB SWITCHING
// ═══════════════════════════════════════════════════════════
let currentRecTab = 'all';

function switchMainTab(tab) {
    $('tab-dashboard').classList.toggle('active', tab === 'dashboard');
    $('tab-records').classList.toggle('active', tab === 'records');
    $('view-dashboard').style.display = tab === 'dashboard' ? 'grid' : 'none';
    $('view-records').style.display = tab === 'records' ? 'block' : 'none';
    if (tab === 'records') renderRecordsTable();
}

function switchRecTab(tab) {
    currentRecTab = tab;
    ['all', 'p1', 'p2', 'god'].forEach(t => {
        $('rtab-' + t).classList.toggle('active', t === tab);
    });
    renderRecordsTable();
}

function getEngineLabel(eng) {
    if (eng === 'p1') return '<span class="tb tb-engA">⚡ Engine A</span>';
    if (eng === 'p2') return '<span class="tb tb-engB">🤖 Engine B</span>';
    return '<span class="tb tb-engGod">👑 God</span>';
}

function getColorBadge(color) {
    const c = color.toLowerCase();
    if (c.includes('red') && c.includes('violet')) return '<span class="tb tb-mix">Red+Violet</span>';
    if (c.includes('green') && c.includes('violet')) return '<span class="tb tb-violet">Green+Violet</span>';
    if (c.includes('red')) return '<span class="tb tb-red">Red</span>';
    if (c.includes('green')) return '<span class="tb tb-green">Green</span>';
    return '<span class="tb tb-violet">Violet</span>';
}

function getSizeBadge(size) {
    return size === 'Big' ? '<span class="tb tb-big">Big</span>' : '<span class="tb tb-small">Small</span>';
}

function renderRecordsTable() {
    const tbody = $('rec-tbody');
    const empty = $('rec-empty');
    const filtered = currentRecTab === 'all' ? [...records] : records.filter(r => r.engine === currentRecTab);
    const sorted = filtered.reverse();

    // Stats
    let w = 0, l = 0;
    let colorWins = 0, sizeWins = 0, numWins = 0;

    sorted.forEach(r => { 
        if (r.result && r.result.includes('WIN')) w++; else l++; 
        
        const colorMatch = r.actualColor && r.predColor && r.actualColor.toLowerCase().includes(r.predColor.toLowerCase());
        const sizeMatch = r.actualSize === r.predSize;
        const numMatch = r.predNums && r.predNums.includes(r.actualNum);

        if (colorMatch) colorWins++;
        if (sizeMatch) sizeWins++;
        if (numMatch) numWins++;
    });
    
    const total = sorted.length;
    const rate = total > 0 ? Math.round(w / total * 100) : 0;
    $('rec-total').textContent = total;
    $('rec-wins').textContent = w;
    $('rec-losses').textContent = l;
    $('rec-rate').textContent = rate + '%';

    const colRate = total > 0 ? Math.round(colorWins / total * 100) : 0;
    const sizeRate = total > 0 ? Math.round(sizeWins / total * 100) : 0;
    const numRate = total > 0 ? Math.round(numWins / total * 100) : 0;

    const elColorRate = $('col-rate-color');
    const elSizeRate = $('col-rate-size');
    const elNumRate = $('col-rate-num');
    
    if (elColorRate) elColorRate.textContent = colRate + '%';
    if (elSizeRate) elSizeRate.textContent = sizeRate + '%';
    if (elNumRate) elNumRate.textContent = numRate + '%';

    tbody.innerHTML = '';
    if (sorted.length === 0) { empty.style.display = 'block'; return; }
    empty.style.display = 'none';

    sorted.forEach((r, i) => {
        const tr = document.createElement('tr');
        if (i === 0) tr.classList.add('new-record');
        
        const colorMatch = r.actualColor && r.predColor && r.actualColor.toLowerCase().includes(r.predColor.toLowerCase());
        const sizeMatch = r.actualSize === r.predSize;
        const numMatch = r.predNums && r.predNums.includes(r.actualNum);

        const colorBadge = colorMatch ? '<span class="tb tb-win">✅ WIN</span>' : '<span class="tb tb-loss">❌ LOSS</span>';
        const sizeBadge = sizeMatch ? '<span class="tb tb-win">✅ WIN</span>' : '<span class="tb tb-loss">❌ LOSS</span>';
        const numBadge = numMatch ? '<span class="tb tb-win">✅ WIN</span>' : '<span class="tb tb-loss">❌ LOSS</span>';

        tr.innerHTML = `
            <td>${sorted.length - i}</td>
            <td>…${r.issue ? r.issue.slice(-6) : '--'}</td>
            <td>${getEngineLabel(r.engine)}</td>
            <td>${getColorBadge(r.predColor)}</td>
            <td>${getSizeBadge(r.predSize)}</td>
            <td><span class="tb tb-num">${r.predNums ? r.predNums.join(' / ') : '--'}</span></td>
            <td>${getColorBadge(r.actualColor)}</td>
            <td>${getSizeBadge(r.actualSize)}</td>
            <td><span class="tb tb-num">${r.actualNum}</span></td>
            <td>${colorBadge}</td>
            <td>${sizeBadge}</td>
            <td>${numBadge}</td>`;
        tbody.appendChild(tr);
    });
}

function clearAllRecords() {
    if (!confirm('Clear ALL stored records? This cannot be undone.')) return;
    records = [];
    scoresP1 = {w:0,l:0}; scoresP2 = {w:0,l:0}; scoresGod = {w:0,l:0};
    saveRec();
    renderScores('p1', scoresP1);
    renderScores('p2', scoresP2);
    renderScores('god', scoresGod);
    renderRecordsTable();
}

// ── Restore scores from records ──
(function restore() {
    records.forEach(r => {
        const isWin = r.result && r.result.includes('WIN');
        if (r.engine === 'p1') { isWin ? scoresP1.w++ : scoresP1.l++; }
        else if (r.engine === 'p2') { isWin ? scoresP2.w++ : scoresP2.l++; }
        else if (r.engine === 'god') { isWin ? scoresGod.w++ : scoresGod.l++; }
    });
    renderScores('p1', scoresP1);
    renderScores('p2', scoresP2);
    renderScores('god', scoresGod);
})();

fetchAndProcess();
setInterval(fetchAndProcess, FETCH_INTERVAL);

