// Creation Vault article dashboard.
// - Gate: the keyword derives an AES key (PBKDF2) that must decrypt vault.json's check phrase;
//   the keyword itself is never stored in the site. The same key decrypts the GitHub token.
// - Storage: on localhost it writes to this folder through scripts/serve.py; on the live site
//   it commits to the GitHub repo, which redeploys GitHub Pages.
// - Articles live in articles/<slug>/ as article.json (editable source) and index.html (the
//   published page), plus images. articles/index.json lists them for the homepage.

const $ = (s, el = document) => el.querySelector(s);
const SITE = "https://www.creationvault.art";
const CHECK = "creation-vault:ok";
const IS_LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
// Loaded only when needed. mammoth reads .docx; html-to-docx writes native .docx (not the
// "altChunk" kind that Google Docs and mammoth can't open).
const LIBS = {
  mammoth: "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js",
  htmlToDocx: "https://cdn.jsdelivr.net/npm/@turbodocx/html-to-docx@1.23.0/dist/html-to-docx.browser.esm.js",
  buffer: "https://cdn.jsdelivr.net/npm/buffer@6.0.3/+esm",
};
const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

let vault = null;
let store = null;
let articles = [];
let current = null; // { originalSlug, date } of the article in the editor; null for a new one
let dirty = false;
let coverSrc = "";

/* ---------- small helpers ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const b64ToBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function bytesToB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const textToB64 = (t) => bytesToB64(new TextEncoder().encode(t));
const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
const fmtDate = (iso) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const rand = () => Math.random().toString(36).slice(2, 8);

function setStatus(msg, kind) {
  const el = $("#status");
  el.textContent = msg || "";
  el.className = "status" + (kind ? " is-" + kind : "");
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Gagal memuat library: " + src));
    document.head.append(s);
  });
}

/* ---------- crypto ---------- */
async function deriveKey(keyword) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(keyword), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: b64ToBytes(vault.kdf.salt), iterations: vault.kdf.iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
}
async function openBox(key, box) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(box.iv) }, key, b64ToBytes(box.ct));
  return new TextDecoder().decode(pt);
}

/* ---------- storage ---------- */
// Local: files in this folder via the dev server. Read-only: the live site's files (no token).
const LocalStore = {
  label: "Mode lokal: tersimpan ke folder project",
  canWrite: true,
  async read(path) {
    const r = await fetch("/" + path, { cache: "no-store" });
    return r.ok ? r.text() : null;
  },
  async list(prefix) {
    const r = await fetch("/__dev/list?prefix=" + encodeURIComponent(prefix));
    return r.ok ? (await r.json()).files : [];
  },
  async commit(changes) {
    const r = await fetch("/__dev/commit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ changes }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) throw new Error(data.error || "Gagal menyimpan ke folder lokal");
  },
};

const ReadOnlyStore = {
  label: "Hanya baca",
  canWrite: false,
  read: LocalStore.read,
  async list() {
    return [];
  },
  async commit() {
    throw new Error("Publikasi belum diaktifkan (token GitHub belum dipasang).");
  },
};

function GitHubStore(token, repo) {
  const base = `https://api.github.com/repos/${repo.owner}/${repo.repo}`;
  const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
  async function api(path, opts = {}, accept = "application/vnd.github+json") {
    const r = await fetch(base + path, {
      ...opts,
      headers: {
        Authorization: "Bearer " + token,
        Accept: accept,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    if (r.status === 404 && accept.includes("raw")) return null;
    if (!r.ok) {
      const detail = await r.json().catch(() => ({}));
      throw new Error(`GitHub ${r.status}: ${detail.message || r.statusText}`);
    }
    return accept.includes("raw") ? r.text() : r.status === 204 ? null : r.json();
  }
  return {
    label: `Live: publish ke ${repo.owner}/${repo.repo}`,
    canWrite: true,
    read: (path) => api(`/contents/${enc(path)}?ref=${repo.branch}`, {}, "application/vnd.github.raw+json"),
    async list(prefix) {
      const t = await api(`/git/trees/${repo.branch}?recursive=1`);
      return t.tree.filter((e) => e.type === "blob" && e.path.startsWith(prefix)).map((e) => e.path);
    },
    // One commit for the whole change set, so Pages rebuilds once.
    async commit(changes, message) {
      const ref = await api(`/git/ref/heads/${repo.branch}`);
      const parent = await api(`/git/commits/${ref.object.sha}`);
      const tree = [];
      for (const c of changes) {
        if (c.delete) {
          tree.push({ path: c.path, mode: "100644", type: "blob", sha: null });
        } else {
          const blob = await api("/git/blobs", { method: "POST", body: JSON.stringify({ content: c.base64, encoding: "base64" }) });
          tree.push({ path: c.path, mode: "100644", type: "blob", sha: blob.sha });
        }
      }
      const newTree = await api("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: parent.tree.sha, tree }) });
      const commit = await api("/git/commits", { method: "POST", body: JSON.stringify({ message, tree: newTree.sha, parents: [ref.object.sha] }) });
      await api(`/git/refs/heads/${repo.branch}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha }) });
    },
  };
}

/* ---------- sanitising article HTML ---------- */
const ALLOWED = {
  P: ["class"], H2: [], H3: [], H4: [], STRONG: [], B: [], EM: [], I: [], U: [], S: [], SUB: [], SUP: [],
  UL: [], OL: [], LI: [], BLOCKQUOTE: [], BR: [], HR: [], FIGURE: [], FIGCAPTION: [],
  TABLE: [], THEAD: [], TBODY: [], TR: [], TH: ["colspan", "rowspan"], TD: ["colspan", "rowspan"],
  A: ["href", "class", "target", "rel"], IMG: ["src", "alt", "width", "height"],
};
const DROP = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "FORM", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "LINK", "META", "SVG", "MATH", "TEMPLATE", "NOSCRIPT"]);
const okHref = (v) => /^(https?:|mailto:|tel:|#|\/)/i.test(v.trim());
const okSrc = (v) => /^(https?:|\/|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(v.trim());

function cleanNode(node) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 8) { child.remove(); continue; }
    if (child.nodeType !== 1) continue;
    let el = child;
    if (DROP.has(el.tagName)) { el.remove(); continue; }
    if (el.tagName === "H1") {
      const h2 = document.createElement("h2");
      h2.append(...el.childNodes);
      el.replaceWith(h2);
      el = h2;
    }
    if (!ALLOWED[el.tagName]) {
      // Unknown wrappers (div, span, font...): keep their content, drop the tag.
      cleanNode(el);
      el.replaceWith(...el.childNodes);
      continue;
    }
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      const v = attr.value;
      const keep =
        ALLOWED[el.tagName].includes(name) &&
        !(name === "href" && !okHref(v)) &&
        !(name === "src" && !okSrc(v)) &&
        !(name === "class" && !["article-btn", "article-btn-row"].includes(v)) &&
        !(name === "target" && v !== "_blank");
      if (!keep) el.removeAttribute(attr.name);
    }
    if (el.tagName === "A") {
      if (el.target === "_blank") el.rel = "noopener";
      else el.removeAttribute("rel");
    }
    cleanNode(el);
  }
}
function cleanHtml(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  cleanNode(doc.body);
  return doc.body.innerHTML.trim();
}

/* ---------- editor ---------- */
const doc = $("#doc");

function lockButtons() {
  doc.querySelectorAll("a.article-btn").forEach((a) => (a.contentEditable = "false"));
}

function setEditor(a) {
  $("#fTitle").value = a.title || "";
  $("#fSlug").value = a.slug || "";
  $("#fSlug").dataset.touched = a.slug ? "1" : "";
  $("#fExcerpt").value = a.excerpt || "";
  $("#fLang").value = a.lang === "en" ? "en" : "id";
  doc.innerHTML = a.html || "";
  lockButtons();
  setCover(a.cover || "");
  $("#viewBtn").hidden = !(current && current.originalSlug);
  dirty = false;
  renderList();
}

function readEditor() {
  return {
    title: $("#fTitle").value.trim(),
    slug: slugify($("#fSlug").value || $("#fTitle").value),
    excerpt: $("#fExcerpt").value.trim(),
    lang: $("#fLang").value,
    cover: coverSrc,
    html: cleanHtml(doc.innerHTML),
  };
}

function setCover(src) {
  coverSrc = src;
  const box = $("#coverPreview");
  box.style.backgroundImage = src ? `url("${src.replace(/"/g, "%22")}")` : "";
  box.classList.toggle("is-empty", !src);
  $("#coverRemove").hidden = !src;
}

function confirmLeave() {
  return !dirty || window.confirm("Ada perubahan yang belum dipublikasikan. Tinggalkan?");
}

function newArticle(prefill = {}) {
  if (!confirmLeave()) return;
  current = null;
  setEditor({ lang: "id", ...prefill });
  if (prefill.html || prefill.title) dirty = true;
  setStatus(prefill.title ? "Draft baru dari file. Periksa lalu publikasikan." : "Artikel baru.");
  $("#fTitle").focus();
}

// Resize big images in the browser so commits stay small (max 1600px wide).
async function shrinkImage(blob) {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, 1600 / bmp.width);
  const keepPng = blob.type === "image/png" && blob.size < 400 * 1024;
  if (scale === 1 && (keepPng || blob.type === "image/jpeg") && blob.size < 600 * 1024) {
    return new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  }
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL(keepPng ? "image/png" : "image/jpeg", 0.85);
}
async function dataUrlFromSrc(src) {
  const r = await fetch(src);
  if (!r.ok) throw new Error("Gambar tidak bisa dibaca: " + src);
  return shrinkImage(await r.blob());
}

/* ---------- article list ---------- */
async function loadList() {
  $("#listMsg").textContent = "Memuat daftar…";
  try {
    const raw = await store.read("articles/index.json");
    articles = raw ? JSON.parse(raw).articles || [] : [];
    $("#listMsg").textContent = articles.length ? `${articles.length} artikel` : "Belum ada artikel.";
  } catch (e) {
    articles = [];
    $("#listMsg").textContent = "Daftar gagal dimuat: " + e.message;
  }
  renderList();
}

function renderList() {
  const ul = $("#list");
  ul.replaceChildren();
  for (const a of articles) {
    const li = document.createElement("li");
    li.className = "item" + (current && current.originalSlug === a.slug ? " is-active" : "");
    const t = document.createElement("p");
    t.className = "item__title";
    t.textContent = a.title;
    const d = document.createElement("p");
    d.className = "item__date";
    d.textContent = fmtDate(a.date) + " · /" + a.slug;
    const actions = document.createElement("div");
    actions.className = "item__actions";
    const mk = (label, fn, cls = "d-btn d-btn--ghost d-btn--sm") => {
      const b = document.createElement("button");
      b.className = cls;
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", fn);
      return b;
    };
    actions.append(
      mk("Edit", () => openArticle(a.slug)),
      mk("Download .docx", () => downloadSaved(a.slug)),
      mk("Hapus", () => removeArticle(a), "d-btn d-btn--danger d-btn--sm")
    );
    if (!store.canWrite) actions.lastChild.disabled = true;
    li.append(t, d, actions);
    ul.append(li);
  }
}

async function fetchArticle(slug) {
  const raw = await store.read(`articles/${slug}/article.json`);
  if (!raw) throw new Error("File artikel tidak ditemukan: " + slug);
  return JSON.parse(raw);
}

async function openArticle(slug) {
  if (!confirmLeave()) return;
  setStatus("Membuka artikel…");
  try {
    const a = await fetchArticle(slug);
    current = { originalSlug: a.slug, date: a.date };
    setEditor(a);
    setStatus("Mengedit: " + a.title);
  } catch (e) {
    setStatus(e.message, "error");
  }
}

/* ---------- published page ---------- */
function renderArticlePage(a) {
  const url = `${SITE}/articles/${a.slug}/`;
  const image = a.cover ? (a.cover.startsWith("http") ? a.cover : SITE + a.cover) : `${SITE}/assets/img/og-banner.png`;
  const id = a.lang === "id";
  const date = new Date(a.date).toLocaleDateString(id ? "id-ID" : "en-US", { day: "numeric", month: "long", year: "numeric" });
  return `<!doctype html>
<html lang="${id ? "id" : "en"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(a.title)} · Creation Vault</title>
  <meta name="description" content="${esc(a.excerpt)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" type="image/svg+xml" href="/assets/img/mark.svg" />
  <meta name="theme-color" content="#ffffff" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Creation Vault" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${esc(a.title)}" />
  <meta property="og:description" content="${esc(a.excerpt)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="article:published_time" content="${esc(a.date)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(a.title)}" />
  <meta name="twitter:description" content="${esc(a.excerpt)}" />
  <meta name="twitter:image" content="${esc(image)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/css/article.css" />
</head>
<body>
  <header class="a-bar">
    <a class="a-brand" href="/" aria-label="Creation Vault, home"><span class="logo-lockup" aria-hidden="true"></span></a>
    <a class="a-link" href="/articles/">${id ? "Semua artikel" : "All articles"}</a>
  </header>
  <main class="a-main">
    <article class="a-article">
      <p class="a-meta"><time datetime="${esc(a.date)}">${esc(date)}</time></p>
      <h1>${esc(a.title)}</h1>
      ${a.cover ? `<img class="a-cover" src="${esc(a.cover)}" alt="" />` : ""}
      <div class="a-body">
${a.html}
      </div>
    </article>
  </main>
  <footer class="a-foot"><a href="/">${id ? "Kembali ke beranda" : "Back to home"}</a></footer>
</body>
</html>
`;
}

/* ---------- publish / delete ---------- */
function extOf(dataUrl) {
  const m = /^data:image\/(png|jpe?g|gif|webp)/i.exec(dataUrl);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
}

async function publish() {
  if (!store.canWrite) return setStatus("Publikasi belum diaktifkan: token GitHub belum dipasang.", "error");
  const a = readEditor();
  if (!a.title) return setStatus("Judul wajib diisi.", "error");
  if (!a.slug) return setStatus("Alamat (slug) tidak valid.", "error");
  if (!a.html) return setStatus("Isi artikel masih kosong.", "error");
  const oldSlug = current && current.originalSlug;
  if (articles.some((x) => x.slug === a.slug && x.slug !== oldSlug)) return setStatus(`Alamat /articles/${a.slug}/ sudah dipakai artikel lain.`, "error");

  const btn = $("#publishBtn");
  btn.disabled = true;
  setStatus("Menyiapkan file…");
  try {
    const dir = `articles/${a.slug}/`;
    const changes = [];
    const keep = new Set([dir + "index.html", dir + "article.json"]);
    const moved = oldSlug && oldSlug !== a.slug;

    // Images: new ones (data URLs) and ones in a renamed folder become files in this folder.
    const parsed = new DOMParser().parseFromString(`<body>${a.html}</body>`, "text/html");
    let n = 0;
    async function place(src, stem) {
      if (src.startsWith(`/${dir}`)) {
        keep.add(src.slice(1));
        return src;
      }
      const isData = src.startsWith("data:");
      const isOld = moved && src.startsWith(`/articles/${oldSlug}/`);
      if (!isData && !isOld) return src; // external link stays as is
      const dataUrl = isData ? src : await dataUrlFromSrc(src);
      const path = `${dir}${stem}-${rand()}-${++n}.${extOf(dataUrl)}`;
      changes.push({ path, base64: dataUrl.split(",")[1] });
      keep.add(path);
      return "/" + path;
    }
    for (const img of parsed.querySelectorAll("img")) img.setAttribute("src", await place(img.getAttribute("src") || "", "img"));
    a.html = parsed.body.innerHTML.trim();
    a.cover = a.cover ? await place(a.cover, "cover") : "";

    const now = new Date().toISOString();
    const article = { ...a, date: (current && current.date) || now, updated: now };
    changes.push({ path: dir + "article.json", base64: textToB64(JSON.stringify(article, null, 2) + "\n") });
    changes.push({ path: dir + "index.html", base64: textToB64(renderArticlePage(article)) });

    // Files no longer used: leftovers in this folder, and the whole old folder after a rename.
    for (const f of await store.list(dir)) if (!keep.has(f)) changes.push({ path: f, delete: true });
    if (moved) for (const f of await store.list(`articles/${oldSlug}/`)) changes.push({ path: f, delete: true });

    const entry = { slug: article.slug, title: article.title, excerpt: article.excerpt, cover: article.cover, lang: article.lang, date: article.date, updated: article.updated };
    const next = articles.filter((x) => x.slug !== a.slug && x.slug !== oldSlug).concat(entry).sort((x, y) => (y.date || "").localeCompare(x.date || ""));
    changes.push({ path: "articles/index.json", base64: textToB64(JSON.stringify({ articles: next }, null, 2) + "\n") });

    setStatus("Mempublikasikan…");
    await store.commit(changes, `${oldSlug ? "Update" : "Publish"} article: ${article.title}`);
    articles = next;
    current = { originalSlug: article.slug, date: article.date };
    setEditor(article);
    $("#listMsg").textContent = `${articles.length} artikel`;
    setStatus(
      IS_LOCAL ? `Tersimpan di folder lokal: /articles/${article.slug}/` : `Terpublikasi. Live di /articles/${article.slug}/ dalam sekitar 1 menit.`,
      "ok"
    );
  } catch (e) {
    setStatus("Gagal: " + e.message, "error");
  } finally {
    btn.disabled = false;
  }
}

function ask(title, text, yes = "Hapus") {
  const dlg = $("#confirmDialog");
  $("#cTitle").textContent = title;
  $("#cText").textContent = text;
  $("#cYes").textContent = yes;
  dlg.showModal();
  return new Promise((r) => dlg.addEventListener("close", () => r(dlg.returnValue === "yes"), { once: true }));
}

async function removeArticle(a) {
  if (!(await ask("Hapus artikel?", `"${a.title}" akan dihapus dari website (/articles/${a.slug}/).`))) return;
  setStatus("Menghapus…");
  try {
    const changes = (await store.list(`articles/${a.slug}/`)).map((path) => ({ path, delete: true }));
    const next = articles.filter((x) => x.slug !== a.slug);
    changes.push({ path: "articles/index.json", base64: textToB64(JSON.stringify({ articles: next }, null, 2) + "\n") });
    await store.commit(changes, `Delete article: ${a.title}`);
    articles = next;
    if (current && current.originalSlug === a.slug) {
      current = null;
      dirty = false;
      setEditor({ lang: "id" });
    }
    renderList();
    $("#listMsg").textContent = articles.length ? `${articles.length} artikel` : "Belum ada artikel.";
    setStatus(`"${a.title}" dihapus.`, "ok");
  } catch (e) {
    setStatus("Gagal menghapus: " + e.message, "error");
  }
}

/* ---------- .docx export / import ---------- */
// Sizes an image for a Word page (about 600 px of text width) so it doesn't spill off the edge.
function fitImage(img, src) {
  return new Promise((resolve) => {
    const probe = new Image();
    probe.onload = () => {
      const w = Math.min(600, probe.naturalWidth || 600);
      img.setAttribute("width", String(w));
      img.setAttribute("height", String(Math.round((w * probe.naturalHeight) / (probe.naturalWidth || 1))));
      resolve();
    };
    probe.onerror = resolve;
    probe.src = src;
  });
}

async function toDocx(a) {
  // The library's browser build still reads Node's `global` and `Buffer`.
  globalThis.global ||= globalThis;
  if (!globalThis.Buffer) {
    const m = await import(LIBS.buffer);
    globalThis.Buffer = m.Buffer || m.default.Buffer;
  }
  const { default: HTMLtoDOCX } = await import(LIBS.htmlToDocx);
  const parsed = new DOMParser().parseFromString(`<body>${a.html}</body>`, "text/html");
  // Word has no buttons: keep them as a link with their label.
  parsed.querySelectorAll("a.article-btn").forEach((btn) => {
    btn.removeAttribute("class");
    btn.textContent = `[ ${btn.textContent} ]`;
  });
  for (const img of parsed.querySelectorAll("img")) {
    let src = img.getAttribute("src") || "";
    if (!src.startsWith("data:")) {
      try { src = await dataUrlFromSrc(src); } catch { img.remove(); continue; }
      img.setAttribute("src", src);
    }
    await fitImage(img, src);
  }
  let cover = "";
  if (a.cover) {
    try {
      const img = parsed.createElement("img");
      img.setAttribute("src", a.cover.startsWith("data:") ? a.cover : await dataUrlFromSrc(a.cover));
      await fitImage(img, img.getAttribute("src"));
      cover = `<p>${img.outerHTML}</p>`;
    } catch {}
  }
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(a.title)}</title></head><body><h1>${esc(a.title)}</h1>${
    a.excerpt ? `<p><i>${esc(a.excerpt)}</i></p>` : ""
  }${cover}${parsed.body.innerHTML}</body></html>`;
  const out = await HTMLtoDOCX(html, null, { title: a.title, creator: "Creation Vault", font: "Calibri", fontSize: 24 });
  const blob = new Blob([out], { type: DOCX_TYPE });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = (a.slug || "artikel") + ".docx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

async function downloadSaved(slug) {
  setStatus("Menyiapkan .docx…");
  try {
    await toDocx(await fetchArticle(slug));
    setStatus("File .docx diunduh.", "ok");
  } catch (e) {
    setStatus("Gagal membuat .docx: " + e.message, "error");
  }
}

async function importFile(file) {
  const name = file.name.replace(/\.(docx?|DOCX?)$/, "");
  setStatus("Membaca " + file.name + "…");
  try {
    let html;
    if (/\.docx$/i.test(file.name)) {
      await loadScript(LIBS.mammoth);
      const result = await window.mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
      html = result.value;
    } else {
      // Old .doc files are binary and can't be read in a browser, unless Word saved them as HTML.
      const text = await file.text();
      if (!/<html[\s>]/i.test(text)) throw new Error("File .doc format lama (Word 97-2003) tidak bisa dibaca di browser. Buka di Word lalu Save As .docx, kemudian upload lagi.");
      html = new DOMParser().parseFromString(text, "text/html").body.innerHTML;
    }
    // First heading becomes the title.
    const parsed = new DOMParser().parseFromString(`<body>${cleanHtml(html)}</body>`, "text/html");
    let title = name;
    const first = parsed.body.querySelector("h2, h3");
    if (first && parsed.body.firstElementChild === first) {
      title = first.textContent.trim() || name;
      first.remove();
    }
    for (const img of parsed.querySelectorAll('img[src^="data:"]')) {
      try { img.setAttribute("src", await dataUrlFromSrc(img.getAttribute("src"))); } catch {}
    }
    // Files downloaded from this dashboard start with the excerpt in italics, then the cover.
    let excerpt = "";
    let cover = "";
    const lead = parsed.body.firstElementChild;
    if (lead && lead.tagName === "P" && lead.children.length === 1 && lead.firstElementChild.tagName === "EM" && lead.textContent.trim() === lead.firstElementChild.textContent.trim()) {
      excerpt = lead.textContent.trim();
      lead.remove();
      const next = parsed.body.firstElementChild;
      if (next && next.tagName === "P" && !next.textContent.trim() && next.querySelectorAll("img").length === 1) {
        cover = next.querySelector("img").getAttribute("src") || "";
        next.remove();
      }
    }
    // Buttons are exported as "[ label ]" links; turn them back into buttons.
    for (const link of parsed.querySelectorAll("a[href]")) {
      const m = link.textContent.trim().match(/^\[\s*(.+?)\s*\]$/);
      if (!m) continue;
      const btn = parsed.createElement("a");
      btn.className = "article-btn";
      btn.href = link.getAttribute("href");
      btn.setAttribute("contenteditable", "false");
      btn.target = "_blank";
      btn.rel = "noopener";
      btn.textContent = m[1];
      const p = link.closest("p");
      if (p && p.textContent.trim() === link.textContent.trim()) {
        p.className = "article-btn-row";
        p.replaceChildren(btn);
      } else {
        link.replaceWith(btn);
      }
    }
    const firstP = parsed.body.querySelector("p:not(.article-btn-row)");
    newArticle({
      title,
      slug: slugify(title),
      excerpt: excerpt || (firstP ? firstP.textContent.trim().slice(0, 200) : ""),
      cover,
      html: parsed.body.innerHTML,
    });
  } catch (e) {
    setStatus("Gagal membaca file: " + e.message, "error");
  }
}

/* ---------- button dialog ---------- */
let editingBtn = null;
let savedRange = null;

function openButtonDialog(existing) {
  editingBtn = existing || null;
  const sel = window.getSelection();
  savedRange = !existing && sel.rangeCount && doc.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
  $("#btnDialogTitle").textContent = existing ? "Edit tombol" : "Tambah tombol";
  $("#bLabel").value = existing ? existing.textContent : "";
  $("#bUrl").value = existing ? existing.getAttribute("href") : "";
  $("#bNewTab").checked = existing ? existing.target === "_blank" : true;
  $("#bRemove").hidden = !existing;
  $("#bMsg").textContent = "";
  $("#btnDialog").showModal();
  $("#bLabel").focus();
}

function saveButton() {
  const label = $("#bLabel").value.trim();
  const url = $("#bUrl").value.trim();
  if (!label) return ($("#bMsg").textContent = "Teks tombol wajib diisi.");
  if (!okHref(url)) return ($("#bMsg").textContent = "Link harus diawali https://, mailto:, tel:, # atau /");
  const a = editingBtn || document.createElement("a");
  a.className = "article-btn";
  a.href = url;
  a.textContent = label;
  a.contentEditable = "false";
  if ($("#bNewTab").checked) {
    a.target = "_blank";
    a.rel = "noopener";
  } else {
    a.removeAttribute("target");
    a.removeAttribute("rel");
  }
  if (!editingBtn) {
    const row = document.createElement("p");
    row.className = "article-btn-row";
    row.append(a);
    const block = savedRange && savedRange.startContainer.nodeType === 1 ? savedRange.startContainer : savedRange && savedRange.startContainer.parentElement;
    const host = block && block.closest && block.closest("#doc > *");
    if (host) host.after(row);
    else doc.append(row);
  }
  dirty = true;
  $("#btnDialog").close();
}

/* ---------- wiring ---------- */
function wireEditor() {
  doc.addEventListener("input", () => (dirty = true));
  ["#fTitle", "#fExcerpt", "#fLang"].forEach((s) => $(s).addEventListener("input", () => (dirty = true)));
  $("#fTitle").addEventListener("input", () => {
    if (!$("#fSlug").dataset.touched) $("#fSlug").value = slugify($("#fTitle").value);
  });
  $("#fSlug").addEventListener("input", () => {
    $("#fSlug").dataset.touched = "1";
    dirty = true;
  });
  $("#fSlug").addEventListener("blur", () => ($("#fSlug").value = slugify($("#fSlug").value)));

  // Pasting from Word or the web keeps structure but not foreign styles or scripts.
  doc.addEventListener("paste", (e) => {
    const html = e.clipboardData.getData("text/html");
    if (!html) return;
    e.preventDefault();
    document.execCommand("insertHTML", false, cleanHtml(html));
  });
  doc.addEventListener("click", (e) => {
    const btn = e.target.closest("a.article-btn");
    if (btn) {
      e.preventDefault();
      openButtonDialog(btn);
    }
  });

  document.querySelector(".toolbar").addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) e.preventDefault(); // keep the text selection
  });
  document.querySelector(".toolbar").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    doc.focus();
    if (b.dataset.cmd) document.execCommand(b.dataset.cmd, false, null);
    if (b.dataset.block) document.execCommand("formatBlock", false, "<" + b.dataset.block + ">");
    if (b.dataset.act === "link") {
      const url = window.prompt("Link tujuan (https://…)", "https://");
      if (url && okHref(url)) document.execCommand("createLink", false, url.trim());
    }
    if (b.dataset.act === "image") $("#imageInput").click();
    if (b.dataset.act === "button") openButtonDialog(null);
    dirty = true;
  });
  $("#imageInput").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    doc.focus();
    document.execCommand("insertImage", false, await shrinkImage(f));
    dirty = true;
  });

  $("#coverBtn").addEventListener("click", () => $("#coverInput").click());
  $("#coverInput").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setCover(await shrinkImage(f));
    dirty = true;
  });
  $("#coverRemove").addEventListener("click", () => {
    setCover("");
    dirty = true;
  });

  $("#btnForm").addEventListener("submit", (e) => {
    e.preventDefault();
    saveButton();
  });
  $("#bCancel").addEventListener("click", () => $("#btnDialog").close());
  $("#bRemove").addEventListener("click", () => {
    if (editingBtn) {
      const row = editingBtn.closest(".article-btn-row");
      (row || editingBtn).remove();
      dirty = true;
    }
    $("#btnDialog").close();
  });

  $("#newBtn").addEventListener("click", () => newArticle());
  $("#uploadBtn").addEventListener("click", () => $("#uploadInput").click());
  $("#uploadInput").addEventListener("change", (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (f) importFile(f);
  });
  $("#dlBtn").addEventListener("click", async () => {
    const a = readEditor();
    if (!a.title && !a.html) return setStatus("Belum ada isi untuk diunduh.", "error");
    setStatus("Menyiapkan .docx…");
    try {
      await toDocx(a);
      setStatus("File .docx diunduh.", "ok");
    } catch (err) {
      setStatus("Gagal membuat .docx: " + err.message, "error");
    }
  });
  $("#viewBtn").addEventListener("click", () => current && window.open(`/articles/${current.originalSlug}/`, "_blank", "noopener"));
  $("#publishBtn").addEventListener("click", publish);
  $("#lockBtn").addEventListener("click", () => {
    if (confirmLeave()) {
      dirty = false;
      location.reload();
    }
  });
  window.addEventListener("beforeunload", (e) => {
    if (dirty) e.preventDefault();
  });
}

async function start(token) {
  if (IS_LOCAL) store = LocalStore;
  else if (token) store = GitHubStore(token, vault.repo);
  else store = ReadOnlyStore;
  $("#mode").textContent = store.label;
  if (!IS_LOCAL && !token) {
    const b = $("#banner");
    b.hidden = false;
    b.textContent = "Publikasi belum aktif: token GitHub belum dipasang. Jalankan encryption/setup-vault.mjs --token di laptop, lalu push.";
    $("#publishBtn").disabled = true;
  }
  $("#gate").hidden = true;
  $("#app").hidden = false;
  wireEditor();
  setEditor({ lang: "id" });
  await loadList();
}

$("#gateForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#gateMsg");
  const btn = $("#gateBtn");
  const keyword = $("#keyword").value;
  if (!keyword) return (msg.textContent = "Masukkan kata kunci.");
  btn.disabled = true;
  msg.className = "gate__msg is-ok";
  msg.textContent = "Memeriksa…";
  try {
    vault = vault || (await (await fetch("vault.json", { cache: "no-store" })).json());
    const key = await deriveKey(keyword);
    let ok = false;
    try { ok = (await openBox(key, vault.check)) === CHECK; } catch { ok = false; }
    if (!ok) {
      msg.className = "gate__msg";
      msg.textContent = "Kata kunci salah.";
      btn.disabled = false;
      $("#keyword").select();
      return;
    }
    const token = vault.token ? await openBox(key, vault.token) : null;
    $("#keyword").value = "";
    await start(token);
  } catch (err) {
    msg.className = "gate__msg";
    msg.textContent = "Tidak bisa membuka dashboard: " + err.message;
    btn.disabled = false;
  }
});
