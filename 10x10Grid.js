const STORE_KEY = "safamuGames";
const MIN_GRID = 3, MAX_GRID = 10;

function loadGames() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
  catch { return []; }
}
function saveAll(games) { localStorage.setItem(STORE_KEY, JSON.stringify(games)); }
function saveGame(game) { const g = loadGames(); g.push(game); saveAll(g); }
function resetGrid(size) { saveAll(loadGames().filter(g => g.size !== size)); }
function accuracyOf(g) { const t = g.found + g.errors; return t ? g.found / t : 0; }

function dailyStreak(games) {
  const days = new Set(games.map(g => new Date(g.date).toDateString()));
  let n = 0; const d = new Date();
  while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* Grid-size breakdown: always lists 3x3 to 10x10, on every page */
function renderBreakdown(currentSize) {
  const body = document.getElementById("breakdownBody");
  if (!body) return;
  const games = loadGames();
  body.innerHTML = "";
  for (let n = MIN_GRID; n <= MAX_GRID; n++) {
    const g = games.filter(x => x.size === n);
    const best = g.length ? Math.max(...g.map(x => x.found)) : "–";
    const acc = g.length ? (g.reduce((s, x) => s + accuracyOf(x), 0) / g.length * 100).toFixed(1) + "%" : "–";
    const tr = document.createElement("tr");
    tr.className = "grid-row" + (n === currentSize ? " current-grid" : "");
    tr.title = `Open ${n}×${n}`;
    tr.innerHTML = `<td>${n}×${n}</td><td>${best}</td><td>${acc}</td><td>${g.length}</td>`;
    tr.addEventListener("click", () => { location.href = `${n}x${n}Grid.html`; });
    body.appendChild(tr);
  }
}

/* engine.js - the game itself. Every NxNGrid.js calls startSafamu(N). */
function startSafamu(N) {
  const $ = id => document.getElementById(id);
  const total = N * N;
  let state = "idle", next = 1, errors = 0, run = 0, bestRun = 0;
  let limit = 60, remaining = 60, last = 0, timer = null, cdTimer = null;

  const board = $("board");
  board.style.setProperty("--n", N);
  board.style.fontSize = Math.max(0.8, 3.2 - N * 0.22) + "rem";
  $("skipCountdown").checked = localStorage.getItem("safamuSkip") === "1";
  $("skipCountdown").addEventListener("change", e =>
    localStorage.setItem("safamuSkip", e.target.checked ? "1" : "0"));

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function buildBoard(filled) {
    board.innerHTML = "";
    const nums = filled ? shuffle(Array.from({ length: total }, (_, i) => i + 1)) : new Array(total).fill("");
    nums.forEach(v => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "cell"; b.dataset.v = v; b.textContent = v;
      b.addEventListener("click", () => clickCell(b));
      board.appendChild(b);
    });
  }

  function clickCell(b) {
    if (state !== "playing") return;
    const v = +b.dataset.v;
    if (v === next) {
      run++; bestRun = Math.max(bestRun, run);
      const nv = v + total;               // replace with the next unused number
      b.dataset.v = nv; b.textContent = nv;
      next++;
    } else {
      errors++; run = 0;
      b.classList.add("wrong");
      setTimeout(() => b.classList.remove("wrong"), 250);
    }
    updateLive();
  }

  function updateLive() {
    $("timeLeft").textContent = Math.max(0, remaining).toFixed(1);
    $("found").textContent = next - 1;
    $("findNext").textContent = next;
    $("bar").style.width = Math.max(0, remaining / limit * 100) + "%";
  }

  function setButtons() {
    $("playBtn").disabled = state === "playing" || state === "paused" || state === "countdown";
    $("pauseBtn").disabled = !(state === "playing" || state === "paused");
    $("pauseBtn").textContent = state === "paused" ? "RESUME" : "PAUSE";
    $("quitBtn").disabled = state === "idle";
    $("timeLimit").disabled = state !== "idle";
  }

  function play() {
    limit = Math.min(600, Math.max(10, parseInt($("timeLimit").value) || 60));
    $("timeLimit").value = limit;
    remaining = limit; next = 1; errors = 0; run = 0; bestRun = 0;
    $("nextLevelBtn").hidden = true;
    buildBoard(true); updateLive();
    const firstTime = loadGames().length === 0;
    if (firstTime && !$("skipCountdown").checked) countdown(); else begin();
  }

  function countdown() {
    state = "countdown"; setButtons();
    board.classList.add("blurred");
    const ov = $("countdown"); let n = 3;
    ov.hidden = false; ov.textContent = n; $("msg").textContent = "Get ready…";
    cdTimer = setInterval(() => {
      n--;
      if (n > 0) ov.textContent = n;
      else { clearInterval(cdTimer); ov.hidden = true; board.classList.remove("blurred"); begin(); }
    }, 1000);
  }

  function begin() {
    state = "playing"; last = Date.now(); setButtons();
    $("msg").textContent = "Find the numbers in order. Go!";
    timer = setInterval(() => {
      const now = Date.now(); remaining -= (now - last) / 1000; last = now;
      if (remaining <= 0) { remaining = 0; updateLive(); finish("time"); } else updateLive();
    }, 100);
  }

  function pause() {
    if (state === "playing") { state = "paused"; board.classList.add("blurred"); $("msg").textContent = "Paused."; }
    else if (state === "paused") { state = "playing"; last = Date.now(); board.classList.remove("blurred"); $("msg").textContent = "Go!"; }
    setButtons();
  }

  function quit() {
    if (state === "countdown") {          // cancelled before starting: nothing saved
      clearInterval(cdTimer); $("countdown").hidden = true; board.classList.remove("blurred");
      state = "idle"; buildBoard(false); $("msg").textContent = "Press PLAY when you are ready."; setButtons(); return;
    }
    if (state === "playing" || state === "paused") finish("quit");
  }
  let trophyTimer = null;
function showTrophy(found) {
  $("trophyText").textContent = `You found ${found} with no mistakes!`;
  $("trophyPopup").hidden = false;
  board.classList.add("blurred");
  clearTimeout(trophyTimer);
  trophyTimer = setTimeout(hideTrophy, 3000);
}
function hideTrophy() {
  clearTimeout(trophyTimer);
  $("trophyPopup").hidden = true;
  board.classList.remove("blurred");
}








  function finish(reason) {
    clearInterval(timer); board.classList.remove("blurred");
    state = "idle";
    const found = next - 1, elapsed = limit - remaining;
    const speed = elapsed > 0 ? found / elapsed * 60 : 0;
    saveGame({ size: N, found, errors, speed, bestRun, quit: reason === "quit", date: Date.now(), limit, elapsed });
    const perfect = errors === 0 && found > 0;
    if (perfect && reason === "time") showTrophy(found);
    let text = reason === "time" ? `Time's up! You found ${found}.` : `You quit with ${found} found.`;
    if (perfect && N < MAX_GRID) { text += " No mistakes – next level unlocked!"; $("nextLevelBtn").hidden = false; }
    else if (perfect) text += " No mistakes – you finished the top level!";
    $("msg").textContent = text;
    setButtons(); renderAll();
  }

  /* ---------- statistics ---------- */
  function renderAll() {
    const games = loadGames().filter(g => g.size === N);
    const n = games.length, set = (id, v) => $(id).textContent = v;
    set("ovGames", n);
    set("ovBest", n ? Math.max(...games.map(g => g.found)) : "–");
    set("ovSpeed", n ? (games.reduce((s, g) => s + g.speed, 0) / n).toFixed(1) : "–");
    set("ovAcc", n ? (games.reduce((s, g) => s + accuracyOf(g), 0) / n * 100).toFixed(1) + "%" : "–");
    set("ovMistakes", games.reduce((s, g) => s + g.errors, 0));
    set("ovQuits", games.filter(g => g.quit).length);

    const founds = games.map(g => g.found);
    const mean = n ? founds.reduce((a, b) => a + b, 0) / n : 0;
    const sd = n ? Math.sqrt(founds.reduce((s, x) => s + (x - mean) ** 2, 0) / n) : 0;
    set("consistency", n && mean ? Math.round(Math.max(0, 1 - sd / mean) * 100) + "%" : "–");
    set("bestStreak", n ? Math.max(...games.map(g => g.bestRun || 0)) : "–");
    const ds = dailyStreak(loadGames());
    set("dailyStreak", ds + (ds === 1 ? " day" : " days"));
    set("bestSpeed", n ? Math.max(...games.map(g => g.speed)).toFixed(1) : "–");

    const imp = $("improve");
    if (n >= 3) {
      const prev = (founds[n - 2] + founds[n - 3]) / 2;
      const pct = prev ? (founds[n - 1] / prev - 1) * 100 : 0;
      imp.textContent = (pct >= 0 ? "+" : "") + pct.toFixed(1) + "%";
      imp.className = "badge " + (pct >= 0 ? "up" : "down");
      set("improveText", "compared with the previous 2 sessions.");
    } else { imp.textContent = "–"; imp.className = "badge"; set("improveText", "Play 3 sessions to see your improvement."); }

    drawGraph(founds.slice(-10));
    renderHistory(games);
    renderBreakdown(N);
  }

  function drawGraph(vals) {
    const c = $("graph"), ctx = c.getContext("2d"), W = c.width, H = c.height, pad = 40;
    ctx.clearRect(0, 0, W, H);
    ctx.font = "16px system-ui"; ctx.fillStyle = "#f3e3a8"; ctx.strokeStyle = "rgba(255,255,255,.3)";
    const max = Math.max(5, ...vals);
    ctx.setLineDash([5, 5]);
    [0, max].forEach(v => { const y = H - pad - (v / max) * (H - 2 * pad); ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - 10, y); ctx.stroke(); ctx.fillText(v, 4, y + 5); });
    ctx.setLineDash([]);
    ctx.fillText("Session", W / 2 - 25, H - 8);
    if (!vals.length) return;
    const pt = i => [pad + (vals.length === 1 ? (W - pad - 10) / 2 : i * (W - pad - 20) / (vals.length - 1)), H - pad - (vals[i] / max) * (H - 2 * pad)];
    ctx.strokeStyle = "#4be0b0"; ctx.lineWidth = 3; ctx.beginPath();
    vals.forEach((_, i) => { const [x, y] = pt(i); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    ctx.fillStyle = "#4be0b0";
    vals.forEach((v, i) => { const [x, y] = pt(i); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); });
  }

  function renderHistory(games) {
    const body = $("historyBody"); body.innerHTML = "";
    const fmt = d => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    for (let i = games.length - 1; i >= Math.max(0, games.length - 10); i--) {
      const g = games[i];
      const trophy = games.slice(0, i).every(p => p.found < g.found) && g.found > 0 ? " 🏆" : "";
      const tr = document.createElement("tr"); tr.className = "hist-row";
      tr.innerHTML = `<td>${fmt(g.date)}</td><td>${g.found}${trophy}</td><td>${g.errors}</td><td>${(accuracyOf(g) * 100).toFixed(1)}%</td><td>${g.speed.toFixed(1)}/min</td>`;
      const det = document.createElement("tr"); det.className = "hist-detail"; det.hidden = true;
      det.innerHTML = `<td colspan="5">${N}×${N} · ${new Date(g.date).toLocaleString("en-GB")} · limit ${g.limit}s, played ${g.elapsed.toFixed(1)}s · best run ${g.bestRun || 0}${g.quit ? " · quit early" : ""}</td>`;
      tr.addEventListener("click", () => { det.hidden = !det.hidden; });
      body.append(tr, det);
    }
  }

  $("playBtn").addEventListener("click", play);
  $("pauseBtn").addEventListener("click", pause);
  $("quitBtn").addEventListener("click", quit);
  $("trophyPopup").addEventListener("click", hideTrophy);
  $("nextLevelBtn").addEventListener("click", () => {
    const m = Math.min(MAX_GRID, N + 1); location.href = `${m}x${m}Grid.html`;
  });
  $("resetBtn").addEventListener("click", () => {
    if (confirm(`Reset all ${N}×${N} statistics?`)) { resetGrid(N); renderAll(); }
  });

  buildBoard(false); updateLive(); setButtons(); renderAll();
}

/* 10x10 grid: Final Level - Master */
startSafamu(10);