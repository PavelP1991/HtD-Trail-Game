# Heal the Dirt: The Trail Game

A playable Next.js vertical slice for a single-player agricultural territory-capture game.

## Included

- True 360-degree tractor steering by mouse movement alone, plus keyboard, swipe, and on-screen direction controls
- A 60x40-cell world viewed through a 30x20-cell camera that follows the tractor
- Tractor movement accelerated by 35% from the previous tuning, with continuous position and turn interpolation
- Smooth high-resolution territory capture, trail collision, field boundaries, three enlarged rock variants, and lake collision rules
- Flood-fill territory capture and a 70% completion goal
- Twenty data-driven levels with increasing speed and obstacle density
- Guest, member, and subscriber access previews
- Local progress persistence per access tier
- Responsive desktop and mobile layouts
- Original generated tractor, three double-size polished rock variants, cultivated corn, and unclaimed-field artwork
- Layered freshly plowed trail with turned-soil edges and paired tire impressions

## Run locally

### Next.js application

```powershell
npm.cmd install
npm.cmd run dev
```

Then open `http://localhost:3000`.

### Immediate dependency-free preview

If dependencies are not installed yet, the standalone preview exercises the same field rules and UI without a build step:

```powershell
npm.cmd run preview
```

Then open `http://127.0.0.1:4173`.

## Verification

The local Chrome QA suite checks desktop and mobile layouts, access gating, asset loading, camera sizing, smooth movement, gameplay state, and a complete territory-capture loop. Its source lives in `qa-tools/run-qa.mjs`.

## Production integration note

The access switcher is intentionally a local simulation. In a host application, replace it with the server-provided session and entitlement state. Progress for registered users should be persisted through an authenticated API rather than local storage.
