/**
 * tomatophish POS backend: a Google Apps Script web app bound to the master
 * workbook ("tomatophish POS — inventory & sales").
 *
 * Reads:  FAIRS, FAIR_STOCK, INVENTORY, SALES, SALE_ITEMS
 * Writes: SALES, SALE_ITEMS (new sales, voids), FAIRS (closing a fair)
 *
 * Every request needs the collective PIN, stored in Script Properties as PIN.
 * Setup steps are in the README.
 */

var SHEETS = {
  fairs: "FAIRS",
  stock: "FAIR_STOCK",
  inventory: "INVENTORY",
  sales: "SALES",
  items: "SALE_ITEMS",
};

function doGet(e) {
  return handle_(function () {
    var p = e.parameter || {};
    checkPin_(p.pin);
    if (p.action === "ping") return { ok: true };
    if (p.action === "fairs") return listFairs_();
    if (p.action === "fair") return getFair_(p.id);
    throw new Error("Unknown action");
  });
}

function doPost(e) {
  return handle_(function () {
    var body = JSON.parse(e.postData.contents || "{}");
    checkPin_(body.pin);
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (body.action === "logSale") return logSale_(body.sale);
      if (body.action === "voidSale") return voidSale_(body.saleId, body.reason);
      if (body.action === "closeFair") return closeFair_(body.fairId, body.countedCash);
      throw new Error("Unknown action");
    } finally {
      lock.releaseLock();
    }
  });
}

/* ------------------------------------------------------------------ helpers */

function handle_(fn) {
  var out;
  try {
    out = { data: fn() };
  } catch (err) {
    out = { error: err && err.message === "unauthorized" ? "unauthorized" : String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function checkPin_(pin) {
  var real = PropertiesService.getScriptProperties().getProperty("PIN");
  if (!real || String(pin || "") !== String(real)) throw new Error("unauthorized");
}

function sheet_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error("Missing tab " + name);
  return sh;
}

function rows_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues();
}

function ymd_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd");
  return String(v || "");
}

function iso_(v) {
  if (v instanceof Date) return v.toISOString();
  var d = new Date(v);
  return isNaN(d) ? String(v || "") : d.toISOString();
}

function num_(v) {
  if (typeof v === "number") return v;
  var n = parseFloat(String(v || "").replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? null : n;
}

function str_(v) {
  return v == null ? "" : String(v).trim();
}

/** Turns a Drive share link into an image URL the app can show. */
function imageUrl_(v) {
  var s = str_(v);
  if (!s) return "";
  var m = s.match(/\/d\/([\w-]{20,})/) || s.match(/[?&]id=([\w-]{20,})/);
  return m ? "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w600" : s;
}

/* -------------------------------------------------------------------- reads */

function listFairs_() {
  return rows_(SHEETS.fairs)
    .filter(function (r) { return str_(r[0]); })
    .map(function (r) {
      return {
        id: str_(r[0]),
        name: str_(r[1]) || str_(r[0]),
        date: ymd_(r[2]),
        location: str_(r[3]),
        status: str_(r[4]) || "Upcoming",
        startingCash: num_(r[5]) || 0,
        countedCash: num_(r[6]),
        revenue: num_(r[8]) || 0,
        salesCount: num_(r[9]) || 0,
      };
    });
}

function inventoryByCode_() {
  var map = {};
  var links = imageLinks_();
  rows_(SHEETS.inventory).forEach(function (r) {
    var code = str_(r[0]);
    if (!code) return;
    map[code] = { artist: str_(r[1]), name: str_(r[2]), type: str_(r[3]), price: r[7], pwyw: /^y/i.test(str_(r[8])), image: links[code] || r[9] };
  });
  return map;
}

/**
 * Photo links from INVENTORY's Image URL column. A Drive file chip only shows
 * the file name as its value, so the link is read from the chip itself through
 * the Sheets API. Kept for 5 minutes so the booth site stays quick.
 */
function imageLinks_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get("img-links");
  if (hit) return JSON.parse(hit);
  var out = {};
  try {
    var url = "https://sheets.googleapis.com/v4/spreadsheets/" + SpreadsheetApp.getActive().getId() +
      "?includeGridData=true" +
      "&ranges=" + encodeURIComponent(SHEETS.inventory + "!A2:A") +
      "&ranges=" + encodeURIComponent(SHEETS.inventory + "!J2:J") +
      "&fields=" + encodeURIComponent("sheets.data(startColumn,rowData.values(formattedValue,hyperlink,chipRuns.chip.richLinkProperties.uri))");
    var res = JSON.parse(UrlFetchApp.fetch(url, { headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() } }).getContentText());
    var data = res.sheets[0].data;
    var codeCol = data.filter(function (d) { return !d.startColumn; })[0] || {};
    var imgCol = data.filter(function (d) { return d.startColumn === 9; })[0] || {};
    var codes = codeCol.rowData || [], imgs = imgCol.rowData || [];
    for (var i = 0; i < codes.length; i++) {
      var code = str_(((codes[i].values || [])[0] || {}).formattedValue);
      var cell = ((imgs[i] || {}).values || [])[0] || {};
      var link = cell.hyperlink || "";
      (cell.chipRuns || []).forEach(function (run) {
        var uri = run.chip && run.chip.richLinkProperties && run.chip.richLinkProperties.uri;
        if (uri) link = uri;
      });
      if (!link && /^https?:/.test(str_(cell.formattedValue))) link = str_(cell.formattedValue);
      if (code && link) out[code] = link;
    }
  } catch (err) {
    // Without photos the site still works; it shows the placeholder.
  }
  cache.put("img-links", JSON.stringify(out), 300);
  return out;
}

function getFair_(fairId) {
  var fair = listFairs_().filter(function (f) { return f.id === fairId; })[0];
  if (!fair) throw new Error("Fair not found: " + fairId);
  SpreadsheetApp.flush();
  var inv = inventoryByCode_();

  // FAIR_STOCK: Fair ID | Item code | QTY | Notes | Artist | Item name | Price | Sold | QTY LEFT
  var items = rows_(SHEETS.stock)
    .filter(function (r) { return str_(r[0]) === fairId && str_(r[1]); })
    .map(function (r) {
      var code = str_(r[1]);
      var base = inv[code] || {};
      var priceCell = r[6];
      var price = typeof priceCell === "number" ? priceCell : null;
      var priceText = price == null ? str_(priceCell) : "";
      if (base.pwyw || /pwyw|pay what/i.test(priceText)) { price = null; priceText = "PWYW"; }
      // "$2 or free with miffy purchase": sell at $2, keep the words as a note.
      if (price == null && priceText !== "PWYW" && num_(priceText) != null) price = num_(priceText);
      if (price == null && !priceText) price = num_(base.price);
      var left = r[8];
      return {
        code: code,
        artist: str_(r[4]) || base.artist || "",
        name: str_(r[5]) || base.name || code,
        type: base.type || "",
        price: price,
        priceText: price == null ? priceText || undefined : undefined,
        qtyLeft: typeof left === "number" ? left : null,
        notes: [str_(r[3]), price != null && priceText && priceText !== "PWYW" ? priceText : ""].filter(String).join(" · ") || undefined,
        imageUrl: imageUrl_(base.image) || undefined,
      };
    });

  var names = {};
  items.forEach(function (i) { names[i.code] = i.name; });

  var lines = {};
  rows_(SHEETS.items).forEach(function (r) {
    if (str_(r[1]) !== fairId) return;
    var id = str_(r[0]);
    (lines[id] = lines[id] || []).push({
      code: str_(r[2]),
      artist: str_(r[3]),
      name: names[str_(r[2])] || (inv[str_(r[2])] || {}).name || str_(r[2]),
      qty: num_(r[4]) || 1,
      listPrice: num_(r[5]),
      price: num_(r[6]) || 0,
      priceNote: str_(r[7]) || undefined,
    });
  });

  var sales = rows_(SHEETS.sales)
    .filter(function (r) { return str_(r[1]) === fairId && str_(r[0]); })
    .map(function (r) {
      var id = str_(r[0]);
      return {
        id: id,
        fairId: fairId,
        time: iso_(r[2]),
        customer: str_(r[3]),
        method: str_(r[4]) || "Cash",
        total: num_(r[5]) || 0,
        status: str_(r[6]) === "Voided" ? "Voided" : "Completed",
        voidReason: str_(r[7]) || undefined,
        cashReceived: num_(r[8]),
        changeGiven: num_(r[9]),
        lines: lines[id] || [],
      };
    })
    .sort(function (a, b) { return a.time < b.time ? 1 : -1; });

  return { fair: fair, items: items, sales: sales };
}

/* ------------------------------------------------------------------- writes */

function findRow_(name, col, value) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var vals = sh.getRange(2, col, last - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) if (str_(vals[i][0]) === value) return i + 2;
  return -1;
}

/** Writes below the last row that has a value in column A (formulas elsewhere don't count). */
function appendRows_(name, rows) {
  if (!rows.length) return;
  var sh = sheet_(name);
  var colA = sh.getRange("A:A").getValues();
  var last = colA.length;
  while (last > 1 && !str_(colA[last - 1][0])) last--;
  sh.getRange(last + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function logSale_(sale) {
  if (!sale || !sale.id || !sale.fairId) throw new Error("Bad sale");
  if (findRow_(SHEETS.sales, 1, sale.id) > 0) return { duplicate: true }; // retry of a sale already saved

  var fair = listFairs_().filter(function (f) { return f.id === sale.fairId; })[0];
  if (!fair) throw new Error("Fair not found: " + sale.fairId);
  if (fair.status === "Closed") throw new Error("This fair is closed");

  var voided = sale.status === "Voided";
  appendRows_(SHEETS.sales, [[
    sale.id, sale.fairId, new Date(sale.time), sale.customer || "", sale.method, sale.total,
    voided ? "Voided" : "Completed", voided ? sale.voidReason || "" : "",
    sale.method === "Cash" && sale.cashReceived != null ? sale.cashReceived : "",
    sale.method === "Cash" && sale.changeGiven != null ? sale.changeGiven : "",
    "",
  ]]);
  appendRows_(SHEETS.items, (sale.lines || []).map(function (l) {
    return [
      sale.id, sale.fairId, l.code, l.artist, l.qty,
      l.listPrice == null ? "" : l.listPrice, l.price, l.priceNote || "",
      Math.round(l.qty * l.price * 100) / 100, voided ? "Yes" : "No",
    ];
  }));
  return { ok: true };
}

function voidSale_(saleId, reason) {
  var row = findRow_(SHEETS.sales, 1, saleId);
  if (row < 0) throw new Error("Sale not found: " + saleId);
  var sh = sheet_(SHEETS.sales);
  sh.getRange(row, 7, 1, 2).setValues([["Voided", reason || ""]]);
  var items = sheet_(SHEETS.items);
  var last = items.getLastRow();
  if (last >= 2) {
    var ids = items.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (str_(ids[i][0]) === saleId) items.getRange(i + 2, 10).setValue("Yes");
  }
  return { ok: true };
}

function closeFair_(fairId, countedCash) {
  var row = findRow_(SHEETS.fairs, 1, fairId);
  if (row < 0) throw new Error("Fair not found: " + fairId);
  var sh = sheet_(SHEETS.fairs);
  sh.getRange(row, 5).setValue("Closed");
  sh.getRange(row, 7, 1, 2).setValues([[countedCash, new Date()]]);
  return { ok: true };
}
