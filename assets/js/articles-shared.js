// Shared by the homepage carousel and the /articles/ list: loads the published index and
// builds article cards. Text from the index is inserted with textContent, never as HTML.
(function () {
  "use strict";
  const ROOT = document.currentScript.dataset.root || "/";

  function lang() {
    return document.documentElement.lang === "id" ? "id" : "en";
  }

  function fmtDate(iso, l) {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleDateString(l === "id" ? "id-ID" : "en-US", { day: "numeric", month: "long", year: "numeric" });
  }

  async function load() {
    try {
      const r = await fetch(ROOT + "articles/index.json", { cache: "no-store" });
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data.articles) ? data.articles : [];
    } catch (e) {
      return [];
    }
  }

  function card(a, l) {
    const link = document.createElement("a");
    link.className = "a-card";
    link.href = ROOT + "articles/" + encodeURIComponent(a.slug) + "/";

    const img = document.createElement("div");
    img.className = "a-card__img" + (a.cover ? "" : " a-card__img--empty");
    if (a.cover) img.style.backgroundImage = 'url("' + String(a.cover).replace(/"/g, "%22") + '")';
    img.setAttribute("aria-hidden", "true");

    const body = document.createElement("div");
    body.className = "a-card__body";
    const date = document.createElement("time");
    date.className = "a-card__date";
    date.dateTime = a.date || "";
    date.textContent = fmtDate(a.date, l);
    const title = document.createElement("h3");
    title.className = "a-card__title";
    title.textContent = a.title || "";
    const ex = document.createElement("p");
    ex.className = "a-card__excerpt";
    ex.textContent = a.excerpt || "";
    body.append(date, title, ex);
    link.append(img, body);
    return link;
  }

  // Articles show only in their own language. Entries without one predate the field and are Indonesian.
  function inLang(list, l) {
    return list.filter((a) => (a.lang === "en" ? "en" : "id") === l);
  }

  window.CVArticles = { load, card, fmtDate, lang, inLang };
})();
