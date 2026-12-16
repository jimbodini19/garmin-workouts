# Garmin Workouts

Mobile-first workout app for Jimbo's 6-Week Hypertrophy Program. Log your sets at the
gym, they sync across devices, and export any day as Garmin Connect JSON. Same
backend pattern as the meal planner (Apps Script + a Google Sheet).

## The model

- **Program tab:** the 6-week program (Mon Push / Wed Legs+Core / Fri Pull+Arms), week
  and day pickers, per-set weight + reps logging. The Garmin export for each day uses your
  latest logged weight per exercise (falls back to the plan).
- **Builder tab:** build an arbitrary workout from the full verified exercise catalog and
  export it to Garmin JSON. Carries the same SDK exerciseName mapping as before.
- **Sync tab:** backend URL + passcode, plus a copy-paste backup box.

## Architecture

1. `app/index.html` - the whole app, one self-contained file. Local-first: everything
   works on one device with no backend. Three localStorage keys mirror to the backend:
   `workoutHub.logs` (set logs), `garminBuilder.saved`, `garminBuilder.current`.
2. `apps-script/Code.gs` - Apps Script web app, a passcode-gated key/value store in a
   Google Sheet ("Store" tab: key | json | updatedAt). Actions: getAll, save, saveMany, ping.
   Key column pinned to plain text and normalized on compare (Sheets date-coercion trap).
3. `apps-script/SETUP.md` - the one-time deploy steps (make the Sheet, set APP_PASSCODE,
   deploy the web app, host the HTML, connect the app).

## Sync behavior

- On load, if a backend is configured, the app pulls `getAll` and adopts any section whose
  remote `updatedAt` is newer than local. Every edit stamps `updatedAt` and pushes (debounced).
- Failed pushes queue in localStorage and retry on the next load. The dot by the title shows
  state: green ok, amber busy, red error, grey local-only.
- Last-write-wins per section (logs / saved / builder), which is right for a single user on
  two devices.

## Deploy

- Backend: deploy per `apps-script/SETUP.md` (Jimmy, one time). The `/exec` URL goes in the
  app's Sync tab, not baked into the file.
- App: host `app/index.html` on GitHub Pages (suggested repo `garmin-workouts`), or open the
  file directly to test. Dark mode, mobile-first, Add to Home Screen on the phone.

## Live deployment (2026-12-16)

- Backend: deployed as a web app from the "Garmin Workouts" Google Sheet in the guidedgrowthmktg.com Google account (Execute as Me, access Anyone, Version 1). Endpoint is baked into the app as DEFAULT_ENDPOINT:
  `https://script.google.com/macros/s/AKfycbwSfF6DO7fNaouMsBQNDoTcYEvZaVeVwnjLDXHn1R58J00lB4qZ1G0u7x5eFr2uIf4/exec`
- Sheet: https://docs.google.com/spreadsheets/d/1H_x6bplobqXStr31HpbXQknhOT_bSn2aeaw_iRwTmjU/edit
- App repo: github.com/jimbodini19/garmin-workouts (public). Push with `bash deploy.sh` from the Mac Terminal; pushes are blocked from the Cowork sandbox.
- APP_PASSCODE is set by Jimmy in Script properties and typed into the app's Sync tab on each device. It is not stored in this folder.

## Replaces

The old desktop-only "Garmin Workouts" Cowork artifact (localStorage, no sync, no backup).
This version is the phone-first, synced successor.
