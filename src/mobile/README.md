# Mobile Workspace (`src/mobile/`)

This folder contains all mobile-specific UI, PWA install prompts, and mobile wrapper utilities for **ARmonize**.

## Mobile-Owned Paths (Allowed for Mobile Contributors)
Mobile developers may freely edit and submit Pull Requests affecting only these paths:
- `src/mobile/` — Mobile UI components, hooks, and PWA helpers
- `public/icons/` — Mobile/PWA app icons and splash assets
- `android/` — Android native/Capacitor project files (if added)
- `ios/` — iOS native/Capacitor project files (if added)
- `capacitor.config.json` — Capacitor configuration (if added)

## Web & Core Paths (Restricted)
Do **not** modify files outside the mobile-owned paths above (such as `src/App.jsx`, `src/components/`, `src/hooks/`, `src/services/`, `vite.config.js`, or `package.json`) without coordinating with the repo owner (`@Kaizer6969`).

Pull Requests to `main` from non-owner contributors that touch files outside the mobile-owned paths will automatically fail the **Check Mobile-Only PR Paths** GitHub Action.

## Recommended Workflow
1. Pull the latest `main` branch.
2. Create a feature branch prefixed with `mobile/` (e.g., `mobile/pwa-banner-tweaks`).
3. Make changes only inside the mobile-owned paths listed above.
4. Open a Pull Request into `main` for review.

