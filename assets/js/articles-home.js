// Homepage articles carousel. Shows only articles in the page's language, and shows the section
// and the nav link only when there is at least one.
// Every 5 s it slides one card; after more than two full rounds it reshuffles and shows a
// new random set. Pauses on hover/focus, while the tab is hidden, and under reduced motion.
(function () {
  "use strict";
  const SET_SIZE = 6;
  const STEP_MS = 5000;
  const ROUNDS_BEFORE_SHUFFLE = 2;

  const section = document.getElementById("artikel");
  const nav = document.getElementById("navArticles");
  if (!section || !window.CVArticles) return;
  const track = section.querySelector(".news__track");
  const [prevBtn, nextBtn] = section.querySelectorAll(".news__btn");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let everything = [];
  let all = [];
  let set = [];
  let index = 0;
  let rounds = 0;
  let timer = null;
  let paused = false;

  const shuffle = (a) => {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  };
  const perView = () => parseInt(getComputedStyle(track).getPropertyValue("--per"), 10) || 1;
  const positions = () => Math.max(1, set.length - perView() + 1);

  function render() {
    const l = CVArticles.lang();
    track.replaceChildren(
      ...set.map((a) => {
        const li = document.createElement("li");
        li.append(CVArticles.card(a, l));
        return li;
      })
    );
    move(0);
  }

  function move(i) {
    index = i;
    track.style.transform = `translateX(${(-100 / perView()) * index}%)`;
    const still = positions() <= 1;
    prevBtn.disabled = still;
    nextBtn.disabled = still;
  }

  function newSet() {
    set = shuffle(all).slice(0, SET_SIZE);
    rounds = 0;
    if (reduce) return render();
    track.classList.add("is-swapping");
    setTimeout(() => {
      render();
      track.classList.remove("is-swapping");
    }, 400);
  }

  function step(dir) {
    const n = positions();
    if (n <= 1) return;
    let next = index + dir;
    if (next >= n) {
      next = 0;
      rounds += 1;
      if (rounds > ROUNDS_BEFORE_SHUFFLE) return newSet();
    } else if (next < 0) {
      next = n - 1;
    }
    move(next);
  }

  function schedule() {
    clearInterval(timer);
    if (reduce) return;
    timer = setInterval(() => {
      if (!paused && !document.hidden) step(1);
    }, STEP_MS);
  }

  prevBtn.addEventListener("click", () => { step(-1); schedule(); });
  nextBtn.addEventListener("click", () => { step(1); schedule(); });
  section.addEventListener("mouseenter", () => (paused = true));
  section.addEventListener("mouseleave", () => (paused = false));
  section.addEventListener("focusin", () => (paused = true));
  section.addEventListener("focusout", () => (paused = false));
  window.addEventListener("resize", () => move(Math.min(index, positions() - 1)));
  function useLang() {
    all = CVArticles.inLang(everything, CVArticles.lang());
    const has = all.length > 0;
    section.hidden = !has;
    if (nav) nav.hidden = !has;
    if (!has) return clearInterval(timer);
    set = shuffle(all).slice(0, SET_SIZE);
    rounds = 0;
    render();
    schedule();
  }
  document.addEventListener("cv-lang", useLang);

  CVArticles.load().then((list) => {
    everything = list.filter((a) => a && a.slug && a.title);
    useLang();
  });
})();
