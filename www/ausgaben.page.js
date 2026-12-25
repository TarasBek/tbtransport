"use strict";
(() => {
  // shim/pages/logic/expenses.ts
  var netOf = (x) => x.amount / (1 + (x.vat || 0) / 100);
  var vrDef = (cat, vat) => (+String(vat).replace(",", ".") || 0) > 0 && cat !== "Spesen/Essen" && cat !== "Unterkunft";
  var VIGC = {
    AT: ["\u0410\u0432\u0441\u0442\u0440\u0456\u044F", [["d1", "1 \u0434\u0435\u043D\u044C", "d", 1], ["d10", "10 \u0434\u043D\u0456\u0432", "d", 10], ["m2", "2 \u043C\u0456\u0441\u044F\u0446\u0456", "m", 2], ["y", "\u0420\u0456\u043A (\u0434\u043E 31.01)", "cal"]]],
    CZ: ["\u0427\u0435\u0445\u0456\u044F", [["d1", "1 \u0434\u0435\u043D\u044C", "d", 1], ["d10", "10 \u0434\u043D\u0456\u0432", "d", 10], ["d30", "30 \u0434\u043D\u0456\u0432", "d", 30], ["y", "\u0420\u0456\u043A (365 \u0434\u043D\u0456\u0432)", "d", 365]]],
    SK: ["\u0421\u043B\u043E\u0432\u0430\u0447\u0447\u0438\u043D\u0430", [["d1", "1 \u0434\u0435\u043D\u044C", "d", 1], ["d10", "10 \u0434\u043D\u0456\u0432", "d", 10], ["d30", "30 \u0434\u043D\u0456\u0432", "d", 30], ["y", "\u0420\u0456\u043A (365 \u0434\u043D\u0456\u0432)", "d", 365]]],
    HU: ["\u0423\u0433\u043E\u0440\u0449\u0438\u043D\u0430", [["d1", "1 \u0434\u0435\u043D\u044C", "d", 1], ["d10", "10 \u0434\u043D\u0456\u0432", "d", 10], ["m1", "\u041C\u0456\u0441\u044F\u0446\u044C", "m", 1], ["y", "\u0420\u0456\u043A (\u0434\u043E 31.01)", "cal"]]],
    SI: ["\u0421\u043B\u043E\u0432\u0435\u043D\u0456\u044F", [["d7", "7 \u0434\u043D\u0456\u0432", "d", 7], ["m1", "\u041C\u0456\u0441\u044F\u0446\u044C", "m", 1], ["m6", "6 \u043C\u0456\u0441\u044F\u0446\u0456\u0432", "m", 6], ["y", "\u0420\u0456\u043A (12 \u043C\u0456\u0441\u044F\u0446\u0456\u0432)", "m", 12]]],
    CH: ["\u0428\u0432\u0435\u0439\u0446\u0430\u0440\u0456\u044F", [["y", "\u0420\u0456\u043A (\u0434\u043E 31.01)", "cal"]]],
    BG: ["\u0411\u043E\u043B\u0433\u0430\u0440\u0456\u044F", [["d7", "7 \u0434\u043D\u0456\u0432", "d", 7], ["d30", "30 \u0434\u043D\u0456\u0432", "d", 30], ["m3", "3 \u043C\u0456\u0441\u044F\u0446\u0456", "m", 3], ["y", "\u0420\u0456\u043A (365 \u0434\u043D\u0456\u0432)", "d", 365]]],
    RO: ["\u0420\u0443\u043C\u0443\u043D\u0456\u044F", [["d1", "1 \u0434\u0435\u043D\u044C", "d", 1], ["d7", "7 \u0434\u043D\u0456\u0432", "d", 7], ["d30", "30 \u0434\u043D\u0456\u0432", "d", 30], ["d90", "90 \u0434\u043D\u0456\u0432", "d", 90], ["y", "12 \u043C\u0456\u0441\u044F\u0446\u0456\u0432", "m", 12]]],
    MD: ["\u041C\u043E\u043B\u0434\u043E\u0432\u0430", [["d7", "7 \u0434\u043D\u0456\u0432", "d", 7], ["d15", "15 \u0434\u043D\u0456\u0432", "d", 15], ["d30", "30 \u0434\u043D\u0456\u0432", "d", 30], ["d90", "90 \u0434\u043D\u0456\u0432", "d", 90], ["y", "\u0420\u0456\u043A (365 \u0434\u043D\u0456\u0432)", "d", 365]]]
  };
  var VIGK = ["AT", "CZ", "SK", "HU", "SI", "CH", "BG", "RO", "MD"];
  var pad = (n) => String(n).padStart(2, "0");
  var isoD = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  function vigEnd(c, t, from) {
    const C = VIGC[c];
    if (!C || !from || !/^\d{4}-\d{2}-\d{2}$/.test(from)) return "";
    const T = C[1].find((x) => x[0] === t);
    if (!T) return "";
    const p = from.split("-").map(Number), d = new Date(p[0], p[1] - 1, p[2], 12);
    if (T[2] === "d") {
      d.setDate(d.getDate() + (T[3] || 1) - 1);
      return isoD(d);
    }
    if (T[2] === "m") {
      const day = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + (T[3] || 1));
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, last));
      return isoD(d);
    }
    const vy = p[1] === 12 ? p[0] + 1 : p[0];
    return vy + 1 + "-01-31";
  }

  // shim/pages/ausgaben.js
  (function() {
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function(c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function pad2(n) {
      return String(n).padStart(2, "0");
    }
    function today() {
      var d = /* @__PURE__ */ new Date();
      return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    }
    function num(v) {
      v = parseFloat(String(v == null ? "" : v).replace(",", "."));
      return isNaN(v) ? null : v;
    }
    function eur(v) {
      return new Intl.NumberFormat("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0) + " \u20AC";
    }
    function eur0(v) {
      return new Intl.NumberFormat("de-AT", { maximumFractionDigits: 0 }).format(Math.round(v || 0)) + " \u20AC";
    }
    var CATS = [["Diesel", "\u26FD", 20], ["Maut/Vignette", "\u{1F6E3}\uFE0F", 20], ["Unterkunft", "\u{1F6CF}\uFE0F", 10], ["Parken", "\u{1F17F}\uFE0F", 20], ["Service/Reparatur", "\u{1F527}", 20], ["Reifen", "\u{1F6DE}", 20], ["Versicherung", "\u{1F6E1}\uFE0F", 0], ["Telefon/Internet", "\u{1F4F1}", 20], ["Software/B\xF6rse", "\u{1F4BB}", 20], ["Buchhaltung", "\u{1F4D2}", 20], ["Spesen/Essen", "\u{1F37D}\uFE0F", 10], ["Waschen", "\u{1F9FD}", 20], ["Sonstiges", "\u{1F4E6}", 20]];
    var CATUA = { "Diesel": "\u0414\u0438\u0437\u0435\u043B\u044C", "Maut/Vignette": "\u041C\u0438\u0442\u043E/\u0432\u0456\u043D\u044C\u0454\u0442\u043A\u0430", "Parken": "\u041F\u0430\u0440\u043A\u0443\u0432\u0430\u043D\u043D\u044F", "Service/Reparatur": "\u0421\u0435\u0440\u0432\u0456\u0441/\u0440\u0435\u043C\u043E\u043D\u0442", "Reifen": "\u0428\u0438\u043D\u0438", "Versicherung": "\u0421\u0442\u0440\u0430\u0445\u043E\u0432\u043A\u0430", "Telefon/Internet": "\u0422\u0435\u043B\u0435\u0444\u043E\u043D/\u0456\u043D\u0442\u0435\u0440\u043D\u0435\u0442", "Software/B\xF6rse": "\u041F\u0440\u043E\u0433\u0440\u0430\u043C\u0438/\u0431\u0456\u0440\u0436\u0430", "Buchhaltung": "\u0411\u0443\u0445\u0433\u0430\u043B\u0442\u0435\u0440\u0456\u044F", "Spesen/Essen": "\u0425\u0430\u0440\u0447\u0443\u0432\u0430\u043D\u043D\u044F/\u0434\u043E\u0431\u043E\u0432\u0456", "Unterkunft": "\u0416\u0438\u0442\u043B\u043E", "Waschen": "\u041C\u0438\u0439\u043A\u0430", "Sonstiges": "\u0406\u043D\u0448\u0435" };
    function catName(c) {
      return CATUA[c] || c;
    }
    var CATMAP = {};
    CATS.forEach(function(c) {
      CATMAP[c[0]] = { icon: c[1], vat: c[2] };
    });
    function vrNew(cat, vat) {
      var off = false;
      try {
        off = localStorage.getItem("tb_vr") === "0";
      } catch (e) {
      }
      return !off && vrDef(cat, vat);
    }
    var FUEL = { "Diesel": 1 };
    function vflag(c) {
      return String(c || "").toUpperCase().replace(/[A-Z]/g, function(ch) {
        return String.fromCodePoint(127397 + ch.charCodeAt(0));
      });
    }
    function isoD2(d) {
      return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
    }
    function vigReload() {
      try {
        localStorage.setItem("tb_vig", String(Date.now()));
      } catch (e) {
      }
      if (window.tbVigReload) window.tbVigReload();
    }
    function vigHint() {
      if (!F.vigC) return "";
      var s = F.vigMan ? "\u270F\uFE0F \u0414\u0430\u0442\u0443 \xAB\u0434\u043E\xBB \u0442\u0438 \u0437\u043C\u0456\u043D\u0438\u0432 \u0432\u0440\u0443\u0447\u043D\u0443." : "\u0414\u0430\u0442\u0430 \xAB\u0434\u043E\xBB \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0430 \u0437 \u0442\u0438\u043F\u0443 \u0456 \u0434\u0430\u0442\u0438 \xAB\u0437\xBB.";
      if (F.vigC === "AT" && (F.vigT === "m2" || F.vigT === "y")) s += " \u042F\u043A\u0449\u043E \u043A\u0443\u043F\u0438\u0432 2-\u043C\u0456\u0441\u044F\u0447\u043D\u0443 \u0447\u0438 \u0440\u0456\u0447\u043D\u0443 \u043E\u043D\u043B\u0430\u0439\u043D \u044F\u043A \u043F\u0440\u0438\u0432\u0430\u0442\u043D\u0430 \u043E\u0441\u043E\u0431\u0430, \u0432\u043E\u043D\u0430 \u0434\u0456\u0454 \u043B\u0438\u0448\u0435 \u0437 18-\u0433\u043E \u0434\u043D\u044F \u043F\u0456\u0441\u043B\u044F \u043F\u043E\u043A\u0443\u043F\u043A\u0438 \u2013 \u0442\u043E\u0434\u0456 \u0437\u043C\u0456\u043D\u0438 \xAB\u0414\u0456\u0454 \u0437\xBB.";
      if (F.vigC === "AT") s += ' <a href="https://evidenz.asfinag.at" target="_blank" rel="noopener" style="font-weight:800;color:#1d4f9c">\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0432 ASFINAG \u2197</a>';
      return s;
    }
    function vigRecalc() {
      if (F.vigMan) return;
      F.vigTo = vigEnd(F.vigC, F.vigT, F.vigFrom);
      var e = document.getElementById("vto");
      if (e) e.value = F.vigTo;
    }
    function vigBox() {
      var b = document.getElementById("vigbox");
      if (!b) return;
      if (F.cat !== "Maut/Vignette") {
        b.innerHTML = "";
        return;
      }
      var C = VIGC[F.vigC];
      b.innerHTML = '<div style="margin-top:12px;padding:12px;border:1px dashed #d8d3c9;border-radius:14px"><label style="margin-top:0">\u{1F6E3} \u0426\u0435 \u0432\u0456\u043D\u044C\u0454\u0442\u043A\u0430? \u041A\u0440\u0430\u0457\u043D\u0430</label><div class="cats"><button type="button" data-vc="" class="' + (!F.vigC ? "on" : "") + '">\u041D\u0456, \u043C\u0438\u0442\u043E / \u0456\u043D\u0448\u0435</button>' + VIGK.map(function(k) {
        return '<button type="button" data-vc="' + k + '" class="' + (F.vigC === k ? "on" : "") + '">' + vflag(k) + " " + esc(VIGC[k][0]) + "</button>";
      }).join("") + "</div>" + (C ? '<label>\u0422\u0438\u043F \u0432\u0456\u043D\u044C\u0454\u0442\u043A\u0438</label><div class="cats">' + C[1].map(function(t) {
        return '<button type="button" data-vt="' + t[0] + '" class="' + (F.vigT === t[0] ? "on" : "") + '">' + esc(t[1]) + "</button>";
      }).join("") + '</div><div class="g2"><div><label>\u0414\u0456\u0454 \u0437</label><input type="date" id="vfrom" value="' + esc(F.vigFrom) + '"></div><div><label>\u0414\u0456\u0454 \u0434\u043E</label><input type="date" id="vto" value="' + esc(F.vigTo) + '"></div></div><div class="hint" id="vhint" style="margin-top:6px">' + vigHint() + "</div>" : "") + "</div>";
      b.querySelectorAll("[data-vc]").forEach(function(x) {
        x.onclick = function() {
          var k = x.getAttribute("data-vc");
          F.vigC = k;
          if (k) {
            var ts = VIGC[k][1];
            if (!ts.some(function(t) {
              return t[0] === F.vigT;
            })) F.vigT = ts[ts.length - 1][0];
            if (!F.vigFrom) F.vigFrom = F.date;
            F.vigMan = false;
            vigRecalc();
          } else {
            F.vigT = "";
            F.vigFrom = "";
            F.vigTo = "";
            F.vigMan = false;
            F.vigFromSet = false;
          }
          vigBox();
        };
      });
      b.querySelectorAll("[data-vt]").forEach(function(x) {
        x.onclick = function() {
          F.vigT = x.getAttribute("data-vt");
          F.vigMan = false;
          vigRecalc();
          vigBox();
        };
      });
      var vf = document.getElementById("vfrom"), vt = document.getElementById("vto"), vh = function() {
        var h = document.getElementById("vhint");
        if (h) h.innerHTML = vigHint();
      };
      if (vf) vf.addEventListener("change", function() {
        F.vigFrom = vf.value;
        F.vigFromSet = true;
        vigRecalc();
        vh();
      });
      if (vt) vt.addEventListener("change", function() {
        F.vigTo = vt.value;
        F.vigMan = !!vt.value && vt.value !== vigEnd(F.vigC, F.vigT, F.vigFrom);
        if (!vt.value) {
          F.vigMan = false;
          vigRecalc();
        }
        vh();
      });
    }
    var PAYS = ["Karte", "Bar", "UTA", "\xDCberweisung"];
    var VATS = ["20", "19", "13", "10", "7", "0"];
    var LOG = null, LOGERR = "", LOGUID = null, LOGMONTH = "", EDIT = null;
    function blank() {
      return { date: today(), cat: "Diesel", vendor: "", amount: "", vat: "20", liters: "", pay: "Karte", odo: "", note: "", vigC: "", vigT: "", vigFrom: "", vigTo: "", vigMan: false, vigFromSet: false, vr: vrNew("Diesel", 20), vrMan: false };
    }
    var F = blank();
    async function col() {
      var db = await claude.use("db");
      return db.collection("data/users/" + LOGUID);
    }
    function toast(t) {
      var e = document.getElementById("toast");
      if (!e) {
        e = document.createElement("div");
        e.id = "toast";
        e.className = "toast";
        document.body.appendChild(e);
      }
      e.textContent = t;
      e.style.opacity = "1";
      clearTimeout(e._t);
      e._t = setTimeout(function() {
        e.style.opacity = "0";
      }, 3500);
    }
    async function init() {
      var db = null, u = null;
      try {
        db = await claude.use("db");
        u = await claude.use("user");
      } catch (e) {
      }
      if (!db || !u) {
        LOGERR = "\u0416\u0443\u0440\u043D\u0430\u043B \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u0443 \u0446\u044C\u043E\u043C\u0443 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434\u0456.";
        paint();
        return;
      }
      try {
        LOGUID = await u.id();
      } catch (e) {
      }
      if (!LOGUID) {
        LOGERR = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0438\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u0430\u043A\u0430\u0443\u043D\u0442.";
        paint();
        return;
      }
      var timer = setTimeout(function() {
        if (LOG === null) {
          LOGERR = "\u0416\u0443\u0440\u043D\u0430\u043B \u043F\u043E\u043A\u0438 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0432\u0441\u044F \u2013 \u043F\u0435\u0440\u0435\u0432\u0456\u0440 \u0456\u043D\u0442\u0435\u0440\u043D\u0435\u0442.";
          paint();
        }
      }, 1e4);
      db.collection("data/users/" + LOGUID).onSnapshot(function(snap) {
        clearTimeout(timer);
        LOGERR = "";
        LOG = snap.docs.filter(function(dc) {
          return dc.id !== "settings";
        }).map(function(dc) {
          var x = dc.data() || {};
          return { id: dc.id, date: x.date || "", cat: x.cat || "Sonstiges", vendor: x.vendor || "", vendorG: Array.isArray(x.vendorG) ? x.vendorG : null, amount: +x.amount || 0, vat: x.vat == null ? 20 : +x.vat, liters: +x.liters || 0, pay: x.pay || "", odo: +x.odo || 0, note: x.note || "", vr: x.vr == null ? vrDef(x.cat || "Sonstiges", x.vat == null ? 20 : x.vat) : !!x.vr, vigC: x.vigC || "", vigT: x.vigT || "", vigFrom: x.vigFrom || "", vigTo: x.vigTo || "", fileOn: !!x.fileOn, files: Array.isArray(x.files) ? x.files : [], created: x.created || "" };
        }).filter(function(x) {
          return x.date;
        }).sort(function(a, b) {
          return b.date.localeCompare(a.date) || String(b.created).localeCompare(String(a.created));
        });
        paint();
      }, function(e) {
        clearTimeout(timer);
        LOGERR = "\u041F\u043E\u043C\u0438\u043B\u043A\u0430 \u0436\u0443\u0440\u043D\u0430\u043B\u0443: " + (e && e.code || e);
        paint();
      });
    }
    function rows() {
      return (LOG || []).filter(function(x) {
        return !LOGMONTH || x.date.slice(0, 7) === LOGMONTH;
      });
    }
    var MYPOS = null, MYPLACE = "";
    try {
      var _lp = JSON.parse(localStorage.getItem("tb_lastpos") || "null");
      if (_lp && _lp.g) {
        MYPOS = _lp.g;
        MYPLACE = _lp.q || "";
      }
    } catch (e) {
    }
    var NEARCAT = { "Diesel": ["FUEL_STATION", "TRUCK_STOP"], "Maut/Vignette": ["FUEL_STATION", "REST_AREA"], "Parken": ["OPEN_CAR_PARKING_AREA", "PARKING_GARAGE", "TRUCK_STOP", "REST_AREA"], "Service/Reparatur": ["VEHICLE_REPAIR"], "Reifen": ["VEHICLE_REPAIR"], "Spesen/Essen": ["RESTAURANT", "REST_AREA", "TRUCK_STOP"], "Unterkunft": ["HOTEL_MOTEL"], "Waschen": ["CAR_WASH"] };
    function gmUrl(x) {
      var q = x.vendor || "";
      if (!q && x.vendorG) q = x.vendorG[0] + "," + x.vendorG[1];
      return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
    }
    function vgmUpd() {
      var a = document.getElementById("vgm");
      if (!a) return;
      if (F.vendor && String(F.vendor).trim()) {
        a.href = gmUrl(F);
        a.classList.remove("dis");
      } else {
        a.classList.add("dis");
        a.removeAttribute("href");
      }
    }
    function hav2(a, b) {
      var r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) * Math.sin(dn / 2);
      return 12742 * Math.asin(Math.sqrt(x));
    }
    function ttP(r) {
      var p = r && r.payload !== void 0 ? r.payload : r;
      if (typeof p === "string") {
        try {
          p = JSON.parse(p);
        } catch (e) {
        }
      }
      return p;
    }
    function ttErrTxt(e) {
      var c = e && e.code;
      if (c === "not_in_manifest" || c === "approval_required" || c === "not_granted" || c === "declined") return "\u041F\u043E\u0442\u0440\u0456\u0431\u0435\u043D \u0434\u043E\u0437\u0432\u0456\u043B \u043D\u0430 TomTom \u2013 \u0441\u043F\u0440\u043E\u0431\u0443\u0439 \u0449\u0435 \u0440\u0430\u0437 \u0456 \u0434\u043E\u0437\u0432\u043E\u043B\u044C.";
      return "TomTom \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0432 \u2013 \u0432\u043F\u0438\u0448\u0438 \u0432\u0440\u0443\u0447\u043D\u0443.";
    }
    function getPos() {
      return new Promise(function(res, rej) {
        if (!navigator.geolocation) return rej({ code: "nogeo" });
        navigator.geolocation.getCurrentPosition(function(p) {
          MYPOS = [p.coords.latitude, p.coords.longitude];
          res(MYPOS);
        }, function(e) {
          rej({ code: "geo", e });
        }, { enableHighAccuracy: true, timeout: 1e4, maximumAge: 12e4 });
      });
    }
    var LEAF = null;
    function leaflet() {
      if (window.L && L.map) return Promise.resolve(window.L);
      if (LEAF) return LEAF;
      LEAF = new Promise(function(res, rej) {
        var c = document.createElement("link");
        c.rel = "stylesheet";
        c.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";
        document.head.appendChild(c);
        var j = document.createElement("script");
        j.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
        j.onload = function() {
          res(window.L);
        };
        j.onerror = function() {
          LEAF = null;
          rej({ code: "leaflet" });
        };
        document.head.appendChild(j);
      });
      return LEAF;
    }
    function ttKey() {
      return window.TB_CONFIG && TB_CONFIG.TOMTOM_KEY || "";
    }
    async function revGeo(lat, lon) {
      var k = ttKey();
      if (k) {
        var r = await fetch("https://api.tomtom.com/search/2/reverseGeocode/" + lat + "," + lon + ".json?language=de-DE&key=" + encodeURIComponent(k));
        var j = await r.json();
        return j.addresses && j.addresses[0] && j.addresses[0].address || null;
      }
      var m = null;
      try {
        m = window.claude && claude.use ? await claude.use("mcp") : null;
      } catch (e) {
      }
      if (!m) return null;
      var p = ttP(await m.callTool("TomTom Maps", "tomtom-reverse-geocode", { position: [lon, lat] }, { cache: { staleTime: 864e5, gcTime: 864e5 } }));
      var f = p && p.features && p.features[0];
      return f && f.properties && f.properties.address || null;
    }
    async function poisNear(lat, lon) {
      var m = null;
      try {
        m = window.claude && claude.use ? await claude.use("mcp") : null;
      } catch (e) {
      }
      if (!m) return [];
      var p = ttP(await m.callTool("TomTom Maps", "tomtom-nearby", { position: [lon, lat], radius: 120, limit: 8 }, { cache: { staleTime: 864e5, gcTime: 864e5 } }));
      return (p && p.features || []).filter(function(f) {
        return f.properties && f.properties.poi && f.properties.poi.name;
      }).sort(function(a, b) {
        var ga = a.geometry.coordinates, gb = b.geometry.coordinates;
        return hav2([lat, lon], [ga[1], ga[0]]) - hav2([lat, lon], [gb[1], gb[0]]);
      }).slice(0, 6);
    }
    function addrLine(a) {
      if (!a) return "";
      var st = a.streetName ? a.streetName + (a.streetNumber ? " " + a.streetNumber : "") : "";
      return [st, [a.postalCode, a.municipality].filter(Boolean).join(" ")].filter(Boolean).join(", ") + (a.countryCode ? ", " + a.countryCode : "");
    }
    function mapPick(onPick) {
      var old = document.getElementById("mpk");
      if (old) old.remove();
      var w = document.createElement("div");
      w.id = "mpk";
      w.className = "mpk";
      w.innerHTML = '<div class="mtop"><input id="mpq" placeholder="\u0417\u043D\u0430\u0439\u0442\u0438 \u043C\u0456\u0441\u0442\u043E \u0430\u0431\u043E \u0430\u0434\u0440\u0435\u0441\u0443\u2026" autocomplete="off"><button type="button" id="mpgo">\u{1F50D}</button><button type="button" id="mpx" aria-label="\u0417\u0430\u043A\u0440\u0438\u0442\u0438">\u2715</button></div><div class="mmap"><div id="mpmap" style="position:absolute;inset:0"></div><svg class="mpin" viewBox="0 0 36 46"><path d="M18 45s15-15.6 15-27A15 15 0 0 0 3 18c0 11.4 15 27 15 27z" fill="#c93c3c" stroke="#fff" stroke-width="2"/><circle cx="18" cy="18" r="5.5" fill="#fff"/></svg><button type="button" class="mgps" id="mpgps" title="\u0414\u0435 \u044F">\u{1F4CD}</button></div><div class="mbot"><div class="maddr" id="mpaddr">\u041F\u043E\u0441\u0443\u043D\u044C \u043A\u0430\u0440\u0442\u0443 \u0442\u0430\u043A, \u0449\u043E\u0431 \u0448\u043F\u0438\u043B\u044C\u043A\u0430 \u0441\u0442\u043E\u044F\u043B\u0430 \u043D\u0430 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456</div><div class="mpois" id="mppois"></div><div class="mbtns"><button type="button" class="mno" id="mpno">\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438</button><button type="button" class="mok" id="mpok" disabled>\u2713 \u0412\u0441\u0442\u0430\u0432\u0438\u0442\u0438</button></div></div>';
      document.body.appendChild(w);
      var map = null, ADDR = null, POI = null, POIS = [], seq = 0, tmr = null, back = null;
      var gone = false, onPop = null;
      function close() {
        if (gone) return;
        gone = true;
        if (onPop) window.removeEventListener("popstate", onPop);
        try {
          if (map) map.remove();
        } catch (e) {
        }
        w.remove();
      }
      try {
        history.pushState({ mpk: 1 }, "");
        onPop = function() {
          back = null;
          close();
        };
        back = onPop;
        window.addEventListener("popstate", onPop);
      } catch (e) {
      }
      function quit() {
        if (back) {
          history.back();
        } else close();
      }
      w.querySelector("#mpx").onclick = quit;
      w.querySelector("#mpno").onclick = quit;
      var ae = w.querySelector("#mpaddr"), pe = w.querySelector("#mppois"), ok = w.querySelector("#mpok");
      function paint2() {
        var t = POI ? POI.properties.poi.name : "", a = addrLine(POI ? POI.properties.address : ADDR);
        ae.innerHTML = t ? esc(t) + "<small>" + esc(a) + "</small>" : esc(a || "\u23F3 \u0428\u0443\u043A\u0430\u044E \u0430\u0434\u0440\u0435\u0441\u0443\u2026");
        pe.innerHTML = POIS.map(function(f, i) {
          return '<button type="button" data-pi="' + i + '" class="' + (POI === f ? "on" : "") + '">' + esc(f.properties.poi.name) + "</button>";
        }).join("");
        pe.querySelectorAll("[data-pi]").forEach(function(b) {
          b.onclick = function() {
            var f = POIS[+b.getAttribute("data-pi")];
            POI = POI === f ? null : f;
            paint2();
          };
        });
        ok.disabled = !(ADDR || POI);
      }
      function lookup() {
        var c = map.getCenter(), s = ++seq;
        ADDR = null;
        POI = null;
        POIS = [];
        ok.disabled = true;
        ae.textContent = "\u23F3 \u0428\u0443\u043A\u0430\u044E \u0430\u0434\u0440\u0435\u0441\u0443\u2026";
        pe.innerHTML = "";
        clearTimeout(tmr);
        tmr = setTimeout(async function() {
          var a = null, ps = [];
          try {
            a = await revGeo(c.lat, c.lng);
          } catch (e) {
          }
          if (s !== seq) return;
          ADDR = a || { freeformAddress: c.lat.toFixed(5) + ", " + c.lng.toFixed(5) };
          if (!a) ADDR.streetName = c.lat.toFixed(5) + ", " + c.lng.toFixed(5);
          paint2();
          try {
            ps = await poisNear(c.lat, c.lng);
          } catch (e) {
          }
          if (s !== seq) return;
          POIS = ps;
          paint2();
        }, 450);
      }
      ok.onclick = function() {
        var c = map.getCenter(), g = POI ? [POI.geometry.coordinates[1], POI.geometry.coordinates[0]] : [c.lat, c.lng];
        var v = POI ? [POI.properties.poi.name, addrLine(POI.properties.address)].filter(Boolean).join(", ") : addrLine(ADDR);
        quit();
        onPick(v, [Math.round(g[0] * 1e5) / 1e5, Math.round(g[1] * 1e5) / 1e5]);
      };
      var start2 = F.vendorG || MYPOS || [48.2082, 16.3738], z = F.vendorG || MYPOS ? 16 : 12;
      leaflet().then(function(L2) {
        if (!document.body.contains(w)) return;
        map = L2.map(w.querySelector("#mpmap"), { zoomControl: false, attributionControl: true }).setView(start2, z);
        var k = ttKey(), osm = function() {
          return L2.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "\xA9 OpenStreetMap" });
        };
        var lay = k ? L2.tileLayer("https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=" + encodeURIComponent(k), { maxZoom: 22, tileSize: 256, attribution: "\xA9 TomTom" }) : osm(), bad = 0;
        lay.on("tileerror", function() {
          if (++bad === 3 && k) {
            map.removeLayer(lay);
            lay = osm().addTo(map);
          }
        });
        lay.addTo(map);
        map.on("moveend", lookup);
        lookup();
        if (!F.vendorG && !MYPOS) getPos().then(function(p) {
          map.setView(p, 16);
        }).catch(function() {
        });
      }).catch(function() {
        ae.textContent = "\u041A\u0430\u0440\u0442\u0430 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u043B\u0430\u0441\u044C \u2013 \u043F\u0435\u0440\u0435\u0432\u0456\u0440 \u0456\u043D\u0442\u0435\u0440\u043D\u0435\u0442.";
      });
      w.querySelector("#mpgps").onclick = function() {
        var b = this;
        b.textContent = "\u23F3";
        getPos().then(function(p) {
          b.textContent = "\u{1F4CD}";
          if (map) map.setView(p, 17);
        }).catch(function() {
          b.textContent = "\u{1F4CD}";
          ae.textContent = "\u041D\u0435\u043C\u0430\u0454 \u0434\u043E\u0441\u0442\u0443\u043F\u0443 \u0434\u043E GPS \u2013 \u0437\u043D\u0430\u0439\u0434\u0438 \u043C\u0456\u0441\u0446\u0435 \u043F\u043E\u0448\u0443\u043A\u043E\u043C \u0443\u0433\u043E\u0440\u0456.";
        });
      };
      var q = w.querySelector("#mpq");
      async function find() {
        var t = q.value.trim();
        if (t.length < 2 || !map) return;
        var m = null;
        try {
          m = window.claude && claude.use ? await claude.use("mcp") : null;
        } catch (e) {
        }
        if (!m) return;
        var mm = t.match(/(-?\d{1,2}[.,]\d+)\s*[,; ]\s*(-?\d{1,3}[.,]\d+)/);
        if (mm) {
          map.setView([parseFloat(mm[1].replace(",", ".")), parseFloat(mm[2].replace(",", "."))], 17);
          q.blur();
          return;
        }
        try {
          var c = map.getCenter(), p = ttP(await m.callTool("TomTom Maps", "tomtom-fuzzy-search", { query: t, limit: 1, position: [c.lng, c.lat] }, { cache: { staleTime: 6048e5, gcTime: 6048e5 } }));
          var g = p && p.features && p.features[0] && p.features[0].geometry && p.features[0].geometry.coordinates;
          if (g) {
            map.setView([g[1], g[0]], 16);
            q.blur();
          } else ae.textContent = "\u041D\u0435 \u0437\u043D\u0430\u0439\u0448\u043E\u0432 \xAB" + t + "\xBB.";
        } catch (e) {
          ae.textContent = ttErrTxt(e);
        }
      }
      w.querySelector("#mpgo").onclick = find;
      q.addEventListener("keydown", function(e) {
        if (e.key === "Enter") {
          e.preventDefault();
          find();
        }
      });
    }
    function vendorPicker() {
      var inp = document.querySelector('[data-f="vendor"]'), st = document.getElementById("vst");
      if (!inp) return;
      inp.setAttribute("autocomplete", "off");
      var dd = null, items = [], sel = 0, tmr = null, seq = 0;
      function close() {
        if (dd) {
          dd.remove();
          dd = null;
        }
      }
      function name(f) {
        var p = f.properties || {};
        return p.poi && p.poi.name || p.address && p.address.freeformAddress || "";
      }
      function addr(f) {
        var a = f.properties && f.properties.address || {};
        return [a.streetName ? a.streetName + (a.streetNumber ? " " + a.streetNumber : "") : "", [a.postalCode, a.municipality].filter(Boolean).join(" ")].filter(Boolean).join(", ") + (a.countryCode ? ", " + a.countryCode : "");
      }
      function pick(f) {
        var g = f.geometry && f.geometry.coordinates;
        close();
        var v = [name(f), addr(f)].filter(Boolean).join(", ");
        inp.value = v;
        F.vendor = v;
        F.vendorG = g ? [Math.round(g[1] * 1e5) / 1e5, Math.round(g[0] * 1e5) / 1e5] : null;
        vgmUpd();
        if (st) st.textContent = "\u2713 \u0412\u0438\u0431\u0440\u0430\u043D\u043E. \u041C\u043E\u0436\u0435\u0448 \u0437\u0432\u0456\u0440\u0438\u0442\u0438 \u0432 Google Maps.";
      }
      function draw() {
        close();
        if (!items.length) return;
        dd = document.createElement("div");
        dd.className = "ac";
        items.forEach(function(f, i) {
          var el = document.createElement("div");
          if (i === sel) el.className = "on";
          var b = document.createElement("b");
          b.textContent = name(f);
          var s = document.createElement("span");
          var g = f.geometry && f.geometry.coordinates, km = MYPOS && g ? hav2(MYPOS, [g[1], g[0]]) : null;
          s.textContent = addr(f) + (km !== null ? " \xB7 " + (km < 1 ? Math.round(km * 1e3) + " \u043C" : km.toFixed(1).replace(".", ",") + " \u043A\u043C") : "");
          el.appendChild(b);
          el.appendChild(s);
          el.addEventListener("pointerdown", function(e) {
            e.preventDefault();
            pick(f);
          });
          dd.appendChild(el);
        });
        inp.insertAdjacentElement("afterend", dd);
      }
      async function mcp() {
        var m = null;
        try {
          m = window.claude && claude.use ? await claude.use("mcp") : null;
        } catch (e) {
        }
        return m;
      }
      async function run(q) {
        var s = ++seq, m = await mcp();
        if (!m) {
          if (st) st.textContent = "\u041F\u043E\u0448\u0443\u043A \u043C\u0456\u0441\u0446\u044C \u0442\u0443\u0442 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u2013 \u0432\u043F\u0438\u0448\u0438 \u0432\u0440\u0443\u0447\u043D\u0443.";
          return;
        }
        var a = { query: q, typeahead: true, idxSet: "POI", limit: 7 };
        if (MYPOS) a.position = [MYPOS[1], MYPOS[0]];
        var p = null;
        try {
          p = ttP(await m.callTool("TomTom Maps", "tomtom-fuzzy-search", a, { cache: { staleTime: 864e5, gcTime: 864e5 } }));
        } catch (e) {
          if (s === seq && st) st.textContent = ttErrTxt(e);
          return;
        }
        if (s !== seq || document.activeElement !== inp) return;
        if (st) st.textContent = "";
        items = (p && p.features || []).filter(function(f) {
          return name(f);
        });
        sel = 0;
        draw();
      }
      inp.addEventListener("input", function(e) {
        if (!e.isTrusted) return;
        clearTimeout(tmr);
        seq++;
        var q = inp.value.trim();
        if (q.length < 3) {
          close();
          return;
        }
        tmr = setTimeout(function() {
          run(q);
        }, 350);
      });
      inp.addEventListener("keydown", function(e) {
        if (!dd) return;
        if (e.key === "ArrowDown") {
          sel = Math.min(sel + 1, items.length - 1);
          draw();
          e.preventDefault();
        } else if (e.key === "ArrowUp") {
          sel = Math.max(sel - 1, 0);
          draw();
          e.preventDefault();
        } else if (e.key === "Enter") {
          pick(items[sel]);
          e.preventDefault();
        } else if (e.key === "Escape") {
          close();
        }
      });
      inp.addEventListener("blur", function() {
        setTimeout(close, 200);
      });
      async function nearAt(pos, label) {
        var m = await mcp();
        if (!m) throw { code: "no_mcp" };
        if (st) st.textContent = "\u23F3 \u0428\u0443\u043A\u0430\u044E \u043F\u043E\u0440\u0443\u0447" + (label ? " \u0437 \xAB" + label + "\xBB" : "") + "\u2026";
        seq++;
        var cats = NEARCAT[F.cat], a = { position: [pos[1], pos[0]], radius: 3e3, limit: 8 }, p;
        if (cats) {
          a.poiCategories = cats;
          p = ttP(await m.callTool("TomTom Maps", "tomtom-nearby", a, { cache: false }));
        } else {
          p = ttP(await m.callTool("TomTom Maps", "tomtom-fuzzy-search", { query: F.vendor && F.vendor.trim() ? F.vendor.trim() : F.cat, position: [pos[1], pos[0]], radius: 3e3, idxSet: "POI", limit: 8 }, { cache: false }));
        }
        items = (p && p.features || []).filter(function(f) {
          return name(f);
        });
        items.sort(function(x, y) {
          var gx = x.geometry.coordinates, gy = y.geometry.coordinates;
          return hav2(pos, [gx[1], gx[0]]) - hav2(pos, [gy[1], gy[0]]);
        });
        sel = 0;
        if (items.length) {
          if (st) st.textContent = "\u0412\u0438\u0431\u0435\u0440\u0438 \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443:";
          inp.focus();
          draw();
        } else if (st) st.textContent = "\u041F\u043E\u0440\u0443\u0447 (3 \u043A\u043C) \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u2013 \u0432\u0432\u0435\u0434\u0438 \u043D\u0430\u0437\u0432\u0443.";
      }
      var vw = document.getElementById("vwhere"), vq = document.getElementById("vwq");
      if (window.tbHere && vq) window.tbHere(vq, function(f) {
        var g = f.geometry.coordinates;
        vq.value = g[1].toFixed(5) + ", " + g[0].toFixed(5);
        var gb = document.getElementById("vwgo");
        if (gb) gb.click();
      });
      function showWhere(txt) {
        vw.style.display = "flex";
        if (!vq.value) vq.value = MYPLACE;
        if (st) st.textContent = txt || "";
        vq.focus();
      }
      async function whereGo() {
        var q = vq.value.trim();
        if (q.length < 2) {
          vq.focus();
          return;
        }
        var b = document.getElementById("vwgo");
        b.disabled = true;
        try {
          var pos = null, mm = q.match(/(-?\d{1,2}[.,]\d+)\s*[,; ]\s*(-?\d{1,3}[.,]\d+)/) || q.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
          if (mm) pos = [parseFloat(mm[1].replace(",", ".")), parseFloat(mm[2].replace(",", "."))];
          else {
            var m = await mcp();
            if (!m) throw { code: "no_mcp" };
            if (st) st.textContent = "\u23F3 \u0428\u0443\u043A\u0430\u044E \xAB" + q + "\xBB\u2026";
            var g = ttP(await m.callTool("TomTom Maps", "tomtom-fuzzy-search", { query: q, idxSet: "Geo,PAD,Addr,Str", limit: 1 }, { cache: { staleTime: 6048e5, gcTime: 6048e5 } }));
            var c = g && g.features && g.features[0] && g.features[0].geometry && g.features[0].geometry.coordinates;
            if (c) pos = [c[1], c[0]];
          }
          if (!pos) {
            if (st) st.textContent = "\u041D\u0435 \u0437\u043D\u0430\u0439\u0448\u043E\u0432 \xAB" + q + "\xBB \u2013 \u0441\u043F\u0440\u043E\u0431\u0443\u0439 \u0456\u043D\u0430\u043A\u0448\u0435.";
            b.disabled = false;
            return;
          }
          MYPOS = pos;
          MYPLACE = q;
          try {
            localStorage.setItem("tb_lastpos", JSON.stringify({ g: pos, q }));
          } catch (e) {
          }
          await nearAt(pos, q);
        } catch (e) {
          if (st) st.textContent = e && e.code === "no_mcp" ? "\u041F\u043E\u0448\u0443\u043A \u043C\u0456\u0441\u0446\u044C \u0442\u0443\u0442 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u2013 \u0432\u043F\u0438\u0448\u0438 \u0432\u0440\u0443\u0447\u043D\u0443." : ttErrTxt(e);
        }
        b.disabled = false;
      }
      document.getElementById("vwgo").onclick = whereGo;
      vq.addEventListener("keydown", function(e) {
        if (e.key === "Enter") {
          e.preventDefault();
          whereGo();
        }
      });
      var mb = document.getElementById("vmapb");
      if (mb) mb.onclick = function() {
        close();
        mapPick(function(v, g) {
          inp.value = v;
          F.vendor = v;
          F.vendorG = g;
          vgmUpd();
          if (st) st.textContent = "\u2713 \u0412\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043E \u0437 \u043A\u0430\u0440\u0442\u0438. \u041C\u043E\u0436\u0435\u0448 \u0437\u0432\u0456\u0440\u0438\u0442\u0438 \u0432 Google Maps.";
        });
      };
      var wb = document.getElementById("vwhereb");
      if (wb) wb.onclick = function() {
        showWhere("\u0412\u043F\u0438\u0448\u0438, \u0434\u0435 \u0442\u0438: \u043C\u0456\u0441\u0442\u043E, \u0430\u0434\u0440\u0435\u0441\u0443 \u0430\u0431\u043E \u043A\u043E\u043E\u0440\u0434\u0438\u043D\u0430\u0442\u0438 (\u0443 Google Maps \u043D\u0430\u0442\u0438\u0441\u043D\u0438 \u043D\u0430 \u0442\u043E\u0447\u043A\u0443 \u0456 \u0441\u043A\u043E\u043F\u0456\u044E\u0439 \u0446\u0438\u0444\u0440\u0438).");
      };
      document.getElementById("vnear").onclick = async function() {
        var btn = this;
        btn.disabled = true;
        if (st) st.textContent = "\u23F3 \u0412\u0438\u0437\u043D\u0430\u0447\u0430\u044E, \u0434\u0435 \u0442\u0438\u2026";
        var pos = null;
        try {
          pos = await getPos();
        } catch (e) {
        }
        if (!pos) {
          btn.disabled = false;
          if (st) st.textContent = "GPS \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u2013 \u0432\u0438\u0431\u0435\u0440\u0438 \u043C\u0456\u0441\u0446\u0435 \u043D\u0430 \u043A\u0430\u0440\u0442\u0456.";
          var mb2 = document.getElementById("vmapb");
          if (mb2) mb2.click();
          return;
        }
        try {
          await nearAt(pos, "");
        } catch (e) {
          if (st) st.textContent = e && e.code === "no_mcp" ? "\u041F\u043E\u0448\u0443\u043A \u043C\u0456\u0441\u0446\u044C \u0442\u0443\u0442 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u2013 \u0432\u043F\u0438\u0448\u0438 \u0432\u0440\u0443\u0447\u043D\u0443." : ttErrTxt(e);
        }
        btn.disabled = false;
      };
    }
    function formHTML() {
      function inp(k, label, ph, type) {
        return "<div><label>" + label + '</label><input data-f="' + k + '" type="' + (type || "text") + '" value="' + esc(F[k]) + '" placeholder="' + esc(ph || "") + '"' + (type === "num" ? ' inputmode="decimal"' : "") + "></div>";
      }
      function sel(k, label, opts, fmt) {
        return "<div><label>" + label + '</label><select data-f="' + k + '">' + opts.map(function(o) {
          return '<option value="' + esc(o) + '"' + (String(F[k]) === String(o) ? " selected" : "") + ">" + esc(fmt ? fmt(o) : o) + "</option>";
        }).join("") + "</select></div>";
      }
      return '<div class="card"><h2 id="ftitle">\u041D\u043E\u0432\u0430 \u0432\u0438\u0442\u0440\u0430\u0442\u0430</h2><div class="hint" style="margin:0 0 4px">\u0411\u0430\u0447\u0438\u0448 \u043B\u0438\u0448\u0435 \u0442\u0438.</div>' + (window.TB_OCR && !EDIT ? '<button type="button" id="fscan" class="btn" style="width:100%;margin:6px 0 4px;background:#fff;color:var(--ink);border:1.5px solid var(--ink)">\u{1F4F7} \u0421\u043A\u0430\u043D\u0443\u0432\u0430\u0442\u0438 \u0447\u0435\u043A</button><div class="hint" style="margin:0 0 6px">\u0421\u0444\u043E\u0442\u043E\u0433\u0440\u0430\u0444\u0443\u0439 \u0447\u0435\u043A \u2013 \u0441\u0443\u043C\u0430, \u0434\u0430\u0442\u0430, \u043B\u0456\u0442\u0440\u0438 \u0439 \u041F\u0414\u0412 \u0432\u043F\u0438\u0448\u0443\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0456. \u0424\u043E\u0442\u043E \u043F\u0456\u0434\u0435 \u043D\u0430 \u0442\u0432\u0456\u0439 Google \u0414\u0438\u0441\u043A.</div>' : "") + '<label>\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u044F</label><div class="cats">' + CATS.map(function(c) {
        return '<button type="button" data-cat="' + esc(c[0]) + '" class="' + (F.cat === c[0] ? "on" : "") + '">' + c[1] + " " + esc(catName(c[0])) + "</button>";
      }).join("") + '</div><div id="vigbox"></div><div class="g2">' + inp("date", "\u0414\u0430\u0442\u0430", "", "date") + inp("amount", "\u0421\u0443\u043C\u0430 \u0437 \u041F\u0414\u0412 (Brutto), \u20AC", "84,50", "num") + '</div><div class="g2">' + sel("vat", "\u041F\u0414\u0412 (USt), %", VATS, function(v) {
        return v + " %";
      }) + sel("pay", "\u041E\u043F\u043B\u0430\u0442\u0430", PAYS) + '</div><label class="chk" id="vrrow" style="margin-top:10px"><input type="checkbox" id="fvr"' + (F.vr ? " checked" : "") + '> \u21A9\uFE0F \u041F\u0414\u0412 \u043F\u043E\u0432\u0435\u0440\u0442\u0430\u044E (Vorsteuer)</label><div id="calcvat" class="hint" style="margin-top:6px"></div><div class="vwrap">' + inp("vendor", "\u0414\u0435 / \u043F\u043E\u0441\u0442\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A", "\u043F\u043E\u0447\u043D\u0438 \u0432\u0432\u043E\u0434\u0438\u0442\u0438: OMV, Shell, ASFINAG \u2026") + '<div class="vtools"><button type="button" id="vnear">\u{1F4CD} \u041F\u043E\u0440\u0443\u0447 \u0437\u0456 \u043C\u043D\u043E\u044E</button><button type="button" id="vmapb">\u{1F5FA} \u0412\u0438\u0431\u0440\u0430\u0442\u0438 \u043D\u0430 \u043A\u0430\u0440\u0442\u0456</button><a id="vgm" class="dis" target="_blank" rel="noopener">\u{1F5FA} \u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0432 Google Maps \u2197</a></div><div class="vst" id="vst"></div><div id="vwhere" class="vwhere" style="display:none"><input id="vwq" placeholder="\u041C\u0456\u0441\u0442\u043E, \u0430\u0434\u0440\u0435\u0441\u0430 \u0430\u0431\u043E \u043A\u043E\u043E\u0440\u0434\u0438\u043D\u0430\u0442\u0438 \u0437 Google Maps"><button type="button" id="vwgo">\u0428\u0443\u043A\u0430\u0442\u0438</button></div></div><div class="g2">' + inp("odo", "\u041F\u0440\u043E\u0431\u0456\u0433, \u043A\u043C (\u043D\u0435\u043E\u0431\u043E\u0432\u02BC\u044F\u0437\u043A\u043E\u0432\u043E)", "123456", "num") + '<div></div></div><div id="fuelrow" class="g2"' + (FUEL[F.cat] ? "" : ' style="display:none"') + ">" + inp("liters", "\u041B\u0456\u0442\u0440\u0438", "52,3", "num") + '<div><label>\u0426\u0456\u043D\u0430 \u0437\u0430 \u043B\u0456\u0442\u0440</label><div class="lpr" id="lpr">\u2013</div></div></div>' + inp("note", "\u041F\u0440\u0438\u043C\u0456\u0442\u043A\u0430", "Rechnung-Nr. \u2026") + '<button type="button" id="fadd" class="btn" style="width:100%;margin-top:12px;background:var(--ink);color:#fff">+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0432\u0438\u0442\u0440\u0430\u0442\u0443</button><div id="feditbar" class="seg2" style="display:none;margin-top:12px"><button type="button" id="fsave" class="btn" style="background:var(--ink);color:#fff">\u{1F4BE} \u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438</button><button type="button" id="fcancel" class="no">\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438</button></div><div class="msg" id="fmsg"></div></div>';
    }
    function formCalc() {
      var a = num(F.amount), v = num(F.vat) || 0, el = document.getElementById("calcvat");
      var vrr = document.getElementById("vrrow"), vrc = document.getElementById("fvr");
      if (vrr) vrr.style.setProperty("display", v > 0 ? "flex" : "none", "important");
      if (vrc) vrc.checked = !!F.vr;
      if (el) el.textContent = !a ? "" : v <= 0 ? "\u0411\u0435\u0437 \u041F\u0414\u0412 \xB7 \u0443 \u0432\u0438\u0442\u0440\u0430\u0442\u0438 \u0439\u0434\u0435 " + eur(a) : F.vr ? "Netto " + eur(a / (1 + v / 100)) + " \xB7 \u041F\u0414\u0412 \u0434\u043E \u043F\u043E\u0432\u0435\u0440\u043D\u0435\u043D\u043D\u044F " + eur(a - a / (1 + v / 100)) : "\u041F\u0414\u0412 " + eur(a - a / (1 + v / 100)) + " \u043D\u0435 \u043F\u043E\u0432\u0435\u0440\u0442\u0430\u0454\u0442\u044C\u0441\u044F \xB7 \u0443 \u0432\u0438\u0442\u0440\u0430\u0442\u0438 \u0439\u0434\u0435 \u0432\u0441\u044F \u0441\u0443\u043C\u0430 " + eur(a);
      var l = num(F.liters), lp = document.getElementById("lpr");
      if (lp) lp.textContent = a && l ? (a / l).toFixed(3).replace(".", ",") + " \u20AC/\u043B" : "\u2013";
      var fr = document.getElementById("fuelrow");
      if (fr) fr.style.display = FUEL[F.cat] ? "" : "none";
    }
    function setForm() {
      ["date", "amount", "vendor", "odo", "liters", "note"].forEach(function(k) {
        var el = document.querySelector('[data-f="' + k + '"]');
        if (el) el.value = F[k] == null ? "" : F[k];
      });
      ["vat", "pay"].forEach(function(k) {
        var el = document.querySelector('[data-f="' + k + '"]');
        if (el) el.value = String(F[k]);
      });
      vgmUpd();
      var vs = document.getElementById("vst");
      if (vs) vs.textContent = "";
      document.querySelectorAll("[data-cat]").forEach(function(b) {
        b.classList.toggle("on", b.getAttribute("data-cat") === F.cat);
      });
      vigBox();
      formCalc();
    }
    var PENDING = null;
    async function scanReceipt() {
      var m = document.getElementById("fmsg"), r = await window.TB_OCR();
      if (!r) return;
      if (r.cat && CATMAP[r.cat] && r.cat !== F.cat) {
        F.cat = r.cat;
        F.vat = String(CATMAP[r.cat].vat);
        F.vr = vrNew(F.cat, F.vat);
      }
      ["date", "amount", "liters", "vendor", "pay"].forEach(function(k) {
        if (r[k]) F[k] = r[k];
      });
      if (r.vendor) F.vendorG = null;
      var odd = "";
      if (r.vat != null) {
        var v = String(r.vat).replace(",", ".");
        if (VATS.indexOf(String(Math.round(+v))) >= 0 && Math.round(+v) == +v) {
          F.vat = String(+v);
          F.vr = vrNew(F.cat, F.vat);
        } else odd = "USt " + r.vat + " %";
      }
      if (r.cur) {
        odd = (odd ? odd + " \xB7 " : "") + r.amount + " " + r.cur;
      }
      if (odd) F.note = (F.note ? F.note + " \xB7 " : "") + odd;
      PENDING = r.blob || null;
      setForm();
      var T = window.tbTr || function(x) {
        return x;
      };
      if (m) m.textContent = r.cur ? "\u26A0\uFE0F " + T("\u0427\u0435\u043A \u043D\u0435 \u0432 \u0454\u0432\u0440\u043E \u2013 \u043F\u0435\u0440\u0435\u0432\u0435\u0434\u0438 \u0441\u0443\u043C\u0443 \u0432 \u0454\u0432\u0440\u043E \u043F\u0435\u0440\u0435\u0434 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F\u043C") + " (" + r.cur + ")" : T("\u041F\u0435\u0440\u0435\u0432\u0456\u0440 \u0434\u0430\u043D\u0456 \u0439 \u043D\u0430\u0442\u0438\u0441\u043D\u0438 \xAB\u0414\u043E\u0434\u0430\u0442\u0438 \u0432\u0438\u0442\u0440\u0430\u0442\u0443\xBB.");
    }
    function bindForm() {
      document.querySelectorAll("[data-f]").forEach(function(el) {
        el.addEventListener(el.tagName === "SELECT" ? "change" : "input", function(e) {
          var k = el.getAttribute("data-f");
          F[k] = el.value;
          if (k === "vat" && !F.vrMan) F.vr = vrNew(F.cat, F.vat);
          if (k === "vendor" && e.isTrusted) {
            F.vendorG = null;
            vgmUpd();
          }
          if (k === "date" && F.vigC && !F.vigFromSet) {
            F.vigFrom = F.date;
            vigRecalc();
            var vf = document.getElementById("vfrom");
            if (vf) vf.value = F.vigFrom;
          }
          formCalc();
        });
      });
      vendorPicker();
      document.querySelectorAll("[data-cat]").forEach(function(b) {
        b.onclick = function() {
          F.cat = b.getAttribute("data-cat");
          if (!EDIT) {
            F.vat = String(CATMAP[F.cat].vat);
          }
          if (!F.vrMan) F.vr = vrNew(F.cat, F.vat);
          if (!FUEL[F.cat]) F.liters = "";
          setForm();
        };
      });
      var vrc = document.getElementById("fvr");
      if (vrc) vrc.onchange = function() {
        F.vr = vrc.checked;
        F.vrMan = true;
        if (!EDIT) {
          try {
            localStorage.setItem("tb_vr", F.vr ? "1" : "0");
          } catch (e) {
          }
        }
        formCalc();
      };
      document.getElementById("fadd").onclick = function() {
        saveForm(false);
      };
      var sc = document.getElementById("fscan");
      if (sc) sc.onclick = scanReceipt;
      document.getElementById("fsave").onclick = function() {
        saveForm(true);
      };
      document.getElementById("fcancel").onclick = stopEdit;
    }
    function formData() {
      return { date: F.date, cat: F.cat, vendor: F.vendor || "", vendorG: F.vendorG || null, amount: num(F.amount), vat: num(F.vat) || 0, liters: FUEL[F.cat] ? num(F.liters) || 0 : 0, pay: F.pay || "", odo: num(F.odo) || 0, note: F.note || "", vr: (num(F.vat) || 0) > 0 && !!F.vr, vigC: F.cat === "Maut/Vignette" && F.vigC ? F.vigC : "", vigT: F.cat === "Maut/Vignette" && F.vigC ? F.vigT || "" : "", vigFrom: F.cat === "Maut/Vignette" && F.vigC ? F.vigFrom || "" : "", vigTo: F.cat === "Maut/Vignette" && F.vigC ? F.vigTo || "" : "" };
    }
    async function saveForm(isEdit) {
      var m = document.getElementById("fmsg"), d = formData();
      if (!d.date) {
        m.textContent = "\u0412\u043A\u0430\u0436\u0438 \u0434\u0430\u0442\u0443.";
        return;
      }
      if (d.amount === null) {
        m.textContent = "\u0412\u043F\u0438\u0448\u0438 \u0441\u0443\u043C\u0443.";
        return;
      }
      if (d.vigC && !d.vigTo) {
        m.textContent = "\u0412\u043A\u0430\u0436\u0438, \u0434\u043E \u044F\u043A\u043E\u0433\u043E \u0447\u0438\u0441\u043B\u0430 \u0434\u0456\u0454 \u0432\u0456\u043D\u044C\u0454\u0442\u043A\u0430.";
        return;
      }
      if (!LOGUID) {
        m.textContent = LOGERR || "\u0416\u0443\u0440\u043D\u0430\u043B \u0449\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u0442\u044C\u0441\u044F\u2026";
        return;
      }
      try {
        if (isEdit && EDIT) {
          await (await col()).doc(EDIT.id).update(d);
          m.textContent = "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u2713";
          stopEdit(true);
          vigReload();
        } else {
          d.created = (/* @__PURE__ */ new Date()).toISOString();
          var nid = "e" + Date.now().toString(36);
          await (await col()).doc(nid).set(d);
          m.textContent = "\u0414\u043E\u0434\u0430\u043D\u043E \u2713";
          if (PENDING && window.TB_ATTACH) {
            var pb = PENDING;
            PENDING = null;
            window.TB_ATTACH(nid, pb, d);
          }
          vigReload();
          var keep = F.cat;
          F = blank();
          F.cat = keep;
          F.vat = String(CATMAP[keep].vat);
          F.vr = vrNew(keep, F.vat);
          setForm();
        }
      } catch (e) {
        m.textContent = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438: " + (e && e.code || e);
      }
    }
    function startEdit(x) {
      var sb1 = document.getElementById("fscan");
      if (sb1) sb1.style.display = "none";
      EDIT = x;
      F = { date: x.date, cat: x.cat, vendor: x.vendor, vendorG: x.vendorG || null, amount: String(x.amount).replace(".", ","), vat: String(x.vat), liters: x.liters ? String(x.liters).replace(".", ",") : "", pay: x.pay, odo: x.odo ? String(x.odo) : "", note: x.note, vigC: x.vigC || "", vigT: x.vigT || "", vigFrom: x.vigFrom || "", vigTo: x.vigTo || "", vigMan: !!x.vigTo && x.vigTo !== vigEnd(x.vigC, x.vigT, x.vigFrom), vigFromSet: !!x.vigFrom, vr: x.vr, vrMan: true };
      setForm();
      document.getElementById("fadd").style.display = "none";
      document.getElementById("feditbar").style.display = "";
      document.getElementById("ftitle").textContent = "\u270F\uFE0F \u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u043D\u043D\u044F \u0432\u0438\u0442\u0440\u0430\u0442\u0438";
      document.getElementById("fmsg").textContent = "";
      document.getElementById("ftitle").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function stopEdit(keep) {
      var sb0 = document.getElementById("fscan");
      if (sb0) sb0.style.display = "";
      EDIT = null;
      var c = F.cat;
      F = blank();
      F.cat = c;
      F.vat = String(CATMAP[c].vat);
      F.vr = vrNew(c, F.vat);
      setForm();
      document.getElementById("fadd").style.display = "";
      document.getElementById("feditbar").style.display = "none";
      document.getElementById("ftitle").textContent = "\u041D\u043E\u0432\u0430 \u0432\u0438\u0442\u0440\u0430\u0442\u0430";
      if (keep !== true) document.getElementById("fmsg").textContent = "";
    }
    function paint() {
      var box = document.getElementById("list");
      if (!box) return;
      if (LOGERR && !LOG) {
        box.innerHTML = '<div class="cl mute">' + esc(LOGERR) + "</div>";
        return;
      }
      if (LOG === null) {
        box.innerHTML = '<div class="cl mute">\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u044E\u2026</div>';
        return;
      }
      var months = {};
      LOG.forEach(function(x) {
        months[x.date.slice(0, 7)] = 1;
      });
      var ms = Object.keys(months).sort().reverse();
      var R = rows(), br = 0, ne = 0, lit = 0, fuelEur = 0, bycat = {};
      R.forEach(function(x) {
        br += x.amount;
        ne += netOf(x);
        if (x.cat === "Diesel") {
          lit += x.liters;
          fuelEur += x.amount;
        }
        bycat[x.cat] = (bycat[x.cat] || 0) + x.amount;
      });
      var cons = "";
      var dz = R.filter(function(x) {
        return x.cat === "Diesel" && x.odo && x.liters;
      }).sort(function(a, b) {
        return a.odo - b.odo;
      });
      if (dz.length >= 2) {
        var km = dz[dz.length - 1].odo - dz[0].odo, l = dz.slice(1).reduce(function(s, x) {
          return s + x.liters;
        }, 0);
        if (km > 0) cons = (l / km * 100).toFixed(1).replace(".", ",") + " \u043B/100 \u043A\u043C";
      }
      var sel = '<select id="month"><option value="">\u0423\u0441\u0456 \u043C\u0456\u0441\u044F\u0446\u0456</option>' + ms.map(function(m) {
        return '<option value="' + m + '"' + (m === LOGMONTH ? " selected" : "") + ">" + new Intl.DateTimeFormat("uk-UA", { month: "long", year: "numeric" }).format(/* @__PURE__ */ new Date(m + "-15T12:00:00")) + "</option>";
      }).join("") + "</select>";
      var maxc = Math.max.apply(null, [1].concat(Object.keys(bycat).map(function(k) {
        return bycat[k];
      })));
      var cats = Object.keys(bycat).sort(function(a, b) {
        return bycat[b] - bycat[a];
      }).map(function(k) {
        return '<div class="crow"><span>' + (CATMAP[k] ? CATMAP[k].icon : "\u{1F4E6}") + " " + esc(catName(k)) + '</span><div class="cbar"><i style="width:' + (bycat[k] / maxc * 100).toFixed(1) + '%"></i></div><b>' + eur0(bycat[k]) + "</b></div>";
      }).join("");
      var list = R.length ? R.map(function(x) {
        var d = /* @__PURE__ */ new Date(x.date + "T12:00:00");
        return '<div class="jrow"><div class="jd">' + new Intl.DateTimeFormat("uk-UA", { day: "2-digit", month: "2-digit" }).format(d) + '</div><div class="jm"><b>' + (CATMAP[x.cat] ? CATMAP[x.cat].icon : "\u{1F4E6}") + " " + esc(catName(x.cat)) + (x.vendor ? " \xB7 " + esc(x.vendor) : "") + (x.vendor ? '<a class="vmap" href="' + esc(gmUrl(x)) + '" target="_blank" rel="noopener">\u{1F4CD} \u043A\u0430\u0440\u0442\u0430</a>' : "") + "</b><small>Netto " + eur(netOf(x)) + " \xB7 USt " + x.vat + " %" + (x.vat > 0 && !x.vr ? " (\u043D\u0435 \u043F\u043E\u0432\u0435\u0440\u0442\u0430\u044E)" : "") + (x.liters ? " \xB7 " + String(x.liters).replace(".", ",") + " \u043B \xB7 " + (x.amount / x.liters).toFixed(3).replace(".", ",") + " \u20AC/\u043B" : "") + (x.vigC && x.vigTo ? " \xB7 " + vflag(x.vigC) + " \u0432\u0456\u043D\u044C\u0454\u0442\u043A\u0430 \u0434\u043E " + x.vigTo.split("-").reverse().join(".") : "") + (x.pay ? " \xB7 " + esc(x.pay) : "") + (x.note ? " \xB7 " + esc(x.note) : "") + '</small></div><div class="jp"><b>' + eur(x.amount) + '</b></div><div class="jact"><button type="button" class="jx" data-edit="' + x.id + '">\u270F\uFE0F</button><button type="button" class="jx" data-del="' + x.id + '">\u2715</button></div><div class="jgs"><button type="button" class="gsrow again" data-tbf="' + x.id + '">\u{1F4CE} \u0427\u0435\u043A' + (x.files.length ? " (" + x.files.length + ")" : "") + "</button></div></div>";
      }).join("") : '<div class="cl mute">\u0412\u0438\u0442\u0440\u0430\u0442 \u043F\u043E\u043A\u0438 \u043D\u0435\u043C\u0430\u0454.</div>';
      box.innerHTML = '<div class="jhead" style="margin-top:0;padding-top:0;border-top:0">' + sel + '<span class="mute" style="font-size:13px">\u0437\u0430\u043F\u0438\u0441\u0456\u0432: ' + R.length + '</span></div><div class="jsum"><div><b>' + eur0(br) + "</b><span>Brutto</span></div><div><b>" + eur0(ne) + "</b><span>Netto</span></div><div><b>" + eur0(br - ne) + "</b><span>Vorsteuer</span></div><div><b>" + (lit ? (fuelEur / lit).toFixed(2).replace(".", ",") : "\u2013") + "</b><span>\u20AC/\u043B \u0434\u0438\u0437\u0435\u043B\u044C</span></div></div>" + (lit ? '<div class="hint" style="text-align:center">\u0414\u0438\u0437\u0435\u043B\u044C: ' + Math.round(lit) + " \u043B \xB7 " + eur0(fuelEur) + (cons ? " \xB7 \u0441\u0435\u0440\u0435\u0434\u043D\u044F \u0432\u0438\u0442\u0440\u0430\u0442\u0430 " + cons : "") + "</div>" : "") + (cats ? '<div class="cats2">' + cats + "</div>" : "") + '<div class="jlist">' + list + "</div>";
      var ms2 = document.getElementById("month");
      if (ms2) ms2.onchange = function() {
        LOGMONTH = ms2.value;
        paint();
      };
      box.querySelectorAll("[data-edit]").forEach(function(b) {
        b.onclick = function() {
          var x = LOG.find(function(r) {
            return r.id === b.getAttribute("data-edit");
          });
          if (x) startEdit(x);
        };
      });
      box.querySelectorAll("[data-tbf]").forEach(function(b) {
        b.onclick = function() {
          var x = LOG.find(function(r) {
            return r.id === b.getAttribute("data-tbf");
          });
          if (x && window.TB_FILES) TB_FILES(x.id, catName(x.cat) + " " + eur(x.amount));
        };
      });
      box.querySelectorAll("[data-del]").forEach(function(b) {
        b.onclick = function() {
          var x = LOG.find(function(r) {
            return r.id === b.getAttribute("data-del");
          });
          if (x) askDelete(x);
        };
      });
    }
    function modal(icon, title, body, okHtml, onOk) {
      var old = document.getElementById("jmodal");
      if (old) old.remove();
      var m = document.createElement("div");
      m.id = "jmodal";
      m.className = "jmodal";
      m.innerHTML = '<div class="jbox" role="dialog" aria-modal="true"><div class="jicon">' + icon + "</div><h3>" + title + "</h3>" + body + '<div class="jbtns"><button type="button" class="jcancel">\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438</button>' + okHtml + "</div></div>";
      document.body.appendChild(m);
      function close() {
        m.remove();
        document.removeEventListener("keydown", key);
      }
      function key(e) {
        if (e.key === "Escape") close();
      }
      document.addEventListener("keydown", key);
      m.addEventListener("click", function(e) {
        if (e.target === m) close();
      });
      m.querySelector(".jcancel").onclick = close;
      m.querySelector(".jok").addEventListener("click", function() {
        setTimeout(close, 30);
        onOk();
      });
      m.querySelector(".jcancel").focus();
    }
    function askDelete(x) {
      modal(
        "\u{1F5D1}",
        "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0446\u044E \u0432\u0438\u0442\u0440\u0430\u0442\u0443?",
        "<p><b>" + esc(catName(x.cat)) + (x.vendor ? " \xB7 " + esc(x.vendor) : "") + "</b><br>" + x.date.split("-").reverse().join(".") + " \xB7 " + eur(x.amount) + '</p><p class="mute" style="font-size:14px">' + (x.files.length ? "\u0411\u0443\u0434\u0435 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E \u0437 \u0436\u0443\u0440\u043D\u0430\u043B\u0443 \u0440\u0430\u0437\u043E\u043C \u0456\u0437 \u0447\u0435\u043A\u0430\u043C\u0438." : "\u0411\u0443\u0434\u0435 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E \u0437 \u0436\u0443\u0440\u043D\u0430\u043B\u0443.") + " \u0426\u0435 \u043D\u0435 \u043C\u043E\u0436\u043D\u0430 \u0441\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438.</p>",
        '<button type="button" class="jok">\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438</button>',
        async function() {
          try {
            await (await col()).doc(x.id).delete();
          } catch (e) {
          }
          try {
            var as = x.files.length ? await claude.use("assets") : null;
            if (as) for (var i = 0; i < x.files.length; i++) await as.delete(x.files[i].id);
          } catch (e) {
          }
          if (x.vigC) vigReload();
        }
      );
    }
    var root = document.getElementById("root");
    async function start() {
      root.innerHTML = '<div class="wrap"><div class="foot" style="margin-top:40px">\u2026</div></div>';
      var u = null;
      try {
        u = window.claude && claude.use ? await claude.use("user") : null;
      } catch (e) {
      }
      var ok = false;
      if (u) {
        try {
          ok = !!await Promise.resolve(u.isOwner && u.isOwner());
        } catch (e) {
        }
      }
      if (!ok) {
        root.innerHTML = '<div class="wrap"><div class="card" style="margin-top:40px;text-align:center">\u{1F512} \u041F\u0440\u0438\u0432\u0430\u0442\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430.</div></div>';
        return;
      }
      root.innerHTML = '<div class="wrap ed"><div class="homebar"><a class="homebtn" href="status.html#edit-xdb74p99pkx74x">\u{1F3E0} \u0413\u043E\u043B\u043E\u0432\u043D\u0430</a></div><div class="edhead"><div class="who">\u{1F4B6} \u0412\u0438\u0442\u0440\u0430\u0442\u0438<small>\u0411\u0430\u0447\u0438\u0448 \u043B\u0438\u0448\u0435 \u0442\u0438</small></div><a href="fahrtenbuch.html">\u{1F4D2} Fahrtenbuch \u2192</a></div><div id="tbvig"></div>' + formHTML() + '<div class="card"><h2>\u0412\u0438\u0442\u0440\u0430\u0442\u0438</h2><div id="list"></div></div><details class="tbhelp"><summary>\u24D8 \u042F\u043A \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F</summary><div class="hint">Netto \u0456 Vorsteuer \u0440\u0430\u0445\u0443\u044E\u0442\u044C\u0441\u044F \u0437 \u0441\u0443\u043C\u0438 \u0442\u0430 \u0441\u0442\u0430\u0432\u043A\u0438 \u041F\u0414\u0412. \u0414\u043B\u044F \u0441\u0442\u0440\u0430\u0445\u043E\u0432\u043A\u0438 \u0432 \u0410\u0432\u0441\u0442\u0440\u0456\u0457 \u0441\u0442\u0430\u0432\u043A\u0430 0 % (Vorsteuer \u043D\u0435 \u0432\u0456\u0434\u043D\u0456\u043C\u0430\u0454\u0442\u044C\u0441\u044F).</div></details></div>';
      bindForm();
      formCalc();
      paint();
      init();
    }
    start();
  })();
})();
