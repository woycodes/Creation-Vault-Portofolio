// /articles/ list: cards in the chosen language, a language switch, and an empty state that
// points to the other language when only that one has articles.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const COPY = {
    id: { title: "Artikel", home: "Beranda", empty: "Belum ada artikel berbahasa Indonesia.", other: "Lihat artikel bahasa Inggris", doc: "Artikel · Creation Vault" },
    en: { title: "Articles", home: "Home", empty: "No articles in English yet.", other: "See articles in Indonesian", doc: "Articles · Creation Vault" },
  };
  let all = [];

  function render() {
    const l = CVArticles.lang();
    const t = COPY[l];
    $("listTitle").textContent = t.title;
    $("homeLink").textContent = t.home;
    $("langLabel").textContent = l.toUpperCase();
    document.title = t.doc;

    const list = CVArticles.inLang(all, l);
    $("grid").replaceChildren(
      ...list.map((a) => {
        const li = document.createElement("li");
        li.append(CVArticles.card(a, l));
        return li;
      })
    );
    const otherHas = CVArticles.inLang(all, l === "id" ? "en" : "id").length > 0;
    $("empty").hidden = list.length > 0;
    $("emptyText").textContent = t.empty;
    $("otherLang").hidden = !otherHas;
    $("otherLang").textContent = t.other;
  }

  function setLang(l) {
    document.documentElement.lang = l;
    try { localStorage.setItem("cv-lang", l); } catch (e) {}
    render();
  }
  const flip = () => setLang(CVArticles.lang() === "id" ? "en" : "id");
  $("langBtn").addEventListener("click", flip);
  $("otherLang").addEventListener("click", flip);

  render();
  CVArticles.load().then((list) => {
    all = list.filter((a) => a && a.slug && a.title);
    render();
  });
})();
