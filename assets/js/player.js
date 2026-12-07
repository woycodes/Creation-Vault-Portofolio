// Demo players (homepage and service pages): pixel EQ panels, track buttons, Before/After
// switch and the now-playing chip. Sound comes from audio.js (window.AudioEngine).
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const Audio = window.AudioEngine;
  if (!Audio || !$(".panel")) return;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Idle EQ motion stays still when the visitor asks for reduced motion.
  const motionPaused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const MSG = {
    id: "Browser ini tidak bisa memutar demo audio. Coba Chrome, Safari, atau Firefox versi terbaru.",
    en: "This browser can't play the audio demo. Try a recent Chrome, Safari or Firefox.",
  };
  const audioError = () => MSG[document.documentElement.lang === "en" ? "en" : "id"];

  // Demo panels: pixel EQ driven by the panel's own track, and by the cursor while idle
  class PixelEQ {
    constructor(panel) {
      this.panel = panel;
      this.c = $(".panel__eq", panel);
      this.ctx = this.c.getContext("2d");
      this.tracks = panel.dataset.tracks.split(" ");
      this.bins = new Float32Array(40);
      this.vals = new Float32Array(80);
      this.peaks = new Float32Array(80);
      this.mx = -1;
      this.visible = false;
      this.idleT = 0;
      new ResizeObserver(() => this.resize()).observe(this.c);
      new IntersectionObserver((es) => (this.visible = es[es.length - 1].isIntersecting)).observe(panel);
      panel.addEventListener("pointermove", (e) => {
        const r = this.c.getBoundingClientRect();
        this.mx = (e.clientX - r.left) / r.width;
      });
      panel.addEventListener("pointerleave", () => (this.mx = -1));
      this.resize();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = this.c.getBoundingClientRect();
      this.w = r.width;
      this.h = r.height;
      this.c.width = Math.round(r.width * dpr);
      this.c.height = Math.round(r.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cell = Math.max(10, Math.min(18, this.w / 36));
      this.cols = Math.min(80, Math.floor(this.w / this.cell));
      this.rows = Math.floor((this.h - 16) / this.cell);
    }
    draw(dt) {
      if (!this.visible || !this.w) return;
      const active = Audio.playing && this.tracks.includes(Audio.preset);
      const live = active && Audio.getBins(this.bins);
      if (!motionPaused) this.idleT += dt;
      const { ctx, cols, rows, cell } = this;
      const gap = Math.max(2, cell * 0.22);
      const ox = (this.w - cols * cell) / 2;
      ctx.clearRect(0, 0, this.w, this.h);

      for (let c = 0; c < cols; c++) {
        const f = c / cols;
        let target;
        if (live) {
          target = this.bins[Math.floor(f * this.bins.length)] * 0.95;
        } else {
          const tt = this.idleT;
          target = 0.24 + 0.07 * Math.sin(tt * 1.3 + c * 0.35) + 0.05 * Math.sin(tt * 2.2 - c * 0.6);
          if (this.mx >= 0) target += 0.45 * Math.exp(-Math.pow((f - this.mx) * 7, 2));
        }
        this.vals[c] += (target - this.vals[c]) * (live ? 0.5 : 0.12);
        this.peaks[c] = Math.max(this.peaks[c] - dt * 0.35, this.vals[c]);

        const filled = Math.round(clamp(this.vals[c], 0, 1) * rows);
        const peak = Math.min(rows - 1, Math.round(clamp(this.peaks[c], 0, 1) * rows));
        const x = ox + c * cell + gap / 2;
        for (let r = 0; r < rows; r++) {
          const y = this.h - 8 - (r + 1) * cell + gap / 2;
          if (r < filled) ctx.fillStyle = `rgba(255,204,170,${active ? 0.55 + (r / rows) * 0.45 : 0.4})`;
          else if (r === peak && peak > 0) ctx.fillStyle = active ? "#ffffff" : "rgba(255,255,255,0.35)";
          else ctx.fillStyle = "rgba(255,255,255,0.045)";
          ctx.fillRect(x, y, cell - gap, cell - gap);
        }
      }
    }
  }
  const eqs = $$(".panel").map((p) => new PixelEQ(p));
  let lastT = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    eqs.forEach((e) => e.draw(dt));
    $$(".track").forEach((tr) => {
      const on = Audio.playing && tr.dataset.play === Audio.preset;
      const p = on ? Audio.progress() : 0;
      const timeEl = $(".track__time", tr);
      $(".track__bar", tr).style.width = p * 100 + "%";
      // Real tracks count down their own length; synth demos count down their 30 s preview.
      const left = on && Audio.remaining() !== null
        ? Audio.remaining()
        : timeEl.dataset.length ? +timeEl.dataset.length : Audio.previewLength * (1 - p);
      const s = Math.ceil(left);
      timeEl.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    });
    requestAnimationFrame(loop);
  })(lastT);

  // Play buttons, error state, now-playing chip
  const panelStatus = (btn, text) => {
    const s = btn.closest(".panel") && $(".panel__status", btn.closest(".panel"));
    if (s) s.textContent = text;
  };
  $$("[data-play]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      panelStatus(btn, "");
      const ok = await Audio.toggle(btn.dataset.play);
      if (ok === false) panelStatus(btn, audioError());
    })
  );
  const now = $("#nowPlaying");
  $(".now__stop", now).addEventListener("click", () => Audio.stop());
  window.addEventListener("cv-audio", ({ detail }) => {
    $$("[data-play]").forEach((b) => {
      const on = detail.playing && b.dataset.play === detail.preset;
      b.classList.toggle("is-playing", on);
      b.setAttribute("aria-pressed", String(on));
    });
    $(".now__title", now).textContent = detail.title || "";
    now.classList.toggle("is-on", detail.playing);
  });

  // Before / After: applies to the track playing in this panel (or the last one played,
  // else the first), switching in place with the same playhead, or starting it.
  $$(".ab__switch").forEach((sw) => {
    const panel = sw.closest(".panel");
    $$("button[data-version]", sw).forEach((b) =>
      b.addEventListener("click", async () => {
        sw.dataset.mode = b.dataset.version;
        $$("button", sw).forEach((x) => {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
        panelStatus(b, "");
        const id = panel.dataset.current || $("[data-play]", panel).dataset.play;
        const ok = await Audio.playFile(id, b.dataset.version);
        if (ok === false) panelStatus(b, audioError());
      })
    );
  });
  window.addEventListener("cv-audio", ({ detail }) => {
    if (!detail.playing) return;
    const btn = $(`.panel [data-play="${detail.preset}"]`);
    if (btn) btn.closest(".panel").dataset.current = detail.preset;
  });

})();
