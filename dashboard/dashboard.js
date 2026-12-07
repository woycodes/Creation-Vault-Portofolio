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
    ["encrypt", "decrypt"]
  );
}
async function openBox(key, box) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(box.iv) }, key, b64ToBytes(box.ct));
  return new TextDecoder().decode(pt);
}

/* ---------- storage ---------- */
// Local: files in this folder via the dev server. Read-only: the live site's files (no token).
const LocalStore = {
  label: "Lokal",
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
      if (r.status === 401) throw new Error("Token GitHub sudah kedaluwarsa atau dicabut. Buat token baru lalu jalankan setup-vault.mjs --token lagi.");
      if (r.status === 403 && /personal access token/i.test(detail.message || "")) {
        throw new Error(`Token GitHub belum punya izin tulis. Di GitHub buka Settings, Developer settings, Fine-grained tokens, pilih token ini, lalu set Contents ke "Read and write" untuk repo ${repo.repo}.`);
      }
      throw new Error(`GitHub ${r.status}: ${detail.message || r.statusText}`);
    }
    return accept.includes("raw") ? r.text() : r.status === 204 ? null : r.json();
  }
  return {
    label: "Live",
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
  A: ["href", "class", "target", "rel"], IMG: ["src", "alt", "width", "height", "style"],
};
const DROP = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "FORM", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "LINK", "META", "SVG", "MATH", "TEMPLATE", "NOSCRIPT"]);
const okHref = (v) => /^(https?:|mailto:|tel:|#|\/)/i.test(v.trim());
// The only inline style kept: an image's width in percent (set in "Atur gambar").
const imgPct = (v) => {
  const m = /^\s*width:\s*(\d{1,3})%;?\s*$/i.exec(v || "");
  return m && +m[1] >= 10 && +m[1] < 100 ? +m[1] : null;
};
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
        !(name === "target" && v !== "_blank") &&
        !(name === "style" && !imgPct(v));
      if (!keep) el.removeAttribute(attr.name);
    }
    if (el.tagName === "IMG" && el.hasAttribute("style")) el.setAttribute("style", `width: ${imgPct(el.getAttribute("style"))}%`);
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
  renderDrafts();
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

async function newArticle(prefill = {}) {
  await flushEditor();
  current = null;
  draftId = null;
  setSaveState("");
  setEditor({ lang: "id", ...prefill });
  if (prefill.html || prefill.title) markDirty();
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
    const mk = listButton;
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
  await flushEditor();
  setStatus("Membuka artikel…");
  try {
    const a = await fetchArticle(slug);
    current = { originalSlug: a.slug, date: a.date };
    draftId = null;
    setEditor(a);
    setSaveState("");
    const pending = drafts.find((m) => m.baseSlug === a.slug);
    setStatus(pending ? `Mengedit: ${a.title}. Ada draft revisi yang belum terbit untuk artikel ini di daftar Draft.` : "Mengedit: " + a.title);
    collapseListOnPhone();
  } catch (e) {
    setStatus(e.message, "error");
  }
}

/* ---------- drafts ---------- */
// Drafts never go public. On the server (a public repo) they are encrypted with the same key
// the keyword unlocks, and every edit is also kept on this device, so a dropped connection or
// a closed tab loses nothing. Autosave stays on the device; "Simpan draft" sends it to the server.
let cryptoKey = null;
let draftId = null;
let drafts = [];
let remoteIndex = [];
let remoteError = "";
let autosaveTimer = null;

const newDraftId = () => "d" + Date.now().toString(36) + rand();
const hasContent = (d) => Boolean(d.title || d.excerpt || d.cover || (d.html && d.html.replace(/<[^>]+>/g, "").trim()) || /<img/i.test(d.html || ""));
const metaOf = (d) => ({ id: d.id, title: d.title, slug: d.slug, baseSlug: d.baseSlug || null, savedAt: d.savedAt });
const fmtTime = (iso) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function seal(text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cryptoKey, new TextEncoder().encode(text));
  return { iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(ct)) };
}
const unseal = async (box) => JSON.parse(await openBox(cryptoKey, box));

// This device: IndexedDB, because drafts with images outgrow localStorage. Records stay encrypted.
let dbPromise = null;
function idb() {
  dbPromise ||= new Promise((resolve, reject) => {
    const r = indexedDB.open("cv-dashboard", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("drafts", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbPromise;
}
async function idbDo(mode, fn) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", mode);
    const req = fn(tx.objectStore("drafts"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
  });
}
const localGet = (id) => idbDo("readonly", (s) => s.get(id));
const localAll = () => idbDo("readonly", (s) => s.getAll());
const localPut = (rec) => idbDo("readwrite", (s) => s.put(rec));
const localDel = (id) => idbDo("readwrite", (s) => s.delete(id));

function draftFromEditor() {
  return { ...readEditor(), id: draftId, baseSlug: (current && current.originalSlug) || null, baseDate: (current && current.date) || null, savedAt: new Date().toISOString() };
}

async function saveLocal(d, flags = {}) {
  const prev = await localGet(d.id);
  await localPut({ id: d.id, savedAt: d.savedAt, synced: false, pending: Boolean(prev && prev.pending), ...flags, box: await seal(JSON.stringify(d)) });
}

function setSaveState(text) {
  $("#saveState").textContent = text;
}

function markDirty() {
  dirty = true;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(autosave, 1200);
}

// Saves what is in the editor to this device. The snapshot is taken synchronously, so it is
// safe to call right before the editor is replaced.
function autosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  if (!dirty || !cryptoKey) return Promise.resolve();
  const d = draftFromEditor();
  if (!hasContent(d)) return Promise.resolve();
  if (!draftId) draftId = newDraftId();
  d.id = draftId;
  dirty = false;
  return saveLocal(d)
    .then(() => {
      if (draftId === d.id) setSaveState("Tersimpan di perangkat ini · " + fmtTime(d.savedAt));
      return refreshDrafts();
    })
    .catch((e) => {
      dirty = true;
      setSaveState("Gagal menyimpan di perangkat: " + e.message);
    });
}

async function readRemoteIndex() {
  const raw = await store.read("drafts/index.json");
  return raw ? unseal(JSON.parse(raw).box) : [];
}
async function indexChange(list) {
  return { path: "drafts/index.json", base64: textToB64(JSON.stringify({ v: 1, box: await seal(JSON.stringify(list)) }) + "\n") };
}

async function sendDraft(d) {
  const list = (await readRemoteIndex()).filter((m) => m.id !== d.id).concat(metaOf(d));
  // The commit message names only the random id: titles stay private in a public repo.
  await store.commit(
    [{ path: `drafts/${d.id}.json`, base64: textToB64(JSON.stringify(await seal(JSON.stringify(d))) + "\n") }, await indexChange(list)],
    `Save draft ${d.id}`
  );
  remoteIndex = list;
  const rec = await localGet(d.id);
  if (rec && rec.savedAt === d.savedAt) await localPut({ ...rec, synced: true, pending: false });
}

async function saveDraft() {
  clearTimeout(autosaveTimer);
  const d = draftFromEditor();
  if (!hasContent(d)) return setStatus("Draft masih kosong.", "error");
  if (!draftId) draftId = newDraftId();
  d.id = draftId;
  const btn = $("#draftBtn");
  btn.disabled = true;
  setStatus("Menyimpan draft…");
  try {
    await saveLocal(d, { pending: true });
    dirty = false;
    if (!store.canWrite) {
      setSaveState("Tersimpan di perangkat ini · " + fmtTime(d.savedAt));
      setStatus("Draft tersimpan di perangkat ini. Penyimpanan ke server belum aktif (token belum dipasang).", "ok");
      return;
    }
    try {
      await sendDraft(d);
      setSaveState("Tersimpan di server · " + fmtTime(d.savedAt));
      setStatus("Draft tersimpan di server, bisa dibuka dari perangkat lain. Belum tampil di website.", "ok");
    } catch (e) {
      setSaveState("Tersimpan di perangkat ini · " + fmtTime(d.savedAt));
      setStatus(
        navigator.onLine
          ? "Draft aman di perangkat ini, tapi gagal dikirim ke server: " + e.message
          : "Tidak ada internet. Draft aman di perangkat ini dan dikirim otomatis begitu online lagi.",
        "error"
      );
    }
  } catch (e) {
    setStatus("Gagal menyimpan draft: " + e.message, "error");
  } finally {
    btn.disabled = false;
    refreshDrafts();
  }
}

// Sends drafts whose "Simpan draft" didn't reach the server (offline at the time).
async function syncPending() {
  if (!store || !store.canWrite || !cryptoKey || !navigator.onLine) return;
  let sent = 0;
  for (const rec of await localAll()) {
    if (!rec.pending || rec.synced) continue;
    try {
      await sendDraft(await unseal(rec.box));
      sent++;
    } catch {}
  }
  if (sent) {
    setStatus(sent === 1 ? "Draft yang tertunda sudah terkirim ke server." : `${sent} draft yang tertunda sudah terkirim ke server.`, "ok");
    refreshDrafts();
  }
}

async function refreshDrafts({ remote = false } = {}) {
  if (remote) {
    try {
      remoteIndex = await readRemoteIndex();
      remoteError = "";
    } catch (e) {
      remoteError = navigator.onLine ? "Draft di server gagal dimuat." : "Offline: hanya draft di perangkat ini yang tampil.";
    }
  }
  const byId = new Map(remoteIndex.map((m) => [m.id, { ...m, remote: true, local: false, unsent: false }]));
  for (const rec of await localAll().catch(() => [])) {
    let d;
    try { d = await unseal(rec.box); } catch { continue; } // made under an older keyword
    const prev = byId.get(rec.id);
    if (prev && prev.savedAt > d.savedAt) {
      prev.local = true;
      continue;
    }
    byId.set(rec.id, { ...metaOf(d), remote: Boolean(prev), local: true, unsent: !rec.synced });
  }
  drafts = [...byId.values()].sort((a, b) => (b.savedAt || "").localeCompare(a.savedAt || ""));
  renderDrafts();
}

function renderDrafts() {
  const ul = $("#draftList");
  ul.replaceChildren();
  $("#draftCount").textContent = drafts.length ? `(${drafts.length})` : "";
  $("#draftMsg").textContent = remoteError || (drafts.length ? "" : "Belum ada draft. Draft tersimpan otomatis begitu Anda mulai menulis.");
  for (const m of drafts) {
    const li = document.createElement("li");
    li.className = "item item--draft" + (m.id === draftId ? " is-active" : "");
    const t = document.createElement("p");
    t.className = "item__title";
    t.textContent = m.title || "Tanpa judul";
    const d = document.createElement("p");
    d.className = "item__date";
    d.textContent = "Disimpan " + fmtTime(m.savedAt) + (m.baseSlug ? ` · revisi /${m.baseSlug}` : "");
    li.append(t, d);
    if (m.unsent || !m.remote) {
      const s = document.createElement("p");
      s.className = "item__state";
      s.textContent = m.remote ? "Perubahan terbaru belum dikirim ke server" : "Hanya di perangkat ini";
      li.append(s);
    }
    const actions = document.createElement("div");
    actions.className = "item__actions";
    actions.append(listButton("Buka", () => openDraft(m.id)), listButton("Hapus", () => removeDraft(m), "d-btn d-btn--danger d-btn--sm"));
    li.append(actions);
    ul.append(li);
  }
}

async function openDraft(id) {
  if (id === draftId) return collapseListOnPhone();
  await flushEditor();
  setStatus("Membuka draft…");
  try {
    const rec = await localGet(id);
    let d = rec ? await unseal(rec.box) : null;
    const meta = remoteIndex.find((m) => m.id === id);
    if (meta && (!d || meta.savedAt > d.savedAt)) {
      const raw = await store.read(`drafts/${id}.json`);
      if (!raw) throw new Error("File draft tidak ditemukan di server.");
      d = await unseal(JSON.parse(raw));
    }
    if (!d) throw new Error("Draft tidak ditemukan.");
    draftId = id;
    const baseLive = d.baseSlug && articles.some((x) => x.slug === d.baseSlug);
    current = baseLive ? { originalSlug: d.baseSlug, date: d.baseDate } : null;
    setEditor(d);
    setSaveState((meta && meta.savedAt >= d.savedAt ? "Tersimpan di server · " : "Tersimpan di perangkat ini · ") + fmtTime(d.savedAt));
    setStatus("Draft: " + (d.title || "Tanpa judul") + (d.baseSlug ? ` (revisi artikel /${d.baseSlug}/)` : ""));
    collapseListOnPhone();
  } catch (e) {
    setStatus("Draft gagal dibuka: " + e.message, "error");
  }
}

async function removeDraft(m) {
  if (!(await ask("Hapus draft?", `Draft "${m.title || "Tanpa judul"}" akan dihapus dari perangkat ini${m.remote ? " dan dari server" : ""}. Artikel yang sudah terbit tidak ikut terhapus.`))) return;
  try {
    if (m.remote) {
      const list = (await readRemoteIndex()).filter((x) => x.id !== m.id);
      await store.commit([{ path: `drafts/${m.id}.json`, delete: true }, await indexChange(list)], `Delete draft ${m.id}`);
      remoteIndex = list;
    }
    await localDel(m.id);
    if (draftId === m.id) {
      draftId = null;
      setSaveState("");
    }
    setStatus("Draft dihapus.", "ok");
  } catch (e) {
    setStatus("Gagal menghapus draft: " + e.message, "error");
  }
  refreshDrafts();
}

// Changes that go into the publish commit so a published draft disappears from the list.
async function draftCleanupChanges(id) {
  if (!id) return [];
  const list = await readRemoteIndex().catch(() => remoteIndex);
  if (!list.some((m) => m.id === id)) return [];
  return [{ path: `drafts/${id}.json`, delete: true }, await indexChange(list.filter((m) => m.id !== id))];
}

// Before the editor shows something else, keep what's in it as a draft on this device.
async function flushEditor() {
  if (dirty) await autosave();
}

/* ---------- preview ---------- */
function previewArticle() {
  const a = readEditor();
  if (!a.title && !a.html) return setStatus("Belum ada isi untuk dipratinjau.", "error");
  const page = renderArticlePage({ ...a, date: (current && current.date) || new Date().toISOString() })
    .replace("<head>", `<head>\n  <base href="${location.origin}/" />`)
    .replace("<body>", '<body>\n  <p style="margin:0;padding:10px 16px;background:#ffccaa;color:#1d2b53;font:600 14px/1.4 sans-serif;text-align:center">Pratinjau draft. Halaman ini belum terbit.</p>');
  const url = URL.createObjectURL(new Blob([page], { type: "text/html" }));
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---------- list panel ---------- */
const PHONE = window.matchMedia("(max-width: 960px)");

function setListOpen(open, remember = true) {
  const side = $("#side");
  const btn = $("#listToggle");
  side.hidden = !open;
  document.querySelector(".layout").classList.toggle("is-list-hidden", !open);
  btn.setAttribute("aria-expanded", String(open));
  btn.textContent = open ? "Tutup daftar" : "Buka daftar";
  if (remember && !PHONE.matches) {
    try { localStorage.setItem("cv-dash-list", open ? "open" : "closed"); } catch {}
  }
}

function collapseListOnPhone() {
  if (!PHONE.matches) return;
  setListOpen(false, false);
  $(".editor").scrollIntoView({ block: "start" });
}

function listButton(label, fn, cls = "d-btn d-btn--ghost d-btn--sm") {
  const b = document.createElement("button");
  b.className = cls;
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", fn);
  return b;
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
  <link rel="stylesheet" href="/assets/css/article.css?v=20261207e" />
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
  <footer class="a-foot">
    <section class="a-cta">
      <h2>${id ? "Punya proyek? Ayo ngobrol!" : "Got a project? Let's talk!"}</h2>
      <p>${id ? "Ceritakan kebutuhanmu ke tim Creation Vault." : "Tell the Creation Vault team what you need."}</p>
      <a class="article-btn" href="/contact/">${id ? "Hubungi kami" : "Contact us"}</a>
    </section>
    <a href="/">${id ? "Kembali ke beranda" : "Back to home"}</a>
  </footer>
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
    const existing = new Set(await store.list(dir));
    async function place(src, stem) {
      const own = src.startsWith(`/${dir}`);
      if (own && existing.has(src.slice(1))) {
        keep.add(src.slice(1));
        return src;
      }
      const isData = src.startsWith("data:");
      const isOld = moved && src.startsWith(`/articles/${oldSlug}/`);
      if (!isData && !isOld && !own) return src; // external link stays as is
      // A path into this folder whose file is gone (the article was deleted after this text was
      // written) gets uploaded again if the browser can still fetch it; otherwise stop here
      // instead of publishing a page with broken images.
      let dataUrl;
      try {
        dataUrl = isData ? src : await dataUrlFromSrc(src);
      } catch {
        throw new Error(`Gambar ${src.split("/").pop()} sudah tidak ada di server (artikelnya pernah dihapus). Hapus gambar itu dari editor, sisipkan ulang, lalu publikasikan lagi.`);
      }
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
    for (const f of existing) if (!keep.has(f)) changes.push({ path: f, delete: true });
    if (moved) for (const f of await store.list(`articles/${oldSlug}/`)) changes.push({ path: f, delete: true });

    const entry = { slug: article.slug, title: article.title, excerpt: article.excerpt, cover: article.cover, lang: article.lang, date: article.date, updated: article.updated };
    const next = articles.filter((x) => x.slug !== a.slug && x.slug !== oldSlug).concat(entry).sort((x, y) => (y.date || "").localeCompare(x.date || ""));
    changes.push({ path: "articles/index.json", base64: textToB64(JSON.stringify({ articles: next }, null, 2) + "\n") });
    changes.push(await sitemapChange(next));

    const publishedDraft = draftId;
    changes.push(...(await draftCleanupChanges(publishedDraft)));

    setStatus("Mempublikasikan…");
    await store.commit(changes, `${oldSlug ? "Update" : "Publish"} article: ${article.title}`);
    articles = next;
    current = { originalSlug: article.slug, date: article.date };
    if (publishedDraft) {
      await localDel(publishedDraft).catch(() => {});
      remoteIndex = remoteIndex.filter((m) => m.id !== publishedDraft);
      draftId = null;
    }
    setEditor(article);
    setSaveState("");
    refreshDrafts();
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

// sitemap.xml for search engines. The dashboard owns the article entries and the lastmod of
// /articles/; every other entry (homepage, service pages) is kept exactly as it is in the file.
// Rewritten in the same commit whenever the article list changes.
async function sitemapChange(list) {
  const day = (iso) => (iso || new Date().toISOString()).slice(0, 10);
  const url = (loc, mod) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${day(mod)}</lastmod>\n  </url>`;
  const listPage = `${SITE}/articles/`;
  let old = "";
  try { old = (await store.read("sitemap.xml")) || ""; } catch {}
  const oldList = (old.match(new RegExp(`<loc>${listPage}</loc>\\s*<lastmod>([^<]+)</lastmod>`)) || [])[1] || "";
  const kept = (old.match(/  <url>[\s\S]*?<\/url>/g) || []).filter((b) => {
    const loc = (b.match(/<loc>([^<]+)<\/loc>/) || [])[1] || "";
    return !loc.startsWith(listPage);
  });
  if (!kept.length) kept.push(url(`${SITE}/`));
  const newest = list.reduce((m, a) => ((a.updated || a.date || "") > m ? a.updated || a.date : m), "");
  // The list page changes when an article does; keep a later date set by hand for its own markup.
  const listMod = [newest.slice(0, 10), oldList].sort().pop() || undefined;
  const body = [...kept, url(listPage, listMod), ...list.map((a) => url(`${SITE}/articles/${encodeURIComponent(a.slug)}/`, a.updated || a.date))];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body.join("\n")}\n</urlset>\n`;
  return { path: "sitemap.xml", base64: textToB64(xml) };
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
    changes.push(await sitemapChange(next));
    await store.commit(changes, `Delete article: ${a.title}`);
    articles = next;
    if (current && current.originalSlug === a.slug) {
      current = null;
      draftId = null;
      dirty = false;
      setEditor({ lang: "id" });
      setSaveState("");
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
      const w = Math.round(Math.min((600 * (imgPct(img.getAttribute("style")) || 100)) / 100, probe.naturalWidth || 600));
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

// Reads a web page (.html) or an HTML-based .doc: the article part of the page, its title,
// description and cover. Page layouts (cards, stat tiles, eyebrow labels, charts) are turned
// into the blocks the editor knows, so nothing readable is lost. Images are copied in where the
// browser can fetch them; ones that point at files on the uploader's computer can't be reached
// and are counted.
const BLOCKS = "p,div,section,article,header,aside,figure,ul,ol,table,blockquote,h1,h2,h3,h4,h5,h6,img,svg,hr";
const isLeaf = (el) => !el.querySelector(BLOCKS);

// A chart drawn as inline SVG becomes a PNG (the editor and Word can't hold SVG).
function svgToPng(svg) {
  return new Promise((resolve) => {
    const vb = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
    const w = vb[2] || +svg.getAttribute("width") || 800;
    const h = vb[3] || +svg.getAttribute("height") || 450;
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = w * 2;
      c.height = h * 2;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => resolve(null);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  });
}

async function readHtmlFile(text) {
  const d = new DOMParser().parseFromString(text, "text/html");
  const meta = (sel) => (d.querySelector(sel)?.getAttribute("content") || "").trim();
  // A page can hold several <article> cards, so only a lone one counts as the article itself.
  const articles = d.querySelectorAll("article");
  const root = d.querySelector(".a-body") || d.querySelector("main") || (articles.length === 1 ? articles[0] : null) || d.body;
  const h1 = d.querySelector("h1");
  const title = (h1 && h1.textContent.trim()) || d.title.replace(/\s*[·|–-]\s*Creation Vault\s*$/i, "").trim();
  if (h1 && root.contains(h1)) h1.remove();
  // Site chrome around the article is not part of it.
  root.querySelectorAll("nav, footer, form, button, script, style, noscript, link, .a-meta").forEach((e) => e.remove());
  if (root === d.body) root.querySelectorAll(":scope > header").forEach((e) => { if (!e.querySelector("p, figure, img")) e.remove(); });

  // Eyebrow labels: dropped above a heading or in the page header, else a small heading.
  root.querySelectorAll('[class*="kicker"], [class*="eyebrow"]').forEach((k) => {
    const next = k.nextElementSibling;
    if (k.closest("header") || (next && /^H[1-6]$/.test(next.tagName))) k.remove();
    else k.outerHTML = `<h3>${k.innerHTML}</h3>`;
  });

  // Page header: the lead line can be the excerpt, the first picture the cover.
  let deck = "";
  let heroSrc = "";
  const header = root.querySelector("header");
  if (header) {
    const lead = header.querySelector("p");
    if (lead) deck = lead.textContent.trim();
    const fig = header.querySelector("figure, img");
    const img = fig && (fig.tagName === "IMG" ? fig : fig.querySelector("img"));
    if (img) heroSrc = img.getAttribute("src") || "";
  }

  for (const svg of [...root.querySelectorAll("svg")]) {
    const png = svg.querySelector("text, rect, path, circle") ? await svgToPng(svg) : null;
    if (png) svg.outerHTML = `<img src="${png}" alt="${(svg.getAttribute("aria-label") || "").replace(/"/g, "&quot;")}">`;
    else svg.remove();
  }

  // A heading with a badge beside it (<span>#01</span><h3>Name</h3>) becomes one heading.
  root.querySelectorAll("h2, h3, h4").forEach((h) => {
    const box = h.parentElement;
    if (!box || box === root || box.tagName !== "DIV") return;
    const others = [...box.children].filter((c) => c !== h);
    if (!others.length || others.some((c) => !isLeaf(c))) return;
    const label = others.map((c) => c.textContent.trim()).filter(Boolean).join(" ");
    const tag = h.tagName.toLowerCase();
    box.outerHTML = `<${tag}>${label ? label + " " : ""}${h.innerHTML}</${tag}>`;
  });

  // A picture box with a caption line (a chart card) becomes a figure.
  root.querySelectorAll('[class*="caption"]').forEach((cap) => {
    const box = cap.parentElement;
    if (cap.tagName === "FIGCAPTION" || !box || box.tagName !== "DIV" || box.children.length !== 2 || box.querySelectorAll(":scope > img").length !== 1) return;
    box.outerHTML = `<figure>${box.querySelector("img").outerHTML}<figcaption>${cap.innerHTML}</figcaption></figure>`;
  });

  // Stat tiles: a box of short lines becomes one paragraph, the first line in bold.
  [...root.querySelectorAll("div")].reverse().forEach((box) => {
    const kids = [...box.children];
    const direct = [...box.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (kids.length < 2 || direct || kids.some((c) => c.tagName !== "DIV" || !isLeaf(c))) return;
    const lines = kids.map((c) => c.innerHTML.trim()).filter(Boolean);
    box.outerHTML = `<p><strong>${lines[0]}</strong>${lines.slice(1).map((l) => "<br>" + l).join("")}</p>`;
  });

  // Remaining text boxes: "...title" boxes are headings, the rest paragraphs.
  [...root.querySelectorAll("div")].forEach((box) => {
    if (!box.isConnected || !isLeaf(box) || !box.textContent.trim()) return;
    if (/sub-?title|tagline|subhead/i.test(box.className)) box.outerHTML = `<p><em>${box.innerHTML}</em></p>`;
    else if (/title|heading/i.test(box.className)) box.outerHTML = `<h3>${box.innerHTML}</h3>`;
    else box.outerHTML = `<p>${box.innerHTML}</p>`;
  });

  // Call-to-action links become article buttons.
  root.querySelectorAll("a[href]").forEach((a) => {
    if (!/btn|button|cta/i.test(a.className) || a.classList.contains("article-btn")) return;
    const row = d.createElement("p");
    row.className = "article-btn-row";
    row.innerHTML = `<a class="article-btn" href="${a.getAttribute("href").replace(/"/g, "&quot;")}" target="_blank">${a.textContent.replace(/[→›»]\s*$/, "").trim()}</a>`;
    a.replaceWith(row);
  });

  let skipped = 0;
  let linked = 0;
  async function bring(src) {
    if (/^data:image\//i.test(src) || src.startsWith("/articles/")) return src;
    if (/^https?:\/\//i.test(src)) {
      try { return await dataUrlFromSrc(src); } catch { linked++; return src; }
    }
    return null;
  }

  const coverEl = d.querySelector(".a-cover");
  const ogImage = meta('meta[property="og:image"]');
  let coverSrc = (coverEl && coverEl.getAttribute("src")) || (!/og-banner\.png$/.test(ogImage) && ogImage) || "";
  if (!coverSrc && heroSrc) {
    // The header picture is the cover: take it (and its caption box) out of the text.
    coverSrc = heroSrc;
    const img = header.querySelector(`img[src="${CSS.escape(heroSrc)}"]`);
    (img.closest("figure") || img).remove();
  }
  const description = meta('meta[name="description"]') || meta('meta[property="og:description"]');
  if (!description && deck) header.querySelector("p")?.remove();

  for (const img of [...root.querySelectorAll("img")]) {
    const src = (img.getAttribute("src") || img.getAttribute("data-src") || "").trim();
    const got = src ? await bring(src) : null;
    if (got) img.setAttribute("src", got);
    else {
      const box = img.parentElement;
      img.remove();
      if (box && box !== root && !box.textContent.trim() && !box.querySelector("img")) box.remove();
      skipped++;
    }
  }
  const cover = coverSrc ? (await bring(coverSrc)) || "" : "";
  const notes = [];
  if (skipped) notes.push(`${skipped} gambar dilewati karena filenya ada di komputer Anda, bukan di internet. Sisipkan ulang lewat tombol Gambar.`);
  if (linked) notes.push(`${linked} gambar ditautkan langsung dari situs asalnya karena situs itu tidak mengizinkan disalin.`);
  return {
    html: root.innerHTML,
    title,
    lang: /^en\b/i.test(d.documentElement.lang) ? "en" : /^id\b/i.test(d.documentElement.lang) ? "id" : "",
    excerpt: (description || deck).slice(0, 300),
    cover,
    note: notes.join(" "),
  };
}

async function importFile(file) {
  const name = file.name.replace(/\.(docx?|html?)$/i, "");
  setStatus("Membaca " + file.name + "…");
  try {
    let html;
    let fromPage = { title: "", excerpt: "", cover: "", note: "" };
    if (/\.docx$/i.test(file.name)) {
      await loadScript(LIBS.mammoth);
      const result = await window.mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
      html = result.value;
    } else if (/\.(html?|doc)$/i.test(file.name)) {
      // Old .doc files are binary and can't be read in a browser, unless Word saved them as HTML.
      const text = await file.text();
      if (/\.doc$/i.test(file.name) && !/<html[\s>]/i.test(text)) throw new Error("File .doc format lama (Word 97-2003) tidak bisa dibaca di browser. Buka di Word lalu Save As .docx, kemudian upload lagi.");
      fromPage = await readHtmlFile(text);
      html = fromPage.html;
    } else {
      throw new Error("Format belum didukung. Pakai .docx, .doc atau .html.");
    }
    const parsed = new DOMParser().parseFromString(`<body>${cleanHtml(html)}</body>`, "text/html");
    let title = fromPage.title || name;
    // Without a page title, a heading at the very top becomes the title.
    const first = parsed.body.querySelector("h2, h3");
    if (!fromPage.title && first && parsed.body.firstElementChild === first) {
      title = first.textContent.trim() || name;
      first.remove();
    }
    for (const img of parsed.querySelectorAll('img[src^="data:"]')) {
      try { img.setAttribute("src", await dataUrlFromSrc(img.getAttribute("src"))); } catch {}
    }
    // Files downloaded from this dashboard start with the excerpt in italics, then the cover.
    let excerpt = fromPage.excerpt;
    let cover = fromPage.cover;
    const lead = parsed.body.firstElementChild;
    if (!excerpt && lead && lead.tagName === "P" && lead.children.length === 1 && lead.firstElementChild.tagName === "EM" && lead.textContent.trim() === lead.firstElementChild.textContent.trim()) {
      excerpt = lead.textContent.trim();
      lead.remove();
      const next = parsed.body.firstElementChild;
      if (next && next.tagName === "P" && !next.textContent.trim() && next.querySelectorAll("img").length === 1) {
        cover = next.querySelector("img").getAttribute("src") || "";
        next.remove();
      }
    }
    // Word has no captions: a picture paragraph followed by an all-italic line becomes a figure.
    for (const p of [...parsed.body.querySelectorAll(":scope > p")]) {
      const cap = p.nextElementSibling;
      if (p.textContent.trim() || p.children.length !== 1 || p.firstElementChild.tagName !== "IMG") continue;
      if (!cap || cap.tagName !== "P" || cap.children.length !== 1 || cap.firstElementChild.tagName !== "EM" || cap.textContent.trim() !== cap.firstElementChild.textContent.trim()) continue;
      const fig = parsed.createElement("figure");
      const fc = parsed.createElement("figcaption");
      fc.append(...cap.firstElementChild.childNodes);
      fig.append(p.firstElementChild, fc);
      p.replaceWith(fig);
      cap.remove();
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
    await newArticle({
      title,
      slug: slugify(title),
      excerpt: excerpt || (firstP ? firstP.textContent.trim().slice(0, 200) : ""),
      cover,
      html: parsed.body.innerHTML,
      ...(fromPage.lang ? { lang: fromPage.lang } : {}),
    });
    if (fromPage.note) setStatus("Draft baru dari file. " + fromPage.note);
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
  markDirty();
  $("#btnDialog").close();
}

/* ---------- images: insert (file or link), width, crop ---------- */
let imgRange = null;
let editingImg = null;

function probeImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => reject(new Error("not an image"));
    im.src = src;
  });
}

function rememberCaret() {
  const sel = window.getSelection();
  imgRange = sel.rangeCount && doc.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
}

// The image the caret is on or right next to, for the keyboard route to "Atur gambar".
function selectedImage() {
  const sel = window.getSelection();
  if (!sel.rangeCount || !doc.contains(sel.anchorNode)) return null;
  const r = sel.getRangeAt(0);
  const c = r.startContainer;
  if (c.nodeType === 1) {
    const at = c.childNodes[r.startOffset];
    const before = c.childNodes[r.startOffset - 1];
    if (at && at.tagName === "IMG") return at;
    if (before && before.tagName === "IMG") return before;
  }
  const near = (n) => (n && n.nodeType === 1 && n.tagName === "IMG" ? n : null);
  if (c.nodeType === 3) return (r.startOffset === 0 && near(c.previousSibling)) || (r.startOffset === c.length && near(c.nextSibling)) || null;
  return null;
}

async function insertImageAt(src) {
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  try {
    const d = await probeImage(src);
    img.width = d.w;
    img.height = d.h;
  } catch {}
  const p = document.createElement("p");
  p.append(img);
  const start = imgRange && imgRange.startContainer;
  const block = start && (start.nodeType === 1 ? start : start.parentElement);
  const host = block && block.closest && doc.contains(block) && block.closest("#doc > *");
  if (host) host.after(p);
  else doc.append(p);
  markDirty();
  return img;
}

function openImageDialog() {
  rememberCaret();
  $("#iUrl").value = "";
  $("#iMsg").textContent = "";
  $("#iSave").disabled = false;
  $("#imgDialog").showModal();
  $("#iFileBtn").focus();
}

async function insertFromUrl() {
  const url = $("#iUrl").value.trim();
  const msg = $("#iMsg");
  if (!/^https?:\/\/\S+$/i.test(url)) return (msg.textContent = "Tempel link lengkap yang diawali https://");
  $("#iSave").disabled = true;
  msg.textContent = "Memeriksa gambar…";
  try {
    await probeImage(url);
  } catch {
    $("#iSave").disabled = false;
    return (msg.textContent = "Link ini tidak membuka gambar. Pakai link yang langsung ke file gambarnya (klik kanan gambar, lalu Salin alamat gambar).");
  }
  // Copy the picture into the article when the other site allows it, so it can't vanish later.
  let src = url;
  let copied = true;
  try { src = await dataUrlFromSrc(url); } catch { copied = false; }
  $("#imgDialog").close();
  await insertImageAt(src);
  setStatus(
    copied
      ? "Gambar dari link disalin ke artikel. Klik gambarnya untuk atur ukuran atau potong."
      : "Situs asal tidak mengizinkan gambarnya disalin, jadi gambar ditautkan langsung. Kalau di sana dihapus, di sini ikut hilang, dan gambar ini tidak bisa dipotong."
  );
}

function setWidthUi(pct) {
  $("#eWidth").value = pct;
  $("#eWidthOut").textContent = pct >= 100 ? "Penuh" : pct + "%";
  document.querySelectorAll("#imgEditDialog [data-w]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.w === pct)));
}

function applyWidth(pct) {
  if (!editingImg) return;
  if (pct >= 100) editingImg.removeAttribute("style");
  else editingImg.setAttribute("style", `width: ${pct}%`);
  setWidthUi(pct);
  markDirty();
}

function openImageEdit(img) {
  editingImg = img;
  $("#ePreview").src = img.getAttribute("src");
  $("#eAlt").value = img.getAttribute("alt") || "";
  $("#eMsg").textContent = "";
  setWidthUi(imgPct(img.getAttribute("style")) || 100);
  $("#imgEditDialog").showModal();
  $("#eWidth").focus();
}

/* Cropper. The box is kept in the image's natural pixels and drawn in percent. */
const crop = { w: 0, h: 0, box: null, ratio: null, drag: null };

function drawBox() {
  const b = crop.box;
  const el = $("#cBox");
  el.style.left = (b.x / crop.w) * 100 + "%";
  el.style.top = (b.y / crop.h) * 100 + "%";
  el.style.width = (b.w / crop.w) * 100 + "%";
  el.style.height = (b.h / crop.h) * 100 + "%";
}

function centeredBox(ratio) {
  if (!ratio) return { x: 0, y: 0, w: crop.w, h: crop.h };
  let w = crop.w;
  let h = w / ratio;
  if (h > crop.h) { h = crop.h; w = h * ratio; }
  return { x: (crop.w - w) / 2, y: (crop.h - h) / 2, w, h };
}

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function moveBox(s, dx, dy) {
  crop.box = { ...s, x: clamp(s.x + dx, 0, crop.w - s.w), y: clamp(s.y + dy, 0, crop.h - s.h) };
}

function resizeBox(s, corner, dx, dy) {
  const min = Math.max(16, Math.min(crop.w, crop.h) * 0.05);
  let left = s.x, top = s.y, right = s.x + s.w, bottom = s.y + s.h;
  if (corner.includes("w")) left = clamp(left + dx, 0, right - min);
  else right = clamp(right + dx, left + min, crop.w);
  if (corner.includes("n")) top = clamp(top + dy, 0, bottom - min);
  else bottom = clamp(bottom + dy, top + min, crop.h);
  let w = right - left;
  let h = bottom - top;
  if (crop.ratio) {
    // Width leads; height follows the ratio and both shrink if that would leave the image.
    const roomH = corner.includes("n") ? bottom : crop.h - top;
    const roomW = corner.includes("w") ? right : crop.w - left;
    h = w / crop.ratio;
    if (h > roomH) { h = roomH; w = h * crop.ratio; }
    if (w > roomW) { w = roomW; h = w / crop.ratio; }
    if (corner.includes("w")) left = right - w;
    if (corner.includes("n")) top = bottom - h;
  }
  crop.box = { x: left, y: top, w, h };
}

function setRatio(value) {
  crop.ratio = value === "free" ? null : +value;
  document.querySelectorAll("#cropDialog [data-ratio]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ratio === value)));
  crop.box = centeredBox(crop.ratio);
  drawBox();
}

async function openCrop() {
  const src = editingImg.getAttribute("src");
  $("#cMsg").textContent = "";
  $("#cApply").disabled = false;
  try {
    const d = await probeImage(src);
    crop.w = d.w;
    crop.h = d.h;
  } catch {
    return ($("#eMsg").textContent = "Gambar ini tidak bisa dibuka untuk dipotong.");
  }
  $("#cImg").src = src;
  $("#cropDialog").showModal();
  setRatio("free");
  $("#cBox").focus();
}

async function applyCrop() {
  const src = editingImg.getAttribute("src");
  $("#cApply").disabled = true;
  $("#cMsg").textContent = "Memotong…";
  let blob;
  try {
    const r = await fetch(src);
    if (!r.ok) throw new Error();
    blob = await r.blob();
  } catch {
    $("#cApply").disabled = false;
    return ($("#cMsg").textContent = "Gambar ini ditautkan dari situs yang tidak mengizinkan diolah. Simpan gambarnya ke perangkat, lalu sisipkan lewat Pilih file.");
  }
  const bmp = await createImageBitmap(blob);
  const k = bmp.width / crop.w; // in case the decoded size differs from what the page reported
  const b = crop.box;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(b.w * k));
  c.height = Math.max(1, Math.round(b.h * k));
  c.getContext("2d").drawImage(bmp, b.x * k, b.y * k, b.w * k, b.h * k, 0, 0, c.width, c.height);
  const type = blob.type === "image/png" ? "image/png" : "image/jpeg";
  const out = await shrinkImage(await new Promise((r) => c.toBlob(r, type, 0.9)));
  editingImg.src = out;
  const d = await probeImage(out);
  editingImg.width = d.w;
  editingImg.height = d.h;
  $("#ePreview").src = out;
  markDirty();
  $("#cropDialog").close();
  $("#eMsg").textContent = "";
  $("#eCrop").focus();
}

function wireImageTools() {
  $("#iFileBtn").addEventListener("click", () => $("#imageInput").click());
  $("#iCancel").addEventListener("click", () => $("#imgDialog").close());
  $("#imgForm").addEventListener("submit", (e) => {
    e.preventDefault();
    insertFromUrl();
  });

  $("#eWidth").addEventListener("input", (e) => applyWidth(+e.target.value));
  document.querySelectorAll("#imgEditDialog [data-w]").forEach((b) => b.addEventListener("click", () => applyWidth(+b.dataset.w)));
  $("#eAlt").addEventListener("input", (e) => {
    if (editingImg) editingImg.alt = e.target.value.trim();
    markDirty();
  });
  $("#eRemove").addEventListener("click", () => {
    if (editingImg) {
      const p = editingImg.parentElement;
      editingImg.remove();
      if (p && p !== doc && !p.textContent.trim() && !p.querySelector("img, a")) p.remove();
      markDirty();
    }
    $("#imgEditDialog").close();
  });
  $("#eCrop").addEventListener("click", openCrop);
  $("#imgEditDialog").addEventListener("close", () => (editingImg = null));

  document.querySelectorAll("#cropDialog [data-ratio]").forEach((b) => b.addEventListener("click", () => setRatio(b.dataset.ratio)));
  $("#cCancel").addEventListener("click", () => $("#cropDialog").close());
  $("#cropForm").addEventListener("submit", (e) => {
    e.preventDefault();
    applyCrop();
  });

  const box = $("#cBox");
  box.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    const handle = e.target.dataset.h || null;
    crop.drag = { handle, x: e.clientX, y: e.clientY, start: { ...crop.box }, k: crop.w / $("#cImg").clientWidth };
  });
  box.addEventListener("pointermove", (e) => {
    const d = crop.drag;
    if (!d) return;
    const dx = (e.clientX - d.x) * d.k;
    const dy = (e.clientY - d.y) * d.k;
    if (d.handle) resizeBox(d.start, d.handle, dx, dy);
    else moveBox(d.start, dx, dy);
    drawBox();
  });
  const end = () => (crop.drag = null);
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);
  box.addEventListener("keydown", (e) => {
    const step = Math.max(1, crop.w * 0.02);
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    if (e.shiftKey) resizeBox(crop.box, "se", dir[0] * step, dir[1] * step);
    else moveBox(crop.box, dir[0] * step, dir[1] * step);
    drawBox();
  });
}

/* ---------- wiring ---------- */
function wireEditor() {
  doc.addEventListener("input", () => (markDirty()));
  ["#fTitle", "#fExcerpt", "#fLang"].forEach((s) => $(s).addEventListener("input", () => (markDirty())));
  $("#fTitle").addEventListener("input", () => {
    if (!$("#fSlug").dataset.touched) $("#fSlug").value = slugify($("#fTitle").value);
  });
  $("#fSlug").addEventListener("input", () => {
    $("#fSlug").dataset.touched = "1";
    markDirty();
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
    if (e.target.tagName === "IMG") return openImageEdit(e.target);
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
    if (b.dataset.act === "image") openImageDialog();
    if (b.dataset.act === "imgedit") {
      const img = selectedImage();
      if (img) openImageEdit(img);
      else setStatus("Klik gambar di dokumen dulu, atau taruh kursor tepat di sebelahnya.", "error");
    }
    if (b.dataset.act === "button") openButtonDialog(null);
    markDirty();
  });
  $("#imageInput").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    $("#imgDialog").close();
    insertImageAt(await shrinkImage(f));
  });
  wireImageTools();

  $("#coverBtn").addEventListener("click", () => $("#coverInput").click());
  $("#coverInput").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setCover(await shrinkImage(f));
    markDirty();
  });
  $("#coverRemove").addEventListener("click", () => {
    setCover("");
    markDirty();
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
      markDirty();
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
  $("#lockBtn").addEventListener("click", async () => {
    await flushEditor();
    location.reload();
  });
  $("#draftBtn").addEventListener("click", saveDraft);
  $("#previewBtn").addEventListener("click", previewArticle);
  $("#listToggle").addEventListener("click", () => setListOpen($("#side").hidden));
  window.addEventListener("online", syncPending);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flushEditor();
  });
  window.addEventListener("beforeunload", (e) => {
    if (dirty) {
      autosave();
      e.preventDefault();
    }
  });
}

async function start(token) {
  if (IS_LOCAL) store = LocalStore;
  else if (token) store = GitHubStore(token, vault.repo);
  else store = ReadOnlyStore;
  $("#mode").textContent = "Mode: " + store.label;
  if (!IS_LOCAL && !token) {
    const b = $("#banner");
    b.hidden = false;
    b.textContent = "Publikasi belum aktif: token GitHub belum dipasang. Jalankan encryption/setup-vault.mjs --token di laptop, lalu push.";
    $("#publishBtn").disabled = true;
  }
  $("#gate").hidden = true;
  $("#app").hidden = false;
  wireEditor();
  let listPref = null;
  try { listPref = localStorage.getItem("cv-dash-list"); } catch {}
  setListOpen(PHONE.matches ? false : listPref !== "closed", false);
  setEditor({ lang: "id" });
  await Promise.all([loadList(), refreshDrafts({ remote: true })]);
  syncPending();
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
    cryptoKey = key;
    $("#keyword").value = "";
    await start(token);
  } catch (err) {
    msg.className = "gate__msg";
    msg.textContent = "Tidak bisa membuka dashboard: " + err.message;
    btn.disabled = false;
  }
});
