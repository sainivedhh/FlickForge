# Design Decisions & Trade-offs

This document explains the major architectural choices in **FlickForge** in plain language.

## 1. Vanilla 2D Canvas instead of React/Three.js/WebGL
- **Choice:** Use a zero-dependency TypeScript runtime on HTML5 2D Canvas (`Engine.js` is ~9.4 kB minified, ~3.4 kB gzipped).
- **Why:** A viewer opens a share link on a mid-range phone and expects instant playback. Skipping a UI framework or WebGL runtime keeps the bundle tiny and avoids shader/driver quirks.
- **Trade-off:** No 3D transforms or built-in DOM accessibility for canvas text. If we needed rich text/forms inside scenes later, we would add an optional DOM overlay layer.

## 2. Pure `SceneStateMachine` separated from `Player`
- **Choice:** `SceneStateMachine` and `Animation.ts` have zero DOM dependencies; `Player`, `Renderer`, and `InputHandler` wrap them for the browser.
- **Why:** We can unit-test scene transitions, hit-testing, and animation math in Node/Vitest in milliseconds without a headless browser.
- **Trade-off:** Slightly more boilerplate than putting everything in one class.

## 3. JSON Schema + Semantic Cross-Reference Validator
- **Choice:** Validate specs in two passes: Draft 2020-12 JSON Schema for structure/types, then a custom Python pass for cross-references (`startScene`, `targetLayerId`, `targetSceneId`, `targetAnimationId`).
- **Why:** JSON Schema alone cannot check that a `gotoScene` interaction points to an existing scene ID. Combining both gives clear `$.scenes[0].interactions[0].targetSceneId` error paths.
- **Trade-off:** The TypeScript frontend trusts the backend-validated spec and uses TypeScript types rather than duplicating the full JSON Schema validator in the browser bundle.

## 4. SQLite by default, PostgreSQL-ready via SQLAlchemy
- **Choice:** Use SQLAlchemy 2.0 ORM with `DATABASE_URL` defaulting to `sqlite:///./flickforge.db`.
- **Why:** Zero-config local setup in under 5 minutes, while switching to PostgreSQL in production only requires changing `DATABASE_URL`.
- **Trade-off:** SQLite writes are serialized, which is fine for a small platform but would need PostgreSQL under heavy concurrent analytics writes.

## 5. In-Memory Sliding-Window Rate Limiter & API-Key Auth
- **Choice:** Simple per-IP sliding window in `rate_limit.py` and `X-API-Key` header check in `auth.py`.
- **Why:** Keeps dependencies minimal and protects creator endpoints without requiring Redis or OAuth.
- **Trade-off:** In-memory rate limits reset on server restart and are per-process (not shared across multiple workers).

## 6. Offline Replay & Event Queueing via `localStorage`
- **Choice:** Cache fetched specs in `localStorage` and queue failed analytics events for retry on next load.
- **Why:** Mobile viewers often hit spotty connections; caching the JSON spec lets them replay the experience offline.
- **Trade-off:** `localStorage` has a ~5 MB limit and does not cache external image URLs (which would require a Service Worker).
