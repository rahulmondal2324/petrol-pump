# Phase 3.2 — Initial render and loading handoff

## Root cause

`app/admin/loading.tsx` previously rendered a plain paragraph, `Loading workspace...`, while the client `useOperation()` effect registered a request only after hydration. The provider then waited 120 ms before mounting the animated gauge. On a cold navigation this exposed a light empty Suspense fallback before the themed loader. This was a rendering/lifecycle issue rather than a styling issue.

## Implementation

- `app/layout.tsx` includes the shared critical loader stylesheet inside the initial HTML head. `app/fuel-loader-styles.ts` contains the existing Phase 3.1 gauge CSS; it is no longer split between a delayed client mount and stylesheet. The initial shell uses a solid midnight background. The SVG, logo, marks and animation geometry remain the Phase 3.1 design.
- `AdminProvider` determines whether the initial route is an admin, staff, protected record or authentication route during SSR. Its initial state mounts the shared `FuelGauge` ahead of application content in the actual response HTML. The body remains dark during bootstrap. The application is hidden and inert until the appropriate page is ready. The public home, marketing routes and similarly named public paths do not mount the bootstrap loader.
- `WorkspacePending` is a zero-markup route lifecycle marker. The old paragraph is removed, not concealed. Admin and login Suspense boundaries register an immediate route hold in a layout effect before paint and release that same identifier when the fallback unmounts. The existing gauge DOM is retained across bootstrap and overlapping operations, with no separate fallback visual.
- `WorkspaceReady` marks the completed shell or auth/error/404 page after its actual commit. It is not a timer. Existing server-side authorization and data loading still execute first. A valid session visiting `/login` now redirects server-side to the authorized workspace, rather than displaying the login form. Unauthenticated/expired sessions go directly to sign-in. Protected record routes remain non-streaming at the route boundary, preserving their real HTTP 404 denial behavior.
- Ordinary API actions have a 180 ms activation threshold. A visible API overlay allows a minimal 160 ms entry interval and a 240 ms exit. Bootstrap and route-fallback holds are immediate; no multi-second artificial delays are added. Ready content appears beneath the fading overlay and uses a subtle 240 ms reveal; reduced-motion preferences disable these animations. Existing concurrent operation accounting and dynamic messages are retained. Toasts appear after the overlay exits.
- Administrative error boundaries mark the error page ready so a failed request does not leave the gauge active. The error state is a matching dark branded card with a real full-page retry. If JavaScript never hydrates or bootstrap is still pending after 45 seconds, the inline CSS watchdog stops the waiting animation, presents a branded recovery message and provides a native reload link, independently of React. A request that later succeeds can still reveal normally.

## Verification

- TypeScript and Next.js production build passed with Node 24.22.3.
- All 27 backend/PostgreSQL checks passed, including bootstrap path isolation and independent concurrent operation IDs.
- Final clean full Chromium regression: 24/24 browser tests passed in 56.7 seconds, including five new bootstrap scenarios.
- Browser visual checks used real Chromium, with a cache-disabled hard reload at 220 ms latency and 75,000 bytes/s download (simulated 3G), delayed JavaScript requests, mobile width 390 px, desktop review, and screenshots before and after hydration. Application-controlled frame samples found no old text, no blank frames and no duplicate loader on tested initial/reload paths. A delayed authenticated hard reload had one gauge mount and zero visible login frames. A separate test of the fallback with JavaScript disabled and external CSS blocked verifies the critical loader CSS is delivered in the HTML; the watchdog reload link is tested independently.
- Tested unauthenticated deep link, authenticated login bypass, session expiration, lazy module navigation and logout. Prior login failure, concurrent report generation/export, timeout, cancellation, server-action transport error, upload, permission-denial and marketing/operational regression cases continue to run.
- An isolated process deliberately pointed at an unavailable database port (not the existing demo database) verified the error card, enabled retry option and zero active overlays following failure. No production data was accessed or changed by that test.

## Scope and limitations

No dependencies, migrations or changes to accounting, report contracts, stored records, business APIs, public-facing website design or existing permissions. The existing Phase 3.1 gauge instrument is unchanged; only the opaque bootstrap backdrop, lifecycle, reveal and error recovery have changed. Requests completed before the activation threshold do not flash an API loader. The browser still owns navigation before it receives any application HTML; a server/DNS failure before a response cannot be painted by Next.js. Browser recovery pages in that situation are outside application control. Tests use Chromium's simulated 3G conditions, not a physical cellular handset; the application-controlled visual sequence was verified on desktop and responsive mobile sizes.

The local preview remains at http://127.0.0.1:3346/admin. Hard-refresh to inspect the initial gauge; the previous plain-text fallback is removed. For deliberate slow-network inspection use browser DevTools throttling, not artificial production delays.
