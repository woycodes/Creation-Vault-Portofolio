// /contact/ form: no server, so the message is handed to WhatsApp (submit) or the mail app (second button).
(function () {
  var form = document.getElementById("contactForm");
  if (!form) return;
  var status = document.getElementById("contactStatus");
  var mail = form.dataset.mail;
  var wa = "https://wa.me/6285926517005";
  var fields = ["cName", "cReach", "cService", "cDetail"].map(function (id) { return document.getElementById(id); });

  var text = {
    id: { missing: "Lengkapi kolom yang masih kosong dulu ya.", wa: "WhatsApp dibuka di tab baru. Tinggal tekan kirim di sana.", mail: "Aplikasi email dibuka dengan pesanmu." },
    en: { missing: "Please fill in the empty fields first.", wa: "WhatsApp opened in a new tab. Just press send there.", mail: "Your email app opened with your message." },
  };
  function t(key) { return text[document.documentElement.lang === "en" ? "en" : "id"][key]; }
  function say(msg, isError) {
    status.textContent = msg;
    status.classList.toggle("is-error", !!isError);
  }

  // Service pages link here with ?layanan=<slug> so the right service is already picked.
  var pick = new URLSearchParams(location.search).get("layanan");
  if (pick) {
    var opt = form.querySelector('option[data-slug="' + pick.replace(/[^a-z-]/g, "") + '"]');
    if (opt) opt.selected = true;
  }

  function read() {
    var empty = null;
    fields.forEach(function (el) {
      var bad = !el.value.trim();
      if (bad) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
      if (bad && !empty) empty = el;
    });
    if (empty) {
      say(t("missing"), true);
      empty.focus();
      return null;
    }
    return {
      name: fields[0].value.trim(),
      reach: fields[1].value.trim(),
      service: fields[2].value,
      detail: fields[3].value.trim(),
    };
  }
  function body(m) {
    return "Halo Creation Vault!\n\nNama: " + m.name + "\nKontak: " + m.reach + "\nLayanan: " + m.service + "\n\n" + m.detail;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var m = read();
    if (!m) return;
    var url = wa + "?text=" + encodeURIComponent(body(m));
    var win = window.open(url, "_blank");
    if (win) win.opener = null;
    else location.href = url;
    say(t("wa"));
  });

  document.getElementById("contactMail").addEventListener("click", function () {
    var m = read();
    if (!m) return;
    location.href = "mailto:" + mail + "?subject=" + encodeURIComponent("Proyek baru: " + m.service + " (" + m.name + ")") + "&body=" + encodeURIComponent(body(m));
    say(t("mail"));
  });
})();
