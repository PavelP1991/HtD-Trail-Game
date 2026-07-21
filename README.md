# Heal the Dirt: The Trail Game

A playable Next.js vertical slice for a single-player agricultural territory-capture game.

## Included

- True 360-degree tractor steering by mouse movement alone, plus keyboard, swipe, and on-screen direction controls
- A 60x40-cell world viewed through a 30x20-cell camera that follows the tractor
- Tractor movement accelerated by 35% from the previous tuning, with continuous position and turn interpolation
- Smooth high-resolution territory capture, trail collision, field boundaries, three enlarged rock variants, water, rose-bed, and chemical-slime collision rules
- Lakes begin fully claimed and contribute to the 70% goal, while rocks and rose beds remain excluded
- Flood-fill territory capture and a 70% completion goal
- Ten data-driven levels: a half-restored introduction, plus-shaped four-lake field, 35%-lake map, rose-bound circular meadows, moving chemical slimes, and five mixed challenges
- Guest, member, and subscriber access previews
- Local progress persistence per access tier
- Responsive desktop and mobile layouts
- Original generated tractor, three double-size polished rock variants, cultivated corn, unclaimed field, rose terrain, and gradient chemical-slime artwork shared by every level
- Layered freshly plowed trail with turned-soil edges and paired tire impressions
- The Dr. Ben Edwards soil-health quote and “Heal the Dirt” documentary CTA after every successful level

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

The local Chrome QA suite checks all ten level configurations, desktop and mobile layouts, access gating, shared asset loading, terrain exclusions, smooth movement, slime motion, professional lake waves, and reduced-motion behavior. Its source lives in `qa-tools/run-qa.mjs`.

## Production integration note

The access switcher is intentionally a local simulation. In a host application, replace it with the server-provided session and entitlement state. Progress for registered users should be persisted through an authenticated API rather than local storage.
