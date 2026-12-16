# Garmin Workouts - backend setup (~10 min, one time)

Same pattern as the meal planner: a Google Sheet behind an Apps Script web app.
Your logged sets live in the Sheet and sync to every device that has the app open
with the same URL + passcode.

## 1. Make the Sheet + script

1. Go to https://sheets.new to create a blank Google Sheet. Name it "Garmin Workouts".
2. Extensions > Apps Script. Delete the sample `Code.gs` contents.
3. Paste in the full contents of `apps-script/Code.gs` from this folder. Save (disk icon).
4. In the editor, pick the function `setup` from the dropdown and click Run.
   Accept the Google permission prompt the first time. This creates the "Store" tab.

## 2. Set a passcode

1. In the Apps Script editor: Project Settings (gear, left) > Script properties > Add script property.
2. Name: `APP_PASSCODE`  Value: anything you'll remember (e.g. a word + number). Save.
   This keeps the public URL from being writable by anyone who finds it.

## 3. Deploy the web app

1. Deploy (top right) > New deployment > gear > Web app.
2. Execute as: **Me**. Who has access: **Anyone**. Deploy.
3. Copy the Web app URL. It ends in `/exec`. That's your endpoint.

To change the code later: paste the new `Code.gs`, then Deploy > Manage deployments >
pencil > New version. Keep the same deployment so the `/exec` URL does not change.

## 4. Host the app (so it opens on your phone)

The app is a single file: `app/index.html`. Two options:

- **GitHub Pages (recommended, like meal-prep):** create a new repo (e.g. `garmin-workouts`),
  put `index.html` at the root, enable Pages (Settings > Pages > Deploy from branch > main > /root).
  Open `https://jimbodini19.github.io/garmin-workouts/` on your phone and Add to Home Screen.
- **Quick test:** just open `app/index.html` in a browser. It works fully; sync just needs
  the hosted URL to be reachable from your phone.

## 5. Connect the app

1. Open the app, tap the **Sync** tab.
2. Paste the `/exec` URL and your passcode. Tap **Save & sync now**.
3. The dot by the title goes green when it's syncing. Do the same on your other device.

That's it. Log sets on the Program tab; they upload automatically. Export any day to
Garmin JSON with the button at the top of each day. The **Backup** box on the Sync tab
is a copy-paste safety net if you ever want one off-device.

## Notes

- First device to sync seeds the Sheet. After that, whichever device saved most recently wins
  per data section (logs / saved workouts / builder).
- No passcode set yet = the app still works locally on each device, just not synced.
- The Sheet is hand-editable if you ever want to poke at it; column A is the key, column B the JSON.
