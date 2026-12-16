/**
 * Garmin Workouts - Apps Script backend
 * A tiny passcode-gated key/value store so your logged sets sync between your
 * phone (at the gym) and desktop, and survive a cleared browser.
 *
 * Storage: this spreadsheet, one tab "Store" with three columns:
 *   key | json | updatedAt
 * Keys the app uses: "logs" (every set you log), "saved" (builder saved
 * workouts), "builder" (the in-progress builder workout), "prefs".
 *
 * API: POST JSON {action, passcode, key, json, updatedAt} to the /exec URL.
 *   action "getAll"  -> { ok, apiVersion, items:[{key,json,updatedAt}], serverTime }
 *   action "save"    -> upsert one key          { ok, key }
 *   action "saveMany"-> upsert many (items:[])  { ok, saved }
 *   action "ping"    -> { ok, apiVersion, locked }
 *
 * Script property (Project Settings > Script properties):
 *   APP_PASSCODE   once set, required on every call. Enter it in the app's Settings.
 *
 * Deploy: paste this file, Deploy > New deployment > Web app, Execute as "Me",
 * Who has access "Anyone". Copy the /exec URL into the app's Settings. To update
 * later: paste, then Manage deployments > pencil > New version (keeps the URL).
 */

var API_VERSION = 1;
var STORE = 'Store';
var HEADERS = ['key', 'json', 'updatedAt'];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, STORE, HEADERS);
  var s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  return 'ready';
}

function ensureSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sh.setFrozenRows(1);
  // Pin the key column to plain text so keys that look like numbers/dates stay strings.
  sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@');
  return sh;
}

function store_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(STORE) || ensureSheet_(ss, STORE, HEADERS);
}

// Normalize a key cell; a value Sheets coerced to Date/number comes back a string.
function keyStr_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(v);
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }

function authorized_(req) {
  var code = prop_('APP_PASSCODE');
  return !code || String(req.passcode || '') === code;
}

function doGet(e) {
  return json_({ ok: true, apiVersion: API_VERSION, locked: !!prop_('APP_PASSCODE') });
}

function doPost(e) {
  var req;
  try { req = JSON.parse((e.postData && e.postData.contents) || '{}'); }
  catch (err) { return json_({ error: 'bad request' }); }
  if (req.action === 'ping') return json_({ ok: true, apiVersion: API_VERSION, locked: !!prop_('APP_PASSCODE') });
  if (!authorized_(req)) return json_({ error: 'passcode required', auth: true });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var action = req.action;
    if (action === 'getAll') return json_(getAll_());
    if (action === 'save') return json_(saveOne_(req.key, req.json, req.updatedAt));
    if (action === 'saveMany') return json_(saveMany_(req.items || []));
    return json_({ error: 'unknown action: ' + action });
  } catch (err) {
    return json_({ error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function getAll_() {
  var sh = store_();
  var items = [];
  if (sh.getLastRow() >= 2) {
    var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
    var seen = {};
    // Walk bottom-up so the newest duplicate row wins, then skip older ones.
    for (var i = vals.length - 1; i >= 0; i--) {
      var k = keyStr_(vals[i][0]);
      if (!k || seen[k]) continue;
      seen[k] = 1;
      items.push({ key: k, json: String(vals[i][1] || ''), updatedAt: String(vals[i][2] || '') });
    }
  }
  return { ok: true, apiVersion: API_VERSION, items: items, serverTime: now_() };
}

function findRow_(sh, key) {
  if (sh.getLastRow() < 2) return -1;
  var keys = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < keys.length; i++) {
    if (keyStr_(keys[i][0]) === String(key)) return i + 2;
  }
  return -1;
}

function saveOne_(key, jsonStr, updatedAt) {
  if (!key) return { error: 'key required' };
  var sh = store_();
  var row = [String(key), String(jsonStr == null ? '' : jsonStr), updatedAt || now_()];
  var idx = findRow_(sh, key);
  if (idx > 0) sh.getRange(idx, 1, 1, 3).setValues([row]);
  else { sh.appendRow(row); sh.getRange(sh.getLastRow(), 1).setNumberFormat('@'); }
  return { ok: true, key: key };
}

function saveMany_(items) {
  var n = 0;
  items.forEach(function (it) { if (it && it.key) { saveOne_(it.key, it.json, it.updatedAt); n++; } });
  return { ok: true, saved: n };
}

// One-time cleanup: collapse any duplicate key rows, keeping the newest.
function cleanupStore() {
  var sh = store_();
  if (sh.getLastRow() < 2) return 'nothing to clean';
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  var byKey = {};
  vals.forEach(function (r) { if (r[0] !== '') byKey[keyStr_(r[0])] = [keyStr_(r[0]), r[1], r[2]]; });
  var keep = Object.keys(byKey).map(function (k) { return byKey[k]; });
  sh.deleteRows(2, sh.getLastRow() - 1);
  sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@');
  if (keep.length) sh.getRange(2, 1, keep.length, 3).setValues(keep);
  return 'kept ' + keep.length + ' keys';
}

function now_() { return new Date().toISOString(); }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
