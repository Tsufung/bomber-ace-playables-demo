# YouTube Playables Early Access & Developer Portal Submission Kit

**Game Title:** Bomber Ace: Chibi Blast  
**Build Package:** `youtube-playable-release.zip` (15.63 KB / `index.html` at root)  
**Compliance Audit:** See `COMPLIANCE_REPORT.md`  
**Official Google Developers Portal:** https://developers.google.com/youtube/gaming/playables

---

## 1. Playables Interest Form — Ready-to-Paste English Draft

Use the professionally drafted answers below when filling out the official **YouTube Playables Early Access / Interest Form** on Google Developers.

### Developer / Studio Details
- **Studio / Developer Name:** `[TÊN CỦA BẠN / YOUR STUDIO NAME]`
- **Primary Contact Email:** `[YOUR_BUSINESS_EMAIL@DOMAIN.COM]`
- **YouTube Channel URL (to link with Playables):** `https://www.youtube.com/@[YOUR_CHANNEL_HANDLE]`
- **Game Status:** Complete, playable HTML5 build with YouTube Playables SDK v1 already integrated and tested.
- **Public Playable Demo URL:** `https://tsufung.github.io/bomber-ace-playables-demo/`
- **Demo Repository:** `https://github.com/Tsufung/bomber-ace-playables-demo`

### Elevator Pitch (2–3 Sentences)
> **Bomber Ace: Chibi Blast** is an instant-play tactical arcade arena game featuring original animated Chibi troopers battling smart AI rivals across destructible arenas. Players place timed bombs, trigger explosive chain reactions, grab power-ups, and survive shrinking Sudden Death rounds in crisp 60–90 second sessions. Built from the ground up for YouTube Playables, it loads in under half a second (~15 KB gzipped) and adapts seamlessly across portrait mobile (9:16), square (1:1), and desktop (16:9).

### Core Gameplay Loop
1. **Drop & Blast:** Enter a 13×11 grid arena with zero-text 10-second visual onboarding (`MOVE` arrow → `DROP BOMB` prompt).
2. **Power Up:** Blast wooden crates to uncover upgrades (`+1 Bomb`, `+1 Flame Range`, `Speed Boost`, and `Shield`) while setting chain-reaction traps.
3. **Outsmart & Survive:** Eliminate tactical AI rival Chibis before the 25-second **Sudden Death** spiral shrinks the arena.
4. **Progress & Customize:** Earn Coins on every Stage Clear to unlock original Chibi Helmet skins (`Sky Ace`, `Sun Gold`, `Sakura`, `Mint Bot`), chase high scores via `ytgame.engagement.sendScore()`, and optionally watch voluntary Rewarded Ads (`Revive + Shield`, `2x Coins`, `+1 Bomb & Flame` start boost).

### Technical Specifications
- **Engine / Tech Stack:** Lightweight HTML5 Canvas 2D + TypeScript + Vite (zero third-party runtime dependencies).
- **Initial Download Size:** **47.71 KB** uncompressed / **15.39 KB** gzipped (`youtube-playable-release.zip`: **15.63 KB**).
- **Estimated First-Frame Load Time:** **< 0.5 seconds** on 4G mobile and desktop.
- **Network & Privacy:** **Zero external network calls** (only official `https://www.youtube.com/game_api/v1`), procedural Canvas 2D vector graphics, procedural Web Audio API sound synthesis, system font stack.
- **YouTube Playables SDK v1 Compliance:**
  - Lifecycle: `firstFrameReady()` immediately after frame 0, `gameReady()` on interactive readiness.
  - System events: Immediate mute/unmute on `onAudioEnabledChange()`, loop & AudioContext pause/resume on `onPause()` / `onResume()`.
  - Persistence & Scores: Cloud save via `saveData()` / `loadData()` and score reporting via `engagement.sendScore()`.
  - Monetization Pacing: Voluntary Rewarded Ads + Interstitial Ads strictly gated by a **120-second initial grace period** and **75-second minimum cooldown**.
- **Cross-Platform Support:** Responsive layout for `9:16`, `1:1`, and `16:9` with simultaneous multi-touch Virtual Joystick + Bomb button and Keyboard (`WASD`/Arrows + `Space`/`Enter`) controls.

### Post-Launch Content & Update Roadmap
- **Month 1 (Stage Themes & Hazards):** Add Ice Rink (sliding bombs) and Magma Arena biomes with unique environmental mechanics while keeping total bundle size under 1 MB.
- **Month 2 (Daily Challenge & Skins):** Introduce seeded Daily Challenge arenas, 8 new unlockable Chibi Helmet cosmetics, and additional localized UI languages (Spanish, Portuguese, Japanese, Korean, Vietnamese) using the pre-built `src/i18n/strings.ts` dictionary.
- **Month 3 (Boss Rush & Endless Survival):** Add Boss Wave every 5 stages and an Endless Survival mode optimized for YouTube Playables leaderboard replayability.

---

## 2. Public HTML5 Demo Deployment (For Google Review Link)

`src/sdk/sdkManager.ts` automatically detects when the game runs outside the YouTube Playables iframe (`!window.ytgame?.IN_PLAYABLES_ENV`) and activates **Mock SDK Mode** (using `localStorage` for saves and simulated ad completion), so reviewers can play the full build immediately from any static hosting URL.

### Option A: GitHub Pages (Recommended — Free & Automated)
1. Push the contents of `Yotube Playables/bomber-ace/` to a public (or unlisted) GitHub repository on branch `main`.
2. The ready-made workflow `.github/workflows/deploy-demo-pages.yml` is already included.
3. In your GitHub repo, go to **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Push or trigger **Actions → Deploy Bomber Ace HTML5 Demo to GitHub Pages**.
5. Your live demo URL will be: `https://<your-github-username>.github.io/<repo-name>/`.

### Option B: Firebase Hosting (1-Command Deploy)
1. Install Firebase CLI once: `npm install -g firebase-tools`
2. Log in: `firebase login`
3. Copy `.firebaserc.example` to `.firebaserc` and replace `YOUR_FIREBASE_PROJECT_ID` with your Firebase project ID.
4. Run from `Yotube Playables/bomber-ace/`:
   ```bash
   npm run deploy:firebase
   ```
5. Copy the generated `https://<your-project-id>.web.app` URL into the Playables Interest Form.

---

## 3. Playables Developer Portal — Metadata, Store Assets & IARC Guide

### Store Listing Metadata (SEO & Advertiser-Friendly)
- **Game Title:** `Bomber Ace: Chibi Blast`
- **Primary Genre:** Action / Arcade
- **Secondary Tags:** Tactical, Casual, Retro-Inspired, Single Player, Chibi
- **Short Description (80 chars max — 76 chars):**
  > Drop bombs, grab power-ups & outsmart cute Chibi rivals in fast blast arenas!
- **Full Description (Advertiser-Friendly & SEO Optimized):**
  > Jump straight into explosive tactical fun with **Bomber Ace: Chibi Blast**!
  >
  > Guide your adorable Chibi trooper across vibrant, destructible grid arenas. Drop timed bombs to clear wooden crates, collect game-changing power-ups, and outsmart clever AI rivals with chain-reaction blasts!
  >
  > **Key Features:**
  > - **Instant Arcade Action:** Learn in seconds with intuitive movement and one-tap bomb placement—play seamlessly with touch controls or keyboard.
  > - **Power-Up Combos:** Stack Extra Bombs, Mega Flame Range, Turbo Speed, and Protective Shields to dominate the arena.
  > - **Thrilling Sudden Death:** Watch out when the timer runs low—falling stone blocks shrink the arena for heart-pounding finishes!
  > - **Unlockable Chibi Styles:** Collect Coins after every cleared stage to unlock colorful Chibi Helmet skins.
  > - **Play Anywhere:** Smooth 60 FPS gameplay tailored for mobile portrait, square, and desktop widescreen.
  >
  > Are you ready to become the ultimate Bomber Ace?

### Store Art Assets (`store-assets/`)
All promotional art assets are generated in original, copyright-free Chibi art style matching the in-game visuals:
- **Square App Icon (`1:1`, 512×512 PNG):** `store-assets/icon-square-512x512.png`
- **Landscape Cover Banner (`16:9`, 1920×1080 PNG):** `store-assets/banner-landscape-1920x1080.png`

### IARC Age Rating Questionnaire Guide
Use the exact answers below when completing the **IARC (International Age Rating Coalition)** form in the Developer Portal so the rating matches the actual content of *Bomber Ace: Chibi Blast*:

| IARC Category / Question | Recommended Answer | Justification (Actual Game Content) |
|---|---|---|
| **Target Audience** | **13+ / General Audience (NOT Made for Kids)** | Classic arcade strategy aimed at general YouTube audiences (teens & adults), not specifically directed at children under 13. |
| **Made for Kids (COPPA)** | **No** | Game is a general-audience tactical arcade game; no kids-specific branding or child-directed features. |
| **Violence / Gore / Blood** | **Mild Fantasy / Cartoon Slapstick only — No blood, no gore, no realistic violence** | Cartoon bombs produce stylized orange starbursts; defeated Chibis vanish into colorful confetti-like particles. |
| **Fear / Horror** | **No** | Bright, cheerful green meadow arena and cute Chibi characters. |
| **Sexuality / Nudity** | **No** | None. |
| **Language / Profanity** | **No** | Only clean arcade UI labels (`PLAY`, `STAGE CLEAR`, `KNOCKED OUT`). |
| **Controlled Substances (Alcohol/Tobacco/Drugs)** | **No** | None. |
| **Simulated Gambling / Real-Money Gambling / Loot Boxes** | **No** | Zero betting, zero casino mechanics, zero real-money purchases or randomized paid loot boxes. |
| **In-Game Purchases (IAP)** | **No** | Cosmetic skins are unlocked strictly with free in-game Coins earned through gameplay. |
| **User-Generated Content / Chat / Multiplayer Voice** | **No** | Single-player vs. local AI bots only; no chat, no usernames, no user uploads. |
| **Shares Personal Info / Location / External Links** | **No** | Zero external links, zero social sharing buttons, zero third-party trackers; saves only high score, stage, and skin index via `ytgame.game.saveData()`. |

---

## 4. Official Links & Pre-Submission Checklist

- **YouTube Playables Overview & Early Access:** https://developers.google.com/youtube/gaming/playables
- **SDK Reference:** https://developers.google.com/youtube/gaming/playables/reference/sdk

### Before Clicking "Submit" on Google Forms / Developer Portal
- [ ] Replace `[TÊN CỦA BẠN / YOUR STUDIO NAME]`, email, and YouTube Channel URL in Section 1.
- [ ] Deploy the public HTML5 demo (GitHub Pages or Firebase Hosting) and verify it loads cleanly.
- [ ] Review `store-assets/icon-square-512x512.png` and `store-assets/banner-landscape-1920x1080.png`.
- [ ] Keep `youtube-playable-release.zip` ready for Developer Portal upload once Early Access is approved.
