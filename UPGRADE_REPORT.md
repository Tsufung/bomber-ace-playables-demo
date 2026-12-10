# UPGRADE REPORT — BOOM ARENA: CHIBI BLAST

- **Game Title:** BOOM ARENA: CHIBI BLAST
- **Platform Target:** YouTube Playables (HTML5 + TypeScript + Vite + Canvas 2D)
- **Release Package:** `release/boom-arena-chibi-blast.zip` (and `youtube-playable-release.zip`, `index.html` at exact root)
- **Live Public Demo:** https://tsufung.github.io/bomber-ace-playables-demo/

---

## 1. Gameplay & Scenario Upgrades

### A. 4 Playable Chibi Heroes with Signature Skills (`LOADOUT` Tab)
Unlockable via Gold earned in-game or voluntary Rewarded Ad (`unlock_hero`), saved via `ytgame.game.saveData()`:
1. **🔥 Pyro (Starter Free):** Starts with `+1` Blast Range (`2` tiles, max 3) and faster chain-bomb fuse (`1.85s`).
2. **⚡ Volt:** Fastest movement speed (`+16%`) + **Kick Bomb** passive (walking into any bomb launches it sliding down the lane until hitting a wall, crate, or enemy).
3. **⚙ Gear:** Places **Remote Mines** — press `E` / `Shift` or tap the glowing **`💥 DETONATE`** touch button to detonate armed mines on command.
4. **❄️ Frost:** **Cryo Chill** passive — bomb shockwaves freeze/slow enemies by `55%` for `2.5s` with icy frost aura.

### B. 4 Story Campaign Chapters & 4 Unique Bosses (Bottom-to-Top Fog of War + Black Hole)
Players begin at the bottom of a `13×21` misty dungeon, push upward clearing Fog of War (hiding unseen enemies until discovered), defeat the chapter guardians & unique Boss, and enter the unsealed **Black Hole Portal** at the summit:
1. **Ch. 1 — Steampunk Village:** Conveyor belts + **TNT Barrels** (3×3 chain-blast) + **Boss: Iron Golem** (corridor bull-rush charge).
2. **Ch. 2 — Cyber-Labyrinth:** Teleport pads + **Bomb Magnet Tiles** (pulls nearby bombs) + **Boss: Cyber-Mech** (targeted missile-lock bombs).
3. **Ch. 3 — Lava Fortress:** Erupting Lava Vents + **Slippery Ice Patches** + **Boss: Lava Dragon** (3-direction fire breath spread).
4. **Ch. 4 — Neon Sky Arena:** **Crumbling Floor Tiles** (collapse after stepped on) + **Periodic Laser Traps** + **Boss: Void Emperor** (teleports + carpet-bomb drops).

### C. Ranked Mode Upgrades (6 Natural Worlds × 10 Stages)
- **5 Official Tiers:** `BRONZE` → `SILVER` → `GOLD` → `PLATINUM` → `LEGEND`, with **`⚡ RANK UP!`** celebration banner and **Top-3 Ranking Podium (`🥇 #1 / 🥈 #2 / 🥉 #3`)**.
- **5 Match Modifiers:** `CLASSIC`, `SUDDEN 45S` (walls drop after 45s), `BOMB RAIN` (sky bombs every 4.5s), `FOG WAR` (misty lantern), `SPEED 2X` (+35% speed, 1.45s quick fuse).
- Strict `ytgame.engagement.sendScore({ value: highScore })` synchronization matching `saveData.highScore`.

### D. Core Systems Preserved & Enhanced
- **6 Elemental Bomb Styles & Directional Blast VFX:** Water (flowing water stream), Fire (licking flame tongues), Bubble (popping pastel bubbles), Volt (jagged zig-zag lightning), Slime (acid ooze), Galaxy (cosmic star beams).
- **Canvas 2D Juice:** Expanding elemental **Shockwave Rings**, flying **Debris Shards** with gravity, dynamic screen shake.
- **Controls:** Ergonomic lifted **4-Way Cyberpunk D-Pad** (`▲ ▼ ◀ ▶`) for mobile portrait + smooth LIFO **WASD / Arrows** with corner auto-glide for desktop.
- **Compliance:** 100% YouTube Playables SDK v1 compliant (0 external calls beyond official SDK, 0 PII, 0 Exit/Share buttons, 5-Lives + voluntary Rewarded Ads + 120s/75s Interstitial cooldown).

---

## 2. Branding Logo & Store Asset Suite (`store-assets/`)

All promotional assets are stored cleanly outside `dist/` so the playable `.zip` bundle remains ultra-light (~35 KB) while providing exact YouTube Playables Store resolutions:

| Asset File | Exact Size | Purpose |
|---|---:|---|
| `store-assets/logo_clean.png` | `2048 × 1024` PNG (Transparent) | High-res 3D explosive "BOOM ARENA: CHIBI BLAST" brand logo |
| `store-assets/icon-1024x1024.png` | `1024 × 1024` PNG | Master 1:1 Game Icon (Pyro grinning with lit bomb) |
| `store-assets/icon-512x512.png` | `512 × 512` PNG | YouTube Playables / Store 1:1 Game Icon |
| `store-assets/banner-landscape-1920x1080.jpg` | `1920 × 1080` JPG | 16:9 Full-HD Hero Banner (Pyro, Volt, Cyber-Mech Boss, safe-zone Logo) |
| `store-assets/banner-landscape-1280x720.jpg` | `1280 × 720` JPG | 16:9 HD Hero Banner |
| `store-assets/banner-portrait-1080x1920.png` | `1080 × 1920` PNG | 9:16 Mobile Shelf Portrait Banner |
| `store-assets/banner-square-1080x1080.png` | `1080 × 1080` PNG | 1:1 Square 4-Hero Promo Banner |
| `store-assets/featured-4x3-1200x900.jpg` | `1200 × 900` JPG | 4:3 Featured Store Card |
| `store-assets/featured-3x4-900x1200.jpg` | `900 × 1200` JPG | 3:4 Vertical Featured Card |

---

## 3. How to Test & Release

1. **Local Preview / YouTube Playables Test Suite:**
   ```bash
   cd "Yotube Playables/bomber-ace"
   npm run preview
   ```
   Open `http://localhost:4174/` or paste it into Google's **YouTube Playables Test Suite**.
2. **Rebuild & Package Official Release ZIP:**
   ```bash
   npm run package
   ```
   Outputs verified `release/boom-arena-chibi-blast.zip` and `youtube-playable-release.zip` with `index.html` at the exact root.
3. **Public Demo URL (GitHub Pages):**
   https://tsufung.github.io/bomber-ace-playables-demo/
