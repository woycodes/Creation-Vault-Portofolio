# Panduan menulis artikel Creation Vault (untuk AI agent)

Panduan ini untuk AI agent yang menulis artikel untuk www.creationvault.art. Hasilnya
berupa file `.html` atau `.docx` yang admin upload lewat dashboard ("Upload .docx / .html").
Ikuti panduan ini persis: dashboard hanya menyimpan elemen tertentu, dan semua artikel harus
punya urutan, gaya tulisan, dan tampilan yang sama.

Isi panduan:

1. Tentang Creation Vault dan topik artikel
2. Aturan menulis
3. Sistem keyword (SEO dan GEO)
4. Struktur artikel (wajib, urutannya tetap)
5. Format HTML
6. Format DOCX
7. Cek sebelum menyerahkan file

File yang diserahkan untuk setiap artikel:

- artikelnya: `creationvault-<topik>-id.html` atau `.docx`
- lembar keyword-nya: `creationvault-<topik>-id.keywords.md` (lihat bagian 3)

---

## 1. Tentang Creation Vault dan topik artikel

Creation Vault adalah tim studio audio: mixing, mastering, produksi musik, dan sound design.
Kliennya musisi, VTuber, kreator konten, game developer, dan filmmaker.

Topik yang cocok:

- tren dan data industri musik (genre, tangga lagu, rilis, platform streaming)
- musisi, VTuber, dan kreator yang berkarya di musik
- produksi audio: rekaman, mixing, mastering, vokal, peralatan studio
- audio untuk game, film, dan konten video

Setiap artikel harus terhubung ke dunia audio atau musik, dan selalu ditutup dengan ajakan ke
Creation Vault (lihat bagian 4, blok 11).

Bahasa: satu file untuk satu bahasa. Kalau artikel dibuat dalam dua bahasa, buat dua file
(Indonesia dan Inggris) dengan struktur, gambar, angka, dan sumber yang sama, hanya teksnya
yang diterjemahkan. Nama file disarankan `creationvault-<topik>-id.html` dan
`creationvault-<topik>-en.html` (atau `.docx`).

## 2. Aturan menulis

Gaya tulisan: jelas, hangat, langsung ke inti, seperti tim studio yang paham bidangnya
menjelaskan ke teman. Bahasa Indonesia boleh santai di bagian ajakan ("Ayo ngobrol!"), tapi isi
utama tetap rapi.

Wajib:

- **Jangan mengarang fakta.** Setiap angka, tanggal, nama, kutipan, dan pencapaian harus ada
  sumbernya, dan sumber itu masuk ke daftar Sumber di akhir artikel. Kalau tidak menemukan
  sumber, jangan tulis angkanya.
- **Data harus terbaru dan disebut tahunnya** (misalnya "per Desember 2026").
- **Jangan pakai tanda em dash (—) atau en dash (–) sebagai penyambung kalimat.** Ganti dengan
  titik, koma, titik dua, atau tanda kurung. Untuk rentang angka tulis "2018 sampai 2020" atau
  "2018-2020" (tanda hubung biasa).
- Judul bagian memakai huruf kapital hanya di awal kalimat dan nama diri
  ("Peta pencapaian 5 VTuber musik global", bukan "Peta Pencapaian 5 VTuber Musik Global").
  Judul utama artikel boleh memakai huruf kapital di tiap kata.
- Tanpa emoji, tanpa HURUF KAPITAL untuk menekankan kalimat.
- Huruf tebal secukupnya: angka utama di blok statistik dan label "Karya kunci:".

Hindari (ini ciri tulisan AI):

- kata kosong: "revolusioner", "era baru", "game-changer", "tak tertandingi", "membuka
  potensi", "seamless", "next-level", "unlock", "elevate"
- pembuka basa-basi: "Di era digital yang serba cepat ini...", "Mari kita bahas..."
- pola "Bukan sekadar X, melainkan Y" yang diulang-ulang
- semua hal dikelompokkan bertiga supaya terdengar lengkap
- penutup kosong seperti "Masa depan terlihat cerah". Tutup dengan fakta atau rencana nyata.
- kutipan "pakar" tanpa nama

Panjang isi: 900 sampai 1.500 kata. Waktu baca sekitar 5 sampai 7 menit.

## 3. Sistem keyword (SEO dan GEO)

SEO membuat artikel ditemukan di Google dan Bing. GEO (Generative Engine Optimization) membuat
isi artikel mudah dikutip oleh mesin jawaban AI seperti Google AI Overviews, ChatGPT,
Perplexity, dan Copilot. Keduanya dimulai dari keyword yang dipilih sebelum menulis, lalu
ditempatkan di posisi yang tetap.

### 3.1 Lima jenis keyword

Tentukan semua keyword ini sebelum menulis satu kalimat pun.

| Jenis | Jumlah | Isi | Contoh (topik VTuber musik) |
|-------|--------|-----|-----------------------------|
| Keyword utama | 1 | Frasa 2-5 kata yang paling mungkin diketik pembaca untuk topik ini, dalam bahasa artikel. | `vtuber musik indonesia` |
| Keyword pendukung | 3-6 | Variasi, sinonim, dan frasa terkait yang lebih spesifik. | `penyanyi vtuber`, `lagu original vtuber`, `vtuber rilis album` |
| Keyword pertanyaan | 3-5 | Pertanyaan nyata yang diketik orang. Ini bahan judul bagian dan blok Tanya jawab. | `bagaimana cara vtuber merilis lagu?` |
| Keyword entitas | 5-10 | Nama orang, grup, agensi, label, lagu, platform, tempat, dan acara, ditulis persis sesuai nama resminya. | `Hoshimachi Suisei`, `Nippon Budokan`, `Spotify` |
| Keyword layanan | 1-2 | Layanan Creation Vault yang paling dekat dengan topik, untuk tautan internal. | `produksi musik`, `mixing dan mastering` |

Cara memilih:

- Cari di Google: saran pencarian (autocomplete), kotak "Orang lain juga bertanya", dan
  "Penelusuran terkait" di bawah hasil. Google Trends untuk membandingkan dua frasa.
- Riset terpisah untuk tiap bahasa. Keyword bahasa Inggris bukan terjemahan kata per kata dari
  keyword bahasa Indonesia, tapi frasa yang benar-benar diketik pembaca berbahasa Inggris
  (`indonesian vtuber singers`, bukan `vtuber music indonesia`).
- Pilih frasa yang cocok dengan maksud pembaca. Artikel informasi memakai keyword informasi
  ("apa", "bagaimana", "daftar", "tren"), bukan keyword belanja ("harga jasa mixing").
- **Jangan mengarang angka volume pencarian.** Kalau tidak punya akses ke data volume, tulis
  "perkiraan" di lembar keyword.

### 3.2 Posisi keyword (wajib)

| Tempat | Aturan |
|--------|--------|
| Judul (blok 1) | Memuat keyword utama, sebaiknya di awal. Tetap kalimat yang enak dibaca. |
| Alamat (slug) | 3-6 kata dari keyword utama, huruf kecil, dipisah tanda hubung, tanpa kata sambung. Contoh `vtuber-musik-indonesia-2026`. Tulis di lembar keyword; admin mengisinya di kolom Alamat dashboard. |
| Ringkasan (blok 2) | Memuat keyword utama dan satu keyword pendukung. 155 karakter pertama harus sudah lengkap maknanya, karena Google memotong sekitar di situ. |
| Paragraf pembuka (blok 4) | Keyword utama muncul di kalimat pertama atau kedua (dalam 100 kata pertama). |
| Judul bagian (`<h2>`) | Minimal dua judul bagian memuat keyword pendukung atau keyword pertanyaan. |
| Teks alt gambar | Jelaskan isi gambar dan sebut nama entitas di dalamnya. Keyword hanya kalau memang sesuai gambar. |
| Keterangan grafik | Sebut topik dan tahun data, misalnya "Gambar 1. Subscriber YouTube 5 VTuber musik Indonesia, Desember 2026." |
| Tabel | Judul kolom memakai istilah yang dipakai pembaca (keyword pendukung atau entitas). |
| Tanya jawab (blok 10) | Setiap pertanyaan diambil dari keyword pertanyaan. |
| Tautan internal (blok 11) | Satu tautan ke halaman layanan yang cocok, dengan teks tautan berisi keyword layanan. |

Halaman layanan untuk tautan internal:

- Mixing dan mastering: `https://www.creationvault.art/mixing-mastering/`
- Produksi musik: `https://www.creationvault.art/music-production/`
- Custom BGM: `https://www.creationvault.art/custom-bgm/`
- Halaman kontak (tombol ajakan): `https://www.creationvault.art/contact/`

Kepadatan: keyword utama ditulis utuh 3-6 kali per 1.000 kata, sisanya pakai variasi dari
keyword pendukung. Jangan menumpuk keyword: tidak ada kalimat yang dibuat hanya untuk memuat
keyword, dan frasa yang sama tidak muncul di dua kalimat berturut-turut. Jangan memakai
`<meta name="keywords">`; Google tidak membacanya dan dashboard membuangnya.

### 3.3 Aturan GEO: tulisan yang mudah dikutip AI

Mesin jawaban AI mengambil potongan kalimat, bukan seluruh artikel. Jadi setiap potongan harus
bisa berdiri sendiri.

- **Jawaban dulu.** Kalimat pertama di bawah setiap judul bagian langsung menjawab judul itu
  dalam 1-2 kalimat (sekitar 40-60 kata). Penjelasan dan cerita menyusul sesudahnya.
- **Kalimat berdiri sendiri.** Sebut nama lengkapnya, bukan "dia", "grup ini", atau "hal
  tersebut", di kalimat yang memuat fakta penting. Contoh: "Hoshimachi Suisei menggelar konser
  solo di Nippon Budokan pada 2025", bukan "Ia tampil di sana pada 2025".
- **Fakta lengkap dalam satu kalimat:** angka, satuan, waktu, dan sumber. Contoh: "Menurut
  laporan IFPI 2026, pendapatan streaming musik global naik X% pada 2025." (X diisi angka dari laporannya.)
- **Definisi singkat** untuk istilah yang mungkin belum dikenal pembaca, dengan pola
  "X adalah ...". Contoh: "VTuber adalah kreator yang tampil memakai avatar virtual."
- **Judul bagian berbentuk pertanyaan** boleh dipakai kalau sesuai keyword pertanyaan
  ("Bagaimana VTuber Indonesia masuk label besar?").
- **Tanggal data selalu ditulis** ("per Desember 2026"). AI lebih memilih sumber yang jelas
  waktunya.
- **Sebut Creation Vault dengan kalimat yang sama** di blok ajakan, supaya mesin pencari dan AI
  mengenali entitasnya secara konsisten (lihat template di bagian 5).
- Tabel dan daftar bernomor membantu AI membaca perbandingan. Pakai keduanya untuk data, bukan
  untuk hiasan.

### 3.4 Lembar keyword (diserahkan bersama artikel)

Buat satu file Markdown untuk setiap artikel, dengan nama `creationvault-<topik>-id.keywords.md`
(atau `-en`). Isinya tidak dipublikasikan; admin memakainya untuk mengisi alamat (slug) dan
mengecek artikel.

```markdown
# Lembar keyword: <judul artikel>

Bahasa: id
Alamat (slug): vtuber-musik-indonesia-2026
Maksud pembaca: informasi (ingin tahu siapa saja VTuber Indonesia yang sukses di musik)

## Keyword utama
vtuber musik indonesia

## Keyword pendukung
- penyanyi vtuber indonesia
- lagu original vtuber
- vtuber rilis album

## Keyword pertanyaan
- siapa vtuber indonesia yang paling sukses di musik?
- bagaimana cara vtuber merilis lagu original?
- apakah vtuber bisa masuk label musik?

## Keyword entitas
Hololive Indonesia, Kobo Kanaeru, Spotify, YouTube Music, ...

## Keyword layanan dan tautan internal
produksi musik -> https://www.creationvault.art/music-production/

## Sumber riset keyword
Google autocomplete, "Orang lain juga bertanya", Google Trends (perkiraan, tanpa data volume)

## Posisi keyword (centang)
- [x] judul  - [x] ringkasan  - [x] paragraf pembuka  - [x] 2 judul bagian
- [x] tanya jawab  - [x] tautan internal
```

## 4. Struktur artikel (wajib, urutannya tetap)

| No | Blok | Isi |
|----|------|-----|
| 1 | Judul | 50-90 karakter, memuat keyword utama, menyebut angka kalau ada. |
| 2 | Ringkasan | 1-2 kalimat, maksimal 300 karakter, memuat keyword utama. Muncul di kartu artikel dan hasil Google. |
| 3 | Cover | Satu gambar lanskap (lebar minimal 1200 px). |
| 4 | Paragraf pembuka | 1-2 kalimat yang langsung menjawab isi artikel, dengan keyword utama. |
| 5 | Angka utama | 3-4 blok statistik: angka besar, label, keterangan singkat. |
| 6 | Konteks | 2-3 paragraf, lalu subjudul "Sorotan cepat" (EN: "Quick takeaway") dengan satu paragraf ringkasan. Boleh ada satu gambar pendukung. |
| 7 | Data | Judul bagian, satu grafik batang dengan keterangan "Gambar 1. ...", lalu satu tabel ringkasan. |
| 8 | Pembahasan | Judul bagian, lalu 3-10 poin bernomor dengan susunan yang sama (lihat di bawah). |
| 9 | Penutup | Judul bagian "Penutup: ..." dan 1-2 paragraf. |
| 10 | Tanya jawab | Judul "Tanya jawab" (EN: "FAQ"), lalu 3-5 pertanyaan dari keyword pertanyaan. Tiap pertanyaan subjudul (`<h3>`), jawabannya satu paragraf 2-4 kalimat yang langsung menjawab. |
| 11 | Ajakan | Subjudul berupa pertanyaan ke pembaca, satu paragraf tentang Creation Vault dengan satu tautan internal ke halaman layanan, satu tombol ke https://www.creationvault.art/contact/. |
| 12 | Sumber | Judul "Sumber data" (EN: "Sources"), daftar berpoin: nama sumber, lalu tautannya. |

Setiap judul bagian (`<h2>`) dibuka dengan kalimat jawaban (lihat bagian 3.3).

Susunan setiap poin bernomor di blok 8:

1. subjudul `#01 Nama` (nomor dua digit)
2. satu baris subjudul miring: siapa/apa dan asalnya, contoh "Dari kreator independen ke panggung Nippon Budokan, Jepang"
3. gambar dengan keterangan dan kredit
4. satu baris angka kunci, tebal
5. satu paragraf cerita (3-5 kalimat)
6. satu baris "Karya kunci: ..." (EN: "Key works: ...")

### Gambar

- Pakai URL `https://` lengkap dan publik. Gambar dari komputer (`gambar/foto.jpg`) tidak bisa
  ikut terbawa di file HTML.
- Sumber yang bisa disalin dashboard: Wikimedia Commons (`upload.wikimedia.org`) dan thumbnail
  YouTube (`i.ytimg.com`, `img.youtube.com`). Situs lain kadang hanya bisa ditautkan, jadi
  gambarnya bisa hilang kalau situs asalnya berubah.
- Pakai gambar yang lisensinya mengizinkan (Creative Commons, materi pers resmi, thumbnail video
  resmi), dan tulis kreditnya di keterangan gambar: "Foto: Nama (CC BY-SA 4.0), Wikimedia Commons".
- Setiap gambar punya teks alt yang menjelaskan isi gambar.

### Grafik

- Grafik batang horizontal, 4-8 batang, diurutkan dari nilai terbesar.
- Warna sesuai situs: batang `#1d2b53` (navy), satu batang yang disorot `#ffccaa` (peach),
  teks `#1d2b53`, teks kecil `#4a5575`, garis bantu `#e2e6ee`, latar `#ffffff`.
- Di dalam grafik: judul, satu baris subjudul, label tiap batang, nilai di ujung batang, label
  sumbu, dan baris "Sumber: ..." di bagian bawah.
- Huruf: `Arial, Helvetica, sans-serif` (huruf web tidak ikut terbawa saat grafik diubah jadi gambar).

---

## 5. Format HTML

Dashboard membuang semua CSS, class, warna, script, iframe, video, dan form. Tampilan
diatur oleh situs. Jadi tulis HTML yang sederhana: hanya elemen di bawah ini.

| Elemen | Dipakai untuk |
|--------|---------------|
| `<h1>` | judul (sekali saja, di `<header>`) |
| `<h2>` | judul bagian |
| `<h3>` | subjudul dan poin bernomor |
| `<p>`, `<br>` | paragraf dan pindah baris |
| `<strong>`, `<em>`, `<u>` | tebal, miring, garis bawah |
| `<ul>`, `<ol>`, `<li>` | daftar |
| `<a href="https://...">` | tautan |
| `<figure>`, `<img>`, `<figcaption>` | gambar dengan keterangan |
| `<svg>` | grafik (dashboard mengubahnya jadi gambar PNG) |
| `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, `<td>` | tabel |
| `<p class="article-btn-row"><a class="article-btn" ...>` | tombol |

Aturan file:

- `<html lang="id">` atau `<html lang="en">`. Dashboard memakai ini untuk mengisi bahasa artikel.
- `<title>` berisi judul, lalu ` | Creation Vault`.
- `<meta name="description">` berisi ringkasan (blok 2).
- Jangan pakai `<meta property="og:image">`. Cover diambil dari gambar pertama di `<header>`.
- Semua isi artikel di dalam satu `<main>`. Navigasi dan footer (kalau ada, untuk pratinjau)
  ditaruh di luar `<main>`, nanti dibuang.
- Boleh menambah `<style>` agar file enak dilihat saat dibuka langsung di browser. Dashboard
  membuangnya, jadi jangan menaruh isi penting di CSS (misalnya teks lewat `::before`).
- Jangan pakai `<div>` atau `<span>` untuk isi. Dashboard bisa membaca kartu dan kotak dari
  `<div>`, tapi hasil yang paling rapi dan seragam didapat dari elemen di tabel di atas.

### Template HTML

Salin template ini, lalu ganti isinya. Jangan ubah urutan bloknya.

```html
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Judul Artikel | Creation Vault</title>
  <meta name="description" content="Ringkasan 1-2 kalimat, maksimal 300 karakter." />
</head>
<body>
<main>

  <!-- 1, 3, 4: judul, cover, paragraf pembuka -->
  <header>
    <h1>Judul Artikel</h1>
    <p>Paragraf pembuka 1-2 kalimat.</p>
    <figure>
      <img src="https://upload.wikimedia.org/..." alt="Penjelasan isi gambar" />
      <figcaption>Keterangan cover. Foto: Nama (CC BY-SA 4.0), Wikimedia Commons</figcaption>
    </figure>
  </header>

  <!-- 5: angka utama, 3-4 blok -->
  <p><strong>100 jt+</strong><br>Penayangan hit viral<br>BIBBIDIBA, Hoshimachi Suisei</p>
  <p><strong>2 arena</strong><br>Konser solo di Budokan<br>KAF (2022) dan Suisei (2025)</p>
  <p><strong>Label mayor</strong><br>Sony dan Universal Music<br>Echoes SMEJ dan EMI Records</p>

  <!-- 6: konteks dan sorotan cepat -->
  <p>Paragraf konteks pertama.</p>
  <p>Paragraf konteks kedua.</p>
  <h3>Sorotan cepat</h3>
  <p>Satu paragraf ringkasan isi artikel.</p>
  <figure>
    <img src="https://upload.wikimedia.org/..." alt="Penjelasan isi gambar" />
    <figcaption>Keterangan. Foto: Nama (CC BY 3.0), <a href="https://commons.wikimedia.org/...">Wikimedia Commons</a></figcaption>
  </figure>

  <!-- 7: data -->
  <h2>Peta pencapaian 5 VTuber musik global</h2>
  <figure>
    <svg viewBox="0 0 760 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Judul grafik">
      <rect width="760" height="360" fill="#ffffff" />
      <text x="12" y="26" fill="#1d2b53" font-size="16" font-weight="700" font-family="Arial, Helvetica, sans-serif">Judul grafik</text>
      <text x="12" y="48" fill="#4a5575" font-size="12.5" font-family="Arial, Helvetica, sans-serif">Subjudul grafik</text>
      <!-- tiap batang: label, rect, nilai -->
      <text x="153" y="95" text-anchor="end" fill="#1d2b53" font-size="13" font-weight="700" font-family="Arial, Helvetica, sans-serif">Nama A</text>
      <rect x="165" y="76" width="445" height="30" rx="5" fill="#1d2b53" />
      <text x="620" y="95" fill="#1d2b53" font-size="13" font-weight="700" font-family="Arial, Helvetica, sans-serif">3,04 jt</text>
      <text x="12" y="350" fill="#4a5575" font-size="11" font-style="italic" font-family="Arial, Helvetica, sans-serif">Sumber: ...</text>
    </svg>
    <figcaption>Gambar 1. Penjelasan grafik (tahun data).</figcaption>
  </figure>
  <table>
    <thead>
      <tr><th>Nama</th><th>Agensi / label</th><th>Genre utama</th><th>Tonggak utama</th></tr>
    </thead>
    <tbody>
      <tr><td>Nama A</td><td>...</td><td>...</td><td>...</td></tr>
    </tbody>
  </table>

  <!-- 8: pembahasan, ulangi susunan ini untuk tiap poin -->
  <h2>Perjalanan singkat 5 bintang virtual dunia</h2>

  <h3>#01 Nama A</h3>
  <p><em>Dari kreator independen ke panggung Nippon Budokan, Jepang</em></p>
  <figure>
    <img src="https://upload.wikimedia.org/..." alt="Penjelasan isi gambar" />
    <figcaption>Keterangan gambar. <a href="https://...">Sumber gambar</a></figcaption>
  </figure>
  <p><strong>2,91 juta pelanggan YouTube, hit "BIBBIDIBA" tembus 100 juta penayangan</strong></p>
  <p>Paragraf cerita 3-5 kalimat.</p>
  <p><strong>Karya kunci:</strong> Judul 1, Judul 2, Judul 3</p>

  <!-- 9: penutup -->
  <h2>Penutup: masa depan musik tanpa batas</h2>
  <p>Paragraf penutup.</p>

  <!-- 10: tanya jawab, 3-5 pertanyaan dari keyword pertanyaan -->
  <h2>Tanya jawab</h2>
  <h3>Siapa VTuber Indonesia yang paling sukses di musik?</h3>
  <p>Jawaban langsung 2-4 kalimat, dengan nama lengkap, angka, dan tahun data.</p>
  <h3>Bagaimana cara VTuber merilis lagu original?</h3>
  <p>Jawaban langsung 2-4 kalimat.</p>

  <!-- 11: ajakan, dengan satu tautan internal ke halaman layanan -->
  <h3>Kamu VTuber yang ingin bikin musik? Ayo ngobrol!</h3>
  <p>Creation Vault adalah tim studio audio untuk musisi, VTuber, kreator konten, game developer, dan filmmaker. Kami mengerjakan <a href="https://www.creationvault.art/music-production/">produksi musik</a>, mixing, mastering, dan sound design.</p>
  <p class="article-btn-row"><a class="article-btn" href="https://www.creationvault.art/contact/">Hubungi Creation Vault</a></p>

  <!-- 12: sumber -->
  <h2>Sumber data</h2>
  <ul>
    <li>Wikipedia, Hoshimachi Suisei: <a href="https://en.wikipedia.org/wiki/Hoshimachi_Suisei">https://en.wikipedia.org/wiki/Hoshimachi_Suisei</a></li>
  </ul>

</main>
</body>
</html>
```

Versi bahasa Inggris memakai template yang sama dengan `lang="en"`, "Quick takeaway",
"Key works:", "Closing: ...", "FAQ", "Sources", dan tombol "Contact Creation Vault".
Keyword versi Inggris diriset sendiri (bagian 3.1), bukan diterjemahkan.

---

## 6. Format DOCX

File `.docx` harus berisi blok dan urutan yang sama dengan versi HTML. Dashboard membaca
gaya paragraf Word, bukan huruf atau warnanya, jadi pakai gaya bawaan Word:

| Blok | Di Word |
|------|---------|
| Judul | paragraf pertama, gaya **Heading 1** |
| Ringkasan | paragraf kedua, seluruhnya miring (satu run, tanpa tebal atau tautan) |
| Cover | paragraf ketiga, berisi satu gambar saja tanpa teks |
| Paragraf pembuka | paragraf biasa (Normal) |
| Angka utama | satu paragraf per blok: angka tebal, lalu Shift+Enter (line break) untuk label dan keterangan |
| Judul bagian | **Heading 2** |
| Subjudul, poin `#01 Nama`, "Sorotan cepat" | **Heading 3** |
| Gambar | paragraf berisi gambar saja, lalu paragraf miring untuk keterangan dan kredit |
| Grafik | gambar PNG dari grafik (buat dengan aturan grafik di bagian 4, lebar 1520 px), lalu keterangan miring "Gambar 1. ..." |
| Tabel | tabel Word, baris pertama jadi baris judul ("Repeat as header row") |
| Daftar | gaya **List Bullet** atau **List Number** |
| Tautan | hyperlink Word ke URL `https://` |
| Tombol | paragraf berisi satu hyperlink saja dengan teks dalam kurung siku: `[ Hubungi Creation Vault ]` |

Catatan:

- Gambar di dalam `.docx` ikut tersimpan, jadi gambar dari komputer boleh dipakai di sini.
  Ukuran ideal: lebar 1200-1600 px.
- Jangan pakai text box, kolom, grafik bawaan Word (Insert Chart), SmartArt, atau header/footer
  halaman. Isinya tidak terbaca.
- Bahasa artikel dipilih admin di dashboard setelah upload (dari `.docx` tidak terbaca otomatis).

### Membuat DOCX dengan Python (python-docx)

```python
# pip install python-docx
from docx import Document
from docx.shared import Cm
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

doc = Document()

def link(paragraph, text, url):
    rel = paragraph.part.relate_to(
        url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), rel)
    r = OxmlElement("w:r")
    t = OxmlElement("w:t")
    t.text = text
    t.set(qn("xml:space"), "preserve")
    r.append(t)
    h.append(r)
    paragraph._p.append(h)

def image(path, caption=None):
    doc.add_paragraph().add_run().add_picture(path, width=Cm(15))
    if caption:
        doc.add_paragraph().add_run(caption).italic = True

def stat(big, *lines):
    p = doc.add_paragraph()
    p.add_run(big).bold = True
    for line in lines:
        r = p.add_run()
        r.add_break()
        r.add_text(line)

def table(header, rows):
    t = doc.add_table(rows=1, cols=len(header))
    t.style = "Table Grid"
    for cell, text in zip(t.rows[0].cells, header):
        cell.text = text
    flag = OxmlElement("w:tblHeader")
    flag.set(qn("w:val"), "true")
    t.rows[0]._tr.get_or_add_trPr().append(flag)
    for row in rows:
        for cell, text in zip(t.add_row().cells, row):
            cell.text = text

# 1-3: judul, ringkasan, cover
doc.add_heading("Judul Artikel", level=1)
doc.add_paragraph().add_run("Ringkasan 1-2 kalimat, maksimal 300 karakter.").italic = True
doc.add_paragraph().add_run().add_picture("cover.jpg", width=Cm(15))

# 4-5: pembuka dan angka utama
doc.add_paragraph("Paragraf pembuka 1-2 kalimat.")
stat("100 jt+", "Penayangan hit viral", "BIBBIDIBA, Hoshimachi Suisei")

# 6: konteks
doc.add_paragraph("Paragraf konteks.")
doc.add_heading("Sorotan cepat", level=3)
doc.add_paragraph("Satu paragraf ringkasan.")

# 7: data
doc.add_heading("Peta pencapaian 5 VTuber musik global", level=2)
image("grafik.png", "Gambar 1. Penjelasan grafik (tahun data).")
table(["Nama", "Agensi / label", "Genre utama", "Tonggak utama"], [["Nama A", "...", "...", "..."]])

# 8: pembahasan, ulangi untuk tiap poin
doc.add_heading("Perjalanan singkat 5 bintang virtual dunia", level=2)
doc.add_heading("#01 Nama A", level=3)
doc.add_paragraph().add_run("Dari kreator independen ke panggung Nippon Budokan, Jepang").italic = True
image("nama-a.jpg", "Keterangan gambar. Sumber: ...")
doc.add_paragraph().add_run("2,91 juta pelanggan YouTube").bold = True
doc.add_paragraph("Paragraf cerita 3-5 kalimat.")
p = doc.add_paragraph()
p.add_run("Karya kunci:").bold = True
p.add_run(" Judul 1, Judul 2, Judul 3")

# 9: penutup
doc.add_heading("Penutup: masa depan musik tanpa batas", level=2)
doc.add_paragraph("Paragraf penutup.")

# 10: tanya jawab dari keyword pertanyaan
doc.add_heading("Tanya jawab", level=2)
doc.add_heading("Siapa VTuber Indonesia yang paling sukses di musik?", level=3)
doc.add_paragraph("Jawaban langsung 2-4 kalimat.")

# 11: ajakan dengan tautan internal
doc.add_heading("Kamu VTuber yang ingin bikin musik? Ayo ngobrol!", level=3)
p = doc.add_paragraph("Creation Vault adalah tim studio audio untuk musisi, VTuber, kreator konten, game developer, dan filmmaker. Kami mengerjakan ")
link(p, "produksi musik", "https://www.creationvault.art/music-production/")
p.add_run(", mixing, mastering, dan sound design.")
link(doc.add_paragraph(), "[ Hubungi Creation Vault ]", "https://www.creationvault.art/contact/")

# 12: sumber
doc.add_heading("Sumber data", level=2)
p = doc.add_paragraph("Wikipedia, Hoshimachi Suisei: ", style="List Bullet")
link(p, "https://en.wikipedia.org/wiki/Hoshimachi_Suisei", "https://en.wikipedia.org/wiki/Hoshimachi_Suisei")

doc.save("creationvault-topik-id.docx")
```

---

## 7. Cek sebelum menyerahkan file

- [ ] Kedua belas blok ada dan urutannya sesuai bagian 4.
- [ ] Lembar keyword (`.keywords.md`) ikut diserahkan, lengkap dengan alamat (slug).
- [ ] Keyword utama ada di judul, ringkasan, dan paragraf pembuka; minimal dua judul bagian
      memuat keyword pendukung atau pertanyaan.
- [ ] Setiap judul bagian dibuka dengan kalimat jawaban; fakta penting menyebut nama lengkap,
      angka, tahun, dan sumber dalam satu kalimat.
- [ ] Blok Tanya jawab berisi 3-5 pertanyaan dari keyword pertanyaan.
- [ ] Ada satu tautan internal ke halaman layanan, dan tombol ajakan mengarah ke /contact/.
- [ ] Tidak ada penumpukan keyword dan tidak ada `<meta name="keywords">`.
- [ ] Setiap angka dan fakta punya sumber di daftar Sumber.
- [ ] Tidak ada em dash (—) atau en dash (–) sebagai penyambung kalimat.
- [ ] Tidak ada kata kosong dari daftar "Hindari" di bagian 2.
- [ ] Judul bagian memakai huruf kapital di awal kalimat saja.
- [ ] HTML: `lang`, `<title>`, dan `<meta name="description">` terisi; tanpa `og:image`; isi
      di dalam `<main>`; semua gambar memakai URL `https://`.
- [ ] DOCX: Heading 1 di paragraf pertama, ringkasan miring di paragraf kedua, cover di
      paragraf ketiga; tanpa text box atau grafik bawaan Word.
- [ ] Versi ID dan EN (kalau ada) memakai gambar, angka, dan sumber yang sama.

Setelah upload, admin memeriksa draft di dashboard, mengisi alamat (slug) dari lembar keyword,
mengecek bahasa, lalu menekan "Publikasikan".
