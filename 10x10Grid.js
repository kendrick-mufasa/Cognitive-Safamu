/* stats.js - shared by every grid page. Keep it in the same folder as the grid files. */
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
  const MAX_LIMIT = 240;
  const CHALLENGE_SECS = 200;
  // $ = Shortcut for document.getElementById(id)
  const $ = id => document.getElementById(id); 
  // total = how many cells in the grid (10x10 = 100)
  const total = N * N; 
  // state: "idle" | "countdown" | "playing" | "paused" (controls what buttons can do)
  let state = "idle", next = 1, errors = 0, run = 0, bestRun = 0; 
   // limit = chosen time limit; remaining = seconds left; last = time of last timer tick
  let limit = MAX_LIMIT , remaining = MAX_LIMIT, last = 0, timer = null, cdTimer = null; 
// timer = game interval; cdTimer = 3-2-1 countdown interval

// board = the grid container; --n sets the column count, and the font shrinks as N grows
  const board = $("board");
  board.style.setProperty("--n", N);
  board.style.fontSize = Math.max(0.8, 3.2 - N * 0.22) + "rem";
  // Remember the "Skip countdown" tick between visits (localStorage)
  $("skipCountdown").checked = localStorage.getItem("safamuSkip") === "1";
  $("skipCountdown").addEventListener("change", e =>
    localStorage.setItem("safamuSkip", e.target.checked ? "1" : "0"));

    //  ================================== FUNCTIONS ================================== //

  // shuffle: randomly mixes an array (Fisher-Yates)
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // buildBoard: draws the grid. filled = true shows shuffled numbers, false shows empty cells
  function buildBoard(filled) {
    board.innerHTML = "";
    const nums = filled ? shuffle(Array.from({ length: total }, (_, i) => i + 1)) : new Array(total).fill("");
    nums.forEach(v => {
      const b = document.createElement("button");
      // dataset.v stores the real number, so clicks don't depend on the text shown
      b.type = "button"; b.className = "cell"; b.dataset.v = v; b.textContent = v;
      b.addEventListener("click", () => clickCell(b));
      board.appendChild(b);
    });
  }
// clickCell: runs on every cell click. Ignored unless state is "playing"
  function clickCell(b) {
    if (state !== "playing") return;
    const v = +b.dataset.v;
    if (v === next) {
      // Correct click: add to the streak and keep the best streak
      run++; bestRun = Math.max(bestRun, run);
      // Replace the clicked number with the next unused one (v + total), so the grid never runs out
      const nv = v + total;               // replace with the next unused number
      b.dataset.v = nv; b.textContent = nv;
      next++;
    } else {
      // Wrong click: count the error, break the streak, flash red for 250ms
      errors++; run = 0;
      b.classList.add("wrong");
      setTimeout(() => b.classList.remove("wrong"), 250);
    }
    updateLive();
  }
// updateLive: refreshes Time left, Found, Find next and the progress bar
  function updateLive() {
    $("timeLeft").textContent = Math.max(0, remaining).toFixed(1);
    $("found").textContent = next - 1;
    $("findNext").textContent = next;
    $("bar").style.width = Math.max(0, remaining / limit * 100) + "%";
    // The moment 1-100 are all found, save the time and errors once (used to unlock NEXT LEVEL)
    if (next - 1 >= N * N && timeAt9 === null) { 
      timeAt9 = limit - remaining;
      errorAt9 = errors;

      // GrandMaster: 1-100 found, no mistakes, inside the challenge time
      if (N === MAX_GRID && errors === 0 && limit <= CHALLENGE_SECS && state === "playing") {
        setTimeout(() => finish("win"), 300);
    
        }
    }
  }
// setButtons: enables or disables PLAY / PAUSE / QUIT and the time box depending on state
  function setButtons() {
    $("playBtn").disabled = state === "playing" || state === "paused" || state === "countdown";
    $("pauseBtn").disabled = !(state === "playing" || state === "paused");
    // The pause button reads RESUME while paused
    $("pauseBtn").textContent = state === "paused" ? "RESUME" : "PAUSE";
    $("quitBtn").disabled = state === "idle";
    $("timeLimit").disabled = state !== "idle";
  }

  // play: runs when PLAY is pressed. Resets the counters, then starts the countdown or the game
  function play() {
    // Close any trophy popup left over from the second last round 
    hideTrophy()
    // Read the time box and keep it between 10 and 85 secs (empty box = 40)
    limit = Math.min(MAX_LIMIT, Math.max(10, parseInt($("timeLimit").value) || MAX_LIMIT));
    // Write the corrected value back into the box
    $("timeLimit").value = limit;
    // Reset everything for a new round
    remaining = limit; next = 1; errors = 0; run = 0; bestRun = 0; timeAt9 = null; errorAt9 = null;
    // Hide NEXT LEVEL until the player earns it again
    $("nextLevelBtn").hidden = true;
    // Draw the shuffled numbers and refresh the display
    buildBoard(true); updateLive();
  
    // Countdown first, unless "Skip countdown" is ticked
    if ( !$("skipCountdown").checked) countdown(); else begin();
  }
    // countdown: blurs the grid and shows 3-2-1-GO! before the game starts
  function countdown() {
    state = "countdown"; setButtons();
    // Hide the numbers during the countdown so the player can't read them early
    board.classList.add("blurred");
    const ov = $("countdown"); let n = 3;
    // ov = the big countdown number; n starts at 3
    ov.hidden = false; ov.textContent = n; $("msg").textContent = "Get ready…";
    cdTimer = setInterval(() => {
      // Runs once per second: show 2, 1, then GO!
      n--;
      if (n > 0) ov.textContent = n;
      else if (n === 0) { ov.textContent = "GO!";}
      // After GO!: hide the overlay, unblur the grid and start the game
      else { clearInterval(cdTimer); ov.hidden = true; board.classList.remove("blurred"); begin(); }
    }, 1000);
  }


    // begin: starts the real game and runs the timer every 100ms
  function begin() {
    // last = start time, used to measure real elapsed time
    state = "playing"; last = Date.now(); setButtons();
    $("msg").textContent = "Find the numbers in order. Go!";
    timer = setInterval(() => {
      const now = Date.now();
      // Subtract the real time since the last tick, so the timer stays accurate
       remaining -= (now - last) / 1000; last = now;
       // Time is up: lock at 0, then end the game with reason "time"
      if (remaining <= 0) { remaining = 0; updateLive(); finish("time"); } else updateLive();
    }, 100);
  }

  /* Pause: toggles between playing and pause */
  function pause() {
    // Playing -> paused: stop counting time, blur the grid so the player can't keep searching
    if (state === "playing") { state = "paused"; board.classList.add("blurred"); $("msg").textContent = "Paused."; }
    // Paused -> playing: reset "last" so the paused time isn't subtracted, then unblur
    else if (state === "paused") { state = "playing"; last = Date.now(); board.classList.remove("blurred"); $("msg").textContent = "Go!"; }
    // Update the button label (PAUSE / RESUME)
    setButtons();
  }


    /* Quit: ends the round early. The player goes back to an empty "new player" screen */
  function quit() {
    // Quit during 3-2-1: cancel the countdown, save nothing
    if (state === "countdown") {          // cancelled before starting: nothing saved
      clearInterval(cdTimer);
       $("countdown").hidden = true; ResetToNewPlayer();
       return;
    }
    // Quit while playing or paused: stop the timer and save the session first
  if (state === "playing" || state === "paused") {
    clearInterval(timer);
    // try/finally: the board always resets, even if finish() hits an error
    try {
      finish("quit");   // saves the session to stats
    } finally {
      ResetToNewPlayer();
    }
  }
}

// ResetToNewPlayer: back to the start screen, with an empty grid and zeroed counters
  function ResetToNewPlayer() {
    clearInterval(timer); 
    state = "idle";
    $("nextLevelBtn").hidden = true;
    board.classList.remove("blurred");
    // Empty cells (no numbers) until PLAY is pressed
        buildBoard(false); //empty grid like a fresh page 
        // Reset the timer and all counters
        remaining = limit; next = 1; errors = 0; run = 0; timeAt9 = null; errorAt9 = null;
        updateLive();
        $("msg").textContent = " Press PLAY when you are ready.";
        setButtons();
  }

    // timeAt9 / errorAt9: time and errors at the moment 1-9 are found (decides NEXT LEVEL)
    let timeAt9 = null, errorAt9 = null;
    
    // trophyTimer: handle for the trophy popup's auto-hide timeout
  let trophyTimer = null;
  // showTrophy: shows the trophy popup and blurs the grid behind it
function showTrophy(found) {
  // Message inside the popup
  $("trophyText").textContent = `You found ${found} with no mistakes!`;
  $("trophyPopup").hidden = false;
  board.classList.add("blurred");
  clearTimeout(trophyTimer);
}
     /* HideTrophy: closes the popup and unblurs the grid (called on PLAY and after non-perfect rounds)*/
function hideTrophy() {
  clearTimeout(trophyTimer);
  $("trophyPopup").hidden = true;
  board.classList.remove("blurred");
}




// ========== GRANDMASTER TROPHY (10x10 only) ==========
let confettiTimer = null;

// showGrandTrophy: full-screen blurred popup with confetti
function showGrandTrophy() {
  $("grandOverlay").hidden = false;
  startConfetti();
}

// hideGrandTrophy: closes the popup and stops the confetti
function hideGrandTrophy() {
  $("grandOverlay").hidden = true;
  cancelAnimationFrame(confettiTimer);
}

// startConfetti: draws falling coloured pieces on the canvas
function startConfetti() {
  const c = $("confetti"), ctx = c.getContext("2d");
  c.width = innerWidth; c.height = innerHeight;
  const colors = ["#ffd54a", "#2ecc71", "#ffffff", "#ff6b6b", "#4dabf7"];
  const bits = Array.from({ length: 160 }, () => ({
    x: Math.random() * c.width, y: Math.random() * -c.height,
    s: 6 + Math.random() * 8, v: 2 + Math.random() * 4,
    a: Math.random() * 6, col: colors[Math.floor(Math.random() * colors.length)]
  }));
  (function draw() {
    ctx.clearRect(0, 0, c.width, c.height);
    bits.forEach(b => {
      b.y += b.v; b.a += 0.1;
      if (b.y > c.height) { b.y = -10; b.x = Math.random() * c.width; }
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      ctx.fillStyle = b.col; ctx.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.6);
      ctx.restore();
    });
    confettiTimer = requestAnimationFrame(draw);
  })();
}

$("grandOk").addEventListener("click", hideGrandTrophy);






// finish: ends the round. reason = "time" (time ran out) or "quit" (player pressed QUIT)
  function finish(reason) {
    // Stop the timer and make sure the grid is not blurred
    clearInterval(timer); board.classList.remove("blurred");
    state = "idle";
    // found = how many numbers were found; elapsed = seconds actually played
    const found = next - 1, elapsed = limit - remaining;
    // speed = numbers found per minute (0 if no time passed)
    const speed = elapsed > 0 ? found / elapsed * 60 : 0;
    // Save this session to the Overview stats. quit: true marks a session ended by QUIT
    saveGame({ size: N, found, errors, speed, bestRun, quit: reason === "quit", grandmaster: reason === "win", date: Date.now(), limit, elapsed });
    
    // perfect = no mistakes and at least one number found
   const perfect = errors === 0 && found > 0;

   //GrandMaster rules: 1 - 100 found with no mistakes, inside the challenge time (CHALLENGE_SECS)

  //timerOk = the player's chosen time was within the challenge time
   const timerOk = limit <= CHALLENGE_SECS;   // challenge timer rule
  // earned = timer rule + 1 - 100 found in time + zero errors at 100
const earned = timerOk && timeAt9 !== null && timeAt9 <= CHALLENGE_SECS && errorAt9 === 0;


// GrandMaster trophy on a win; normal trophy for a perfect round when time runs out
if (reason === "win") showGrandTrophy();
else if (perfect && reason === "time") showTrophy(found);
else hideTrophy();

// Show NEXT LEVEL only if earned and this is not the last grid
$("nextLevelBtn").hidden = !(earned && N < MAX_GRID);

// Build the message shown under the grid
let text = reason === "time" ? `Time's up! You found ${found}.`
         : reason === "win"  ? `GrandMaster! You found ${found}.`
         : `You quit with ${found} found.`;
  // Add the result sentence, then one line that tells the player why NEXT LEVEL did or did not unlock
if (perfect) text += " No mistakes!";
if (earned && N < MAX_GRID) text += " Next level unlocked!";
else if (earned) text += " You finished the top level! You are a GrandMaster!";
else if (!timerOk) text += " Set the timer to 190 - 200 secs to unlock the GrandMaster Title.";
else text += " Find 1 - 100 in 200 secs to unlock the GrandMaster Title.";
// show the finished message under the grid
$("msg").textContent = text;
   
     // Reset the buttons (Pay comes back) and refresh the Overview stats
    setButtons(); renderAll();
  }

  /* ==================== STATISTICS ==================== */

  // renderAll: runs after every finished game and when the page loads
  function renderAll() {
    // games = saved sessions for this grid size only (3x3)
    const games = loadGames().filter(g => g.size === N);
    // n = number of games played; set(id, v) = shortcut to write text into an element
    const n = games.length, set = (id, v) => $(id).textContent = v;

    // Overview cards: games played, best score, average speed, accuracy, mistakes, quits
// (the box symbols are just a dash "-" shown when there are no games yet)
    set("ovGames", n);
    set("ovBest", n ? Math.max(...games.map(g => g.found)) : "–");
    set("ovSpeed", n ? (games.reduce((s, g) => s + g.speed, 0) / n).toFixed(1) : "–");
    // Accuracy = average accuracy of all games, as a percentage
    set("ovAcc", n ? (games.reduce((s, g) => s + accuracyOf(g), 0) / n * 100).toFixed(1) + "%" : "–");
    set("ovMistakes", games.reduce((s, g) => s + g.errors, 0));
    // Quits = games ended with the QUIT button
    set("ovQuits", games.filter(g => g.quit).length);


    // founds = list of "numbers found" from every game
    const founds = games.map(g => g.found);
    // mean = average numbers found per game
    const mean = n ? founds.reduce((a, b) => a + b, 0) / n : 0;
    // sd = standard deviation: how much scores vary from game to game
    const sd = n ? Math.sqrt(founds.reduce((s, x) => s + (x - mean) ** 2, 0) / n) : 0;
    // Consistency % = 100 minus the variation. Higher means more steady scores
    set("consistency", n && mean ? Math.round(Math.max(0, 1 - sd / mean) * 100) + "%" : "–");
    // Best streak = most correct clicks in a row in any game
    set("bestStreak", n ? Math.max(...games.map(g => g.bestRun || 0)) : "–");
    // Daily streak = number of days in a row the player has played
    const ds = dailyStreak(loadGames());
    set("dailyStreak", ds + (ds === 1 ? " day" : " days"));
    // Best speed = fastest numbers per minute
    set("bestSpeed", n ? Math.max(...games.map(g => g.speed)).toFixed(1) : "–");

    // Improvement badge: compares the latest game with the 2 before it
    const imp = $("improve");
    // Needs at least 3 games to compare
    if (n >= 3) {
      // prev = average of the 2 games before the latest one
      const prev = (founds[n - 2] + founds[n - 3]) / 2;
      // pct = % change of the latest game vs prev (0 if prev is 0)
      const pct = prev ? (founds[n - 1] / prev - 1) * 100 : 0;
      // Show +/- percent; the badge turns "up" (green) or "down" depending on pct
      imp.textContent = (pct >= 0 ? "+" : "") + pct.toFixed(1) + "%";
      imp.className = "badge " + (pct >= 0 ? "up" : "down");
      set("improveText", "compared with the previous 2 sessions.");
      // Fewer than 3 games: show a dash and ask the player to play more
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


/* 10x10 grid: Final level -  GRANDMASTERMASTER */
startSafamu(10);



// Show the challenge card whenever the Okay button appears
const okBtn = document.getElementById("welcomeOk");
const challenge = document.getElementById("welcomeChallenge");
new MutationObserver(() => { challenge.hidden = okBtn.hidden; })
  .observe(okBtn, { attributes: true, attributeFilter: ["hidden"] });







/* ===== WELCOME MESSAGE (typing effect, first visit only) ===== */
function welcome() {
  const overlay = document.getElementById("welcomeOverlay");
  const textEl  = document.getElementById("welcomeText");
  const okBtn   = document.getElementById("welcomeOk");

                       

  // The message that will be typed out (\n = new line)
  const message =
    "You are welcome to Cognitive Safamu 10x10 Grid!\n" +
    "Here, we train the brain 🧠 cognitivity to Ultimate Cognitive Test.\n\n" +
    "Daily Challenge: Find 1 - 100 in 200secs.";

  const chars = Array.from(message);       // keeps emojis in one piece
  let i = 0;
  overlay.hidden = false;                  // show the blurred overlay
  document.body.style.overflow = "hidden"; // stop page scrolling behind it

  // Add one character every 45 milliseconds (lower number = faster)
  const typer = setInterval(() => {
    textEl.textContent += chars[i++];
    if (i >= chars.length) {
      clearInterval(typer);                // typing finished
      textEl.classList.add("done");        // hide the cursor
      okBtn.hidden = false;                // reveal the Okay button
    }
  }, 45);

  // Okay button: close the overlay and remember this player
  okBtn.addEventListener("click", () => {
    overlay.hidden = true;
    document.body.style.overflow = "";
    try { localStorage.setItem("safamu3x3Welcome", "yes"); } catch (e) {}
  });
}

if (window.loaderDone) {
  welcome();
  }
  else {
    document.addEventListener("loaderDone", welcome);
  }

/* ===== BACK BUTTON: show the loader, then go to the main page ===== */
history.pushState({ page: "3x3" }, "");      // extra history step so we can catch Back

let leaving = false;                          // stops it running twice
window.addEventListener("popstate", () => {
  if (leaving) return;
  leaving = true;

  const loader = document.getElementById("loader");
  const bar    = document.getElementById("loaderBar");
  const pct    = document.getElementById("loaderPct");

  let p = 1;                                  // count 1% to 100%
  loader.hidden = false;
  bar.style.width = p + "%";
  pct.textContent = p + "%";

  const t = setInterval(() => {
    p++;
    bar.style.width = p + "%";
    pct.textContent = p + "%";
    if (p >= 100) {
      clearInterval(t);
      setTimeout(() => { window.location.replace("index.html"); }, 300);
    }
  }, 30);                                     // 30 ms x 100 = about 3 seconds
});