document.addEventListener("DOMContentLoaded", () => {
  const benefits = [


    { title: "Improves Visual Attention",
      text: "Trains your eyes and brain to locate numbers quickly while maintaining concentration on the entire Safamu Grid.",
      img: "Improve Visual.jpeg" },

    { title: "Strengthens Concentration",
      text: "Encourages you to stay focused on a specific task without getting distracted by surrounding information.",
      img: "Strengthen Concentration.jpeg" },

    { title: "Develops Processing Speed",
      text: "Gives your brain practice identifying visual information and responding to it quickly.",
      img: "Develop Processing.jpeg" },

    { title: "Exercises Visual Memory",
      text: "Challenges you to remember number positions pattern as you move through Safamu Grid.",
      img: "Exercises Visual.jpeg" },
     
      {title: "Improves Mental Focus and Concentration",
        text: "Safamu Schulte Table trains the brain to stay focus while searching for numbers. It helps you pay attention and avoid distraction",
        img: "Improve Mental.jpeg",

      },

    { title: "Enhances Visual Scanning Skills",
      text: "Cognitive Safamu helps you practice scanning across rows and columns systematically instead of searching randomly.",
      img: "Enhance Visual.jpeg" },

    { title: "Builds Patience and Persistence",
      text: "Practicing Safamu Schulte Table teaches you to remain calm, keep trying and complete a challenging task without giving up.",
      img: "Build Patience.jpeg",

    }

  ];



const gridsBtn = document.getElementById("gridsBtn");
const gridsMenu = document.getElementById("gridsMenu");



const levelNames = [

  "Beginner", // 3x3
  "Novice", //4x4
  "Apprentice", // 5x5
  "Intermediate", // 6x6
  "Advanced", //7x7
  "Expect", //8x8
  "Master", // 9x9
  "GrandMaster", //10x10
]
// Build the list: 3x3 to 10x10
for (let n = 3; n <= 10; n++) {
  const li = document.createElement("li");
  const a = document.createElement("a");
 a.href = `${n}x${n}Grid.html`;
a.textContent = `${levelNames[n - 3]} - ${n}x${n}`;

// open the level in a new tab
a.target = "_blank";
a.rel = "noopener";

// just close the Grids menu when a level is pressed (the link opens normally)
a.addEventListener("click", () => {
  setMenu(false);
});

  li.appendChild(a);
  gridsMenu.appendChild(li);
}



function setMenu(open) {
  gridsMenu.hidden = !open;
  gridsBtn.setAttribute("aria-expanded", open);
}

gridsBtn.addEventListener("click", e => {
  e.stopPropagation();
  setMenu(gridsMenu.hidden);
});
document.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });










  const gallery = document.getElementById("gallery");
  const track = document.getElementById("track");
  const counter = document.getElementById("counter");
  const badge = document.getElementById("badge");
  const nextBtn = document.getElementById("nextBtn");
  const prevBtn = document.getElementById("prevBtn");

  if (!gallery || !track) return; // stops quietly if the HTML isn't on this page

  let current = 0;
  const pad = (n) => String(n).padStart(2, "0");

  // build the slides from the data
  benefits.forEach((b, i) => {
    const slide = document.createElement("article");
    slide.className = "slide";

    const img = document.createElement("img");
    img.src = b.img;
    img.alt = b.title;

    const box = document.createElement("div");
    box.className = "slide-text";

    const h3 = document.createElement("h3");
    h3.textContent = b.title;

    const p = document.createElement("p");
    p.textContent = b.text;

    box.append(h3, p);
    slide.append(img, box);
    slide.addEventListener("click", () => goTo(i));
    track.appendChild(slide);
  });

  function update() {
    const slides = [...track.children];
    const slideW = slides[0].offsetWidth;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;

    const offset = gallery.clientWidth / 2 - slideW / 2 - current * (slideW + gap);
    track.style.transform = `translateX(${offset}px)`;

    slides.forEach((s, i) => s.classList.toggle("active", i === current));
    counter.textContent = `${pad(current + 1)} / ${pad(benefits.length)}`;
  }

  function goTo(index) {
    current = (index + benefits.length) % benefits.length;
    update();
    if (badge) badge.classList.add("hidden");
  }

  nextBtn.addEventListener("click", () => goTo(current + 1));
  prevBtn.addEventListener("click", () => goTo(current - 1));

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") goTo(current + 1);
    if (e.key === "ArrowLeft") goTo(current - 1);
  });

  let startX = 0;
  gallery.addEventListener("pointerdown", (e) => (startX = e.clientX));
  gallery.addEventListener("pointerup", (e) => {
    const diff = e.clientX - startX;
    if (Math.abs(diff) > 50) goTo(current + (diff < 0 ? 1 : -1));
  });

  window.addEventListener("resize", update);

  // first render without animation
  track.style.transition = "none";
  update();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => (track.style.transition = ""))
  );
});



  document.querySelectorAll(".play-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.preventDefault();
      const n = btn.dataset.grid;
      startLoading(`${n}x${n}Grid.html`, `${n}x${n}`);
    });
  });




(function () {
  const loader = document.getElementById('introLoader');
  const lines = ['introText', 'introBy']
    .map(id => document.getElementById(id))
    .filter(Boolean);
  if (!loader || !lines.length) return;

  let delay = 0;
  lines.forEach(el => {
    const msg = el.textContent.trim();
    el.textContent = '';
    msg.split(' ').forEach((word, i, arr) => {
  const w = document.createElement('span');
  w.className = 'intro-word';
  [...word].forEach(c => {
    const s = document.createElement('span');
    s.className = 'intro-ch';
    s.textContent = c;
    s.style.animationDelay = delay + 'ms';
    w.appendChild(s);
    delay += 60;
  });
  el.appendChild(w);
  if (i < arr.length - 1) {
    el.appendChild(document.createTextNode(' '));
    delay += 60;
  }
});

    el.style.visibility = 'visible';
    delay += 300;                  // short pause before the next line
  });

  document.body.style.overflow = 'hidden';
  setTimeout(() => {
    loader.classList.add('done');
    document.body.style.overflow = '';
    setTimeout(() => loader.remove(), 900);
  }, delay + 2000);
})();