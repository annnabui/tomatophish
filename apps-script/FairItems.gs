/**
 * Fair tabs in the artists' file: fill in item details, and give new items a code.
 *
 * On every "[Fair ID] INVENTORY" tab (and TEMPLATE), artists pick an item in
 * Item Name, or type a new one. This script (which lives in the master workbook,
 * so artists can't see or change it):
 *
 *  - Existing item picked → fills Item Type, W, H and $ from the item list.
 *    Artists can then change them for that fair (e.g. a fair-only price).
 *  - New name typed, with a price → gives it that artist's next free code
 *    (EW-P after EW-O), adds it to the master INVENTORY tab and to the artists'
 *    Lists tab, so it can be picked at later fairs too.
 *  - Later changes on the tab where an item was first added (type, size, price,
 *    or fixing the name) are copied to INVENTORY and Lists.
 *
 * One-time setup: open Apps Script in the master workbook, choose
 * setupFairItemTrigger in the function menu, click Run and allow access.
 */

var ARTIST_FILE_ID = "1pXKqaNrQk5ZyAkWoNlpSfex4nnNu5YxP4B3eSfmEIsk";
var MASTER_FILE_ID = "1XAaStZr8s6m8iPyS6GAX9y8JjLCBxzTMhnccT3jT5iE";

// Fair tab columns (1-based): Artist | Item Code | Item Name | Item Type | W | H | $ | QTY | Notes
var F = { artist: 1, code: 2, name: 3, type: 4, w: 5, h: 6, price: 7, qty: 8, notes: 9 };
// Lists columns: A code | B artist | C name | D type | E W | F H | G $ | … K artist names | M pick name | N dropdown | O added on
var L = { code: 1, artist: 2, name: 3, type: 4, w: 5, h: 6, price: 7, artists: 11, pick: 13, dropdown: 14, origin: 15 };

function setupFairItemTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === "onArtistFileEdit" || fn === "processAllFairTabs") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("onArtistFileEdit").forSpreadsheet(ARTIST_FILE_ID).onEdit().create();
  ScriptApp.newTrigger("processAllFairTabs").timeBased().everyMinutes(10).create(); // safety net
  processAllFairTabs();
}

function isFairTab_(sh) { return / INVENTORY$/.test(sh.getName()) || sh.getName() === "TEMPLATE"; }

function onArtistFileEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (!isFairTab_(sh)) return;
  withLock_(function () { processTab_(sh, e); });
}

function processAllFairTabs() {
  withLock_(function () {
    SpreadsheetApp.openById(ARTIST_FILE_ID).getSheets().forEach(function (sh) {
      if (isFairTab_(sh)) processTab_(sh, null);
    });
  });
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try { fn(); } finally { lock.releaseLock(); }
}

/* --------------------------------------------------------------- main pass */

function processTab_(sh, e) {
  var last = sh.getLastRow();
  if (last < 2) return;
  var af = sh.getParent();
  var lists = af.getSheetByName("Lists");
  var master = SpreadsheetApp.openById(MASTER_FILE_ID);
  var inv = master.getSheetByName("INVENTORY");
  var tab = sh.getName();
  var db = readLists_(lists);

  // Fixing the name of an item that was first added on this tab renames it (no new code).
  if (e && e.range.getNumRows() === 1 && e.range.getNumColumns() === 1 && e.range.getColumn() === F.name &&
      e.oldValue && e.value && !db.byName[low_(e.value)] && !db.artists[low_(e.value)]) {
    var old = db.byName[low_(e.oldValue)];
    if (old && old.origin === tab) {
      renameItem_(lists, inv, db, old, s_(e.value));
      db = readLists_(lists);
    }
  }

  // Rows whose Item Name was just edited get fresh details from the list.
  var editedFrom = 0, editedTo = -1;
  if (e && e.range.getColumn() <= F.name && e.range.getLastColumn() >= F.name) {
    editedFrom = e.range.getRow();
    editedTo = e.range.getLastRow();
  }

  var rows = sh.getRange(2, 1, last - 1, 9).getValues();
  var prefixes = artistPrefixes_(master);
  var artist = "";

  for (var i = 0; i < rows.length; i++) {
    var rowNum = i + 2;
    var r = rows[i];
    var name = s_(r[F.name - 1]);
    if (!name) continue;
    if (db.artists[low_(name)]) { artist = name.toUpperCase(); continue; } // yellow header row

    var item = db.byName[low_(name)];
    var details = [r[F.type - 1], r[F.w - 1], r[F.h - 1], r[F.price - 1]];
    var blank = details.every(function (x) { return s_(x) === ""; });

    if (item) {
      var justPicked = rowNum >= editedFrom && rowNum <= editedTo;
      if (item.origin === tab && !justPicked) {
        // First added here: this row is the source of truth for the item's details.
        syncItem_(lists, inv, item, details);
      } else if (blank || (justPicked && item.origin !== tab)) {
        sh.getRange(rowNum, F.type, 1, 4).setValues([[item.type, item.w, item.h, item.price]]);
      }
      continue;
    }

    // A new item. Wait for a price so a half-typed name doesn't get a code.
    if (s_(r[F.price - 1]) === "" || !artist) continue;
    var prefix = prefixes[artist] || newPrefix_(master, artist, prefixes);
    var code = nextCode_(prefix, db.codes.concat(inventoryCodes_(inv)));
    var newItem = {
      code: code, artist: artist, name: name,
      type: s_(r[F.type - 1]), w: r[F.w - 1], h: r[F.h - 1], price: r[F.price - 1],
      notes: s_(r[F.notes - 1]),
    };
    appendInventory_(inv, newItem, tab);
    appendLists_(lists, db, newItem, tab);
    db = readLists_(lists);
  }
}

/* ---------------------------------------------------------------- helpers */

function s_(v) { return v == null ? "" : String(v).trim(); }
function low_(v) { return s_(v).toLowerCase(); }
function today_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMM d, yyyy"); }
function isPwyw_(v) { return /^pwyw$|pay what/i.test(s_(v)); }

/** Item Type text ("riso, prints") → the category used for filters in INVENTORY. */
function category_(raw) {
  var rules = [
    [/button|pin\b|pins/i, "Buttons"], [/sticker/i, "Stickers"], [/postcard/i, "Postcards"],
    [/poster/i, "Posters"], [/zine|book/i, "Books & zines"],
    [/jewel|earring|necklace|ring\b|bracelet|charm/i, "Jewelry"],
    [/bag|tote|pouch|fabric|textile/i, "Bags & fabric"],
    [/print|riso|litho|etching|woodblock|inkjet|screen/i, "Prints"],
  ];
  for (var i = 0; i < rules.length; i++) if (rules[i][0].test(raw || "")) return rules[i][1];
  return "Misc";
}

function readLists_(lists) {
  var v = lists.getRange(1, 1, Math.max(lists.getLastRow(), 2), L.origin).getValues();
  var db = { codes: [], byName: {}, artists: {}, rows: {}, dropdown: [], lastItemRow: 1, lastDropRow: 1 };
  for (var i = 1; i < v.length; i++) {
    var r = v[i];
    if (s_(r[L.artists - 1])) db.artists[low_(r[L.artists - 1])] = true;
    if (s_(r[L.dropdown - 1])) { db.dropdown.push({ row: i + 1, name: s_(r[L.dropdown - 1]) }); db.lastDropRow = i + 1; }
    var code = s_(r[L.code - 1]);
    if (!code) continue;
    db.codes.push(code);
    db.lastItemRow = i + 1;
    var it = {
      row: i + 1, code: code, artist: s_(r[L.artist - 1]), name: s_(r[L.pick - 1]) || s_(r[L.name - 1]),
      type: r[L.type - 1], w: r[L.w - 1], h: r[L.h - 1], price: r[L.price - 1], origin: s_(r[L.origin - 1]),
    };
    db.rows[code] = it;
    db.byName[low_(it.name)] = it;
  }
  return db;
}

/** ARTISTS tab in the master: A = artist, F = code prefix. */
function artistPrefixes_(master) {
  var sh = master.getSheetByName("ARTISTS");
  var out = {};
  if (sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(function (r) {
    if (s_(r[0]) && s_(r[5])) out[s_(r[0]).toUpperCase()] = s_(r[5]).toUpperCase();
  });
  return out;
}

/** An artist with no prefix yet gets the first letters of their name that no one else uses. */
function newPrefix_(master, artist, prefixes) {
  var taken = {};
  Object.keys(prefixes).forEach(function (k) { taken[prefixes[k]] = true; });
  var letters = artist.replace(/[^A-Z]/g, "") || "X";
  var p = letters.slice(0, 2);
  for (var n = 3; taken[p] && n <= letters.length; n++) p = letters.slice(0, n);
  for (var k = 2; taken[p]; k++) p = letters.slice(0, 2) + k;
  var sh = master.getSheetByName("ARTISTS");
  var names = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  var row = -1;
  for (var i = 0; i < names.length; i++) if (s_(names[i][0]).toUpperCase() === artist) row = i + 2;
  if (row < 0) { row = sh.getLastRow() + 1; sh.getRange(row, 1).setValue(artist); sh.getRange(row, 5).setValue("Yes"); }
  sh.getRange(row, 6).setValue(p);
  prefixes[artist] = p;
  return p;
}

/** Letters after the dash count A, B, … Z, AA…; digits after them (EW-C1) are ignored. */
function lettersToNum_(s) { var n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64); return n; }
function numToLetters_(n) { var s = ""; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function nextCode_(prefix, codes) {
  var max = 0;
  codes.forEach(function (c) {
    var m = String(c).toUpperCase().match(new RegExp("^" + prefix + "-([A-Z]+)"));
    if (m) max = Math.max(max, lettersToNum_(m[1]));
  });
  return prefix + "-" + numToLetters_(max + 1);
}

function inventoryCodes_(inv) {
  if (inv.getLastRow() < 2) return [];
  return inv.getRange(2, 1, inv.getLastRow() - 1, 1).getValues().map(function (r) { return s_(r[0]); }).filter(String);
}

/* ------------------------------------------------------------ INVENTORY */

function invValues_(it) {
  var pw = isPwyw_(it.price);
  return [it.code, it.artist, it.name, category_(s_(it.type)), s_(it.type), it.w, it.h, pw ? "" : it.price, pw ? "Yes" : "No"];
}

function appendInventory_(inv, it, tab) {
  var colA = inv.getRange("A:A").getValues();
  var last = colA.length;
  while (last > 1 && !s_(colA[last - 1][0])) last--;
  var row = invValues_(it).concat(["", "", it.notes || "", "first added by " + it.artist + " on " + tab + ", " + today_()]);
  inv.getRange(last + 1, 1, 1, 13).setValues([row]);
}

function findInvRow_(inv, code) {
  if (inv.getLastRow() < 2) return -1;
  var codes = inv.getRange(2, 1, inv.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < codes.length; i++) if (s_(codes[i][0]) === code) return i + 2;
  return -1;
}

/* ---------------------------------------------------------------- Lists */

function appendLists_(lists, db, it, tab) {
  var row = db.lastItemRow + 1;
  lists.getRange(row, L.code, 1, 7).setValues([[it.code, it.artist, it.name, s_(it.type), it.w, it.h, isPwyw_(it.price) ? "PWYW" : it.price]]);
  lists.getRange(row, L.pick).setValue(it.name);
  lists.getRange(row, L.origin).setValue(tab);
  lists.getRange(db.lastDropRow + 1, L.dropdown).setValue(it.name);
}

/** Copies type, size and price from the tab where the item was first added. */
function syncItem_(lists, inv, item, details) {
  var want = [s_(details[0]), details[1], details[2], isPwyw_(details[3]) ? "PWYW" : details[3]];
  var cur = [s_(item.type), item.w, item.h, item.price];
  if (JSON.stringify(cur) === JSON.stringify(want)) return;
  lists.getRange(item.row, L.type, 1, 4).setValues([want]);
  var r = findInvRow_(inv, item.code);
  if (r > 0) {
    var v = invValues_({ code: item.code, artist: item.artist, name: item.name, type: want[0], w: want[1], h: want[2], price: details[3] });
    inv.getRange(r, 4, 1, 6).setValues([v.slice(3, 9)]);
  }
}

function renameItem_(lists, inv, db, item, newName) {
  lists.getRange(item.row, L.name).setValue(newName);
  lists.getRange(item.row, L.pick).setValue(newName);
  db.dropdown.forEach(function (d) { if (d.name === item.name) lists.getRange(d.row, L.dropdown).setValue(newName); });
  var r = findInvRow_(inv, item.code);
  if (r > 0) inv.getRange(r, 3).setValue(newName);
}
