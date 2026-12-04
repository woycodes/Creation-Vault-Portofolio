# Creation Vault: design direction

Owner direction (from the brief, sketches and reference images): an audio studio site for mixing & mastering, music production, custom BGM and video/cinema sound design. Layout feel taken from antigravity.google (centered hero, separate product-style sections, nav that hides at the top), with an interactive nebula as the hero object.

Design Read: studio landing page for musicians, creators and filmmakers, in a pixel-brand + space visual language, dial **ENERGY 3 / RHYTHM 2 / MOTION 3**.

## Identity

- **Palette:** white `#ffffff`, navy `#1d2b53`, peach `#ffccaa` (owner's palette). Peach is the one accent: primary buttons, the playing state, the mixing switch.
- **Derived tints (nebula only):** ember, rose, haze blue and ice are mixes of navy and peach, used so the gas has depth. They never appear on UI controls.
- **Typography:** Plus Jakarta Sans for reading (wide, friendly, holds up at 100px+ headlines); Silkscreen for small pixel labels and the language switch; Pixeled for the brand name in the statement, because it matches the pixel logo.
- **Identity motif:** the pixel logo and its square bullets, repeated in the pixel EQ panels and list markers.

## One-line reasons

- **Light hero (experiment, 2026-11-19):** white page with navy text like the reference; the nebula is drawn as ink (white parts become navy, peach stays peach). A white scrim behind the copy keeps navy text above 4.5:1.
- **Dark contact card:** keeps the glowing nebula on navy, as the closing contrast to the white page.
- **Released-work section:** its own layout (big stream count beside the live Spotify playlist) so it doesn't read as another service; the count animates once (shake while counting, then a short peach-glow pop) to mark the one number on the page.
- **Service sections:** one section per service so each demo is heard on its own; Mixing leads with the before/after switch, Sound design uses a wide letterbox panel because it serves picture.
- **Cards:** only the demo panels are cards, because they hold a player; services themselves are not cards.
- **Radius scale:** 10px nav items, 16px controls, 32px media surfaces; full circles only for icon buttons and the floating now-playing chip.
- **Shadow:** only on the dropdown and the now-playing chip, the two surfaces that float above the page.
- **Blur:** only on the nav bar, so it stays legible over the nebula.
- **Arrow icon:** only on "Pesan", because it leaves the site for WhatsApp.
- **Motion:** the nebula follows the cursor slowly and reacts to clicks (the hero's point); blocks fade in once on scroll so the eye lands on each; with reduced motion the nebula and idle EQ stay still.

## Owner overrides

- 2026-11-18: no visible pause button for the nebula (owner asked to remove it). Kept: reduced-motion users get a still nebula. Collides with R-39 (pause control for motion over 5 seconds).
- 2026-11-18: message field back to the single pill with the send button inside, no visible label above (owner asked to restore the earlier look). Kept: a screen-reader label. Collides with R-39 (visible field label) and R-11 (pill radius).
- 2026-12-03: nav pills (Pesan, language) and hero buttons are full capsules (owner asked). Collides with R-11 (radius scale); controls inside panels keep the 16px radius.
- Link preview: `assets/img/og-banner.png` (1200×630, from Logo-banner.png) is the Open Graph / Twitter image, so shared links show the logo instead of a client photo.
- 2026-12-04: the homepage articles carousel autoplays (one card every 5 s, new random set after more than two full rounds), as the owner asked. Kept: pauses on hover, focus and hidden tab; no autoplay under reduced motion; prev/next buttons. Collides with R-39 (no visible pause control).
- 2026-12-04: English is the default; Indonesian only when the browser's first language is Indonesian or the visitor picks it.
- **Spacing:** large section padding separates services so each reads as its own scene; tight spacing inside each block.

## Content rules

- Mixing & Mastering uses two real projects from the owner, each as Before / After: "Buono! - Kokoro no Tamago (Mega Fan Cover 28 Vtubers)" and "Melissa McCarthy - Poor Unfortunate Souls (Sergie Vergio Cover)". 30 s clips from the start with a 1 s fade-out, both versions playing in sync and switched by volume. 256 kbps AAC with 30 s WAV fallbacks.
- "Lebih dari 67.000 total stream" is the owner's figure (2026-11-19); the Spotify playlist is the owner's.
- "Apa kata mereka?" quotes, names, roles and photos are real, supplied by the owner (2026-11-19). Quotes are kept word for word.
- The nebula listens to one page-wide source: the demo player's real frequencies, or, while the Spotify playlist plays, a tempo-like pulse driven by Spotify's play state (Spotify's DRM audio in a cross-origin iframe cannot be analysed).
- Video & Cinema Sound Design is hidden (section and dropdown link) until there is a real portfolio.
- Custom BGM uses two real tracks at full length, uncut (owner's request): "Dark Orchestra (Stein von Astran Ending Screen)" and "Past Memories (Lo-fi/Chill Beat)", the owner's MP3s as delivered.
- Music Production uses two real productions at full length, uncut: "Caby - OH KAMU (Prod By WOY)" (256 kbps AAC copy of the WAV, WAV fallback) and "anak baek, LuminiX, Akmal - What Am I To You" (owner's MP3).
- "Kenapa di Creation Vault?" copy, benefits and the terms footnote are the owner's own words (2026-11-25); offers marked * depend on the terms.
- No testimonials, statistics, FAQ answers or prices until real ones exist. Pricing is built but hidden, with `[HARGA ASLI]` placeholders.
