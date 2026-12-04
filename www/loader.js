(function () {
  const m = location.pathname.match(/(\d+x\d+)Grid/i);
  const label = m ? m[1] : "Game";

  const style = document.createElement("style");
  style.textContent = `
    #pageLoader { position: fixed; inset: 0; z-index: 99999; display: flex;
      align-items: center; justify-content: center;
      background: linear-gradient(135deg, #0b1020, #05060a); }
    .pl-card { text-align: center; font-family: Arial, sans-serif;
      width: min(80vw, 420px); }
    .pl-title { font-size: 28px; font-weight: bold; color: #fff;
      margin-bottom: 20px; }
    .pl-track { height: 18px; background: rgba(255,255,255,.3);
      border-radius: 10px; overflow: hidden; }
    .pl-bar { height: 100%; width: 1%; border-radius: 10px;
      background:
        repeating-linear-gradient(90deg, rgba(255,255,255,.12) 0 2px, transparent 2px 4px),
        linear-gradient(90deg, #4cff00, #ffe600);
      box-shadow: 0 0 14px rgba(200,255,0,.7); }
    .pl-pct { font-size: 22px; font-weight: bold; color: #fff;
      margin-top: 12px; }
  `;
  document.head.appendChild(style);

  // Shows the loader with any title, then runs onFinish at 100%
  function runLoader(titleText, onFinish) {
    const overlay = document.createElement("div");
    overlay.id = "pageLoader";
    overlay.innerHTML = `
      <div class="pl-card">
        <p class="pl-title">${titleText}</p>
        <div class="pl-track"><div class="pl-bar"></div></div>
        <p class="pl-pct">1%</p>
      </div>`;
    document.body.appendChild(overlay);

    const bar = overlay.querySelector(".pl-bar");
    const pct = overlay.querySelector(".pl-pct");
    let p = 1;
    const t = setInterval(() => {
      p++;
      bar.style.width = p + "%";
      pct.textContent = p + "%";
      if (p >= 100) {
        clearInterval(t);
        setTimeout(() => onFinish(overlay), 300);
      }
    }, 30);
  }

  // 1) Loader when the grid page opens
  runLoader(`${label} Safamu Loading...`, overlay => {
    overlay.remove();
    window.loaderDone = true;
    document.dispatchEvent(new Event("loaderDone"));
  });

  // 2) Loader when a link with class "home-link" is clicked
  document.addEventListener("click", e => {
    const link = e.target.closest(".home-link");
    if (!link) return;
    e.preventDefault();
    runLoader("Returning Home", () => {
      window.location.href = link.href;
    });
  });
})();