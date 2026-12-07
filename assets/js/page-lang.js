// Language switch for the static service pages: Indonesian is in the HTML, English in data-en.
// Same rule as the homepage: a saved choice wins, otherwise the head script picked by browser language.
(function () {
  var root = document.documentElement;
  var btn = document.getElementById("langBtn");
  var label = document.getElementById("langLabel");
  function set(lang, remember) {
    document.querySelectorAll("[data-en]").forEach(function (el) {
      if (el.dataset.id === undefined) el.dataset.id = el.innerHTML;
      el.innerHTML = lang === "en" ? el.dataset.en : el.dataset.id;
    });
    root.lang = lang;
    if (label) label.textContent = lang.toUpperCase();
    if (remember) {
      try { localStorage.setItem("cv-lang", lang); } catch (e) {}
    }
  }
  if (btn) btn.addEventListener("click", function () { set(root.lang === "en" ? "id" : "en", true); });
  if ((root.dataset.lang || "en") === "en") set("en");
  root.removeAttribute("data-i18n-pending");
})();
