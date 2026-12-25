"use strict";
(() => {
  // ng/src/app/lib/trips.ts
  var norm = (s) => String(s).toLowerCase().replace(/ß/g, "ss").replace(/[łŁ]/g, "l").replace(/ø/g, "o").replace(/æ/g, "ae").replace(/đ/g, "d").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-'’.]/g, " ").replace(/\s+/g, " ").trim();
  function logSum(rows) {
    let km = 0, eur = 0, open = 0;
    rows.forEach((x) => {
      km += +(x.km || 0) || 0;
      eur += +(x.price || 0) || 0;
      if (!x.paid) open += +(x.price || 0) || 0;
    });
    return { n: rows.length, km, eur, open };
  }
  function addrVariants(q) {
    q = String(q).trim().replace(/\s+/g, " ");
    const v = [q];
    const m = q.match(
      /^(?:[A-Za-z]{1,3}[-\s]?)?(\d{4,5})\s+(.+?\s\d+[a-zA-Z]?(?:\/\d+)*)\s*,?\s+(.+)$/
    );
    if (m) v.push(m[2] + ", " + m[1] + " " + m[3]);
    const m2 = q.match(
      /^(.+?\s\d+[a-zA-Z]?(?:\/\d+)*)(?:\s*,\s*|\s+)(?:(?:[A-Za-z]{1,3}[-\s]?)?(\d{4,5})(?:\s*,\s*|\s+))?([^\d,]{2,})$/
    );
    if (m2 && !m) v.push(m2[1] + ", " + (m2[2] ? m2[2] + " " : "") + m2[3]);
    return v.filter((x, i) => v.indexOf(x) === i);
  }
  var ttSplit = (c) => {
    const m = String(c || "").match(/^(.*?),\s*([A-Za-z]{2})\s*$/);
    return m ? { city: m[1].trim(), cc: m[2].toUpperCase() } : { city: String(c || "").trim(), cc: "" };
  };
  var short = (s) => String(s || "").replace(/,\s*[A-Z]{2}$/, "");
  var viaClean = (v) => (v || []).map((p) => ({ c: String(p.c || "").trim(), a: String(p.a || "").trim() })).filter((p) => p.c || p.a);
  var viaTxt = (v) => viaClean(v).map((p) => p.c ? short(p.c) : p.a).join(" \u2192 ");
  var gmapQ = (c, a) => [String(a || "").trim(), String(c || "").trim()].filter(Boolean).join(", ");
  var gmapPlace = (c, a) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(gmapQ(c, a));
  function gmapRoute(x) {
    const w = viaClean(x.via).map((v) => gmapQ(v.c, v.a));
    return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(gmapQ(x.from, x.fromA)) + "&destination=" + encodeURIComponent(gmapQ(x.to, x.toA)) + (w.length ? "&waypoints=" + encodeURIComponent(w.join("|")) : "") + "&travelmode=driving";
  }

  // shim/pages/fahrtenbuch.js
  (function() {
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function(c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function pad(n) {
      return String(n).padStart(2, "0");
    }
    function today() {
      var d = /* @__PURE__ */ new Date();
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }
    var PL = null;
    function places() {
      if (PL) return PL;
      var PT = document.getElementById("places").textContent;
      if (!PT) return [];
      PL = PT.split("\n").map(function(l) {
        var p = l.split("|"), g = (p[2] || "").split(".");
        return { n: p[0], c: p[1], a: p[3] || "", g: g.length === 2 ? [parseInt(g[0], 36) / 100 - 90, parseInt(g[1], 36) / 100 - 90] : null, k: norm(p[0]), ka: p[3] ? norm(p[3]) : "" };
      });
      return PL;
    }
    var PIDX = null;
    function coordOf(label) {
      if (!label) return null;
      var L = places();
      if (!PIDX) {
        PIDX = {};
        for (var i = L.length - 1; i >= 0; i--) {
          var x = L[i];
          if (!x.g) continue;
          PIDX[x.k + "|" + x.c] = x.g;
          PIDX[x.k] = PIDX[x.k] || x.g;
          if (x.ka) {
            PIDX[x.ka + "|" + x.c] = x.g;
          }
        }
        for (var j = L.length - 1; j >= 0; j--) {
          if (L[j].g) PIDX[L[j].k] = L[j].g;
        }
      }
      var m = String(label).match(/^(.*?),\s*([A-Za-z]{2})\s*$/);
      if (m) return PIDX[norm(m[1]) + "|" + m[2].toUpperCase()] || PIDX[norm(m[1])] || null;
      return PIDX[norm(label)] || null;
    }
    function hav(a, b) {
      var R = 6371, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) * Math.sin(dn / 2);
      return 2 * R * Math.asin(Math.sqrt(x));
    }
    function nearestTo(pt) {
      var L = places(), best = null, bd = 36;
      for (var i = 0; i < 4e3 && i < L.length; i++) {
        var x = L[i];
        if (!x.g) continue;
        var d = hav(pt, x.g);
        if (d < bd) {
          bd = d;
          best = x;
        }
      }
      return best ? best.n + ", " + best.c : "";
    }
    function search(q) {
      q = norm(q.replace(/,\s*[A-Za-z]{2}$/, ""));
      if (q.length < 2) return [];
      var L = places(), pre = [], mid = [];
      for (var i = 0; i < L.length && pre.length < 8; i++) {
        var x = L[i];
        if (x.k.indexOf(q) === 0 || x.ka && x.ka.indexOf(q) === 0) pre.push(x);
        else if (mid.length < 8 && (x.k.indexOf(" " + q) >= 0 || x.k.indexOf(q) > 0 && q.length >= 4)) mid.push(x);
      }
      return pre.concat(mid).slice(0, 8);
    }
    var PZC = { A: "AT", AT: "AT", D: "DE", DE: "DE", CH: "CH", I: "IT", IT: "IT", F: "FR", FR: "FR", PL: "PL", CZ: "CZ", H: "HU", HU: "HU", SK: "SK", SLO: "SI", SI: "SI", HR: "HR", B: "BE", BE: "BE", NL: "NL", L: "LU", LU: "LU", E: "ES", ES: "ES", P: "PT", PT: "PT", DK: "DK", S: "SE", SE: "SE", N: "NO", NO: "NO", FIN: "FI", FI: "FI", GB: "GB", UK: "GB", RO: "RO", BG: "BG", SRB: "RS", RS: "RS", UA: "UA", LT: "LT", LV: "LV", EST: "EE", EE: "EE", IRL: "IE", IE: "IE", GR: "GR", BIH: "BA", BA: "BA", MNE: "ME", ME: "ME", NMK: "MK", MK: "MK", AL: "AL", MD: "MD", TR: "TR", CY: "CY", LI: "LI", FL: "LI" };
    function plzQ(v) {
      var m = String(v || "").trim().match(/^(?:([A-Za-z]{1,3})\s?[-–]?\s?)?(\d{2}-\d{3}|\d{3}\s\d{2}|\d{3,6})$/);
      if (!m) return null;
      var cc = m[1] ? PZC[m[1].toUpperCase()] : "";
      if (m[1] && !cc) return null;
      return { q: m[2], cc };
    }
    var PCC = null;
    function placeCC() {
      if (!PCC) {
        PCC = {};
        places().forEach(function(x) {
          PCC[x.c] = 1;
        });
      }
      return PCC;
    }
    function canonPlace(name, cc) {
      var k = norm(name), L = places();
      for (var i = 0; i < L.length; i++) {
        var x = L[i];
        if (x.c === cc && (x.k === k || x.ka === k)) return x.n;
      }
      return name;
    }
    async function plzSearch(P) {
      var m = null;
      try {
        m = window.claude && claude.use ? await claude.use("mcp") : null;
      } catch (e) {
      }
      if (!m) return null;
      var q = { query: P.q, typeahead: true, idxSet: "Geo", limit: 30 };
      if (P.cc) q.countries = [P.cc];
      var r = await m.callTool("TomTom Maps", "tomtom-fuzzy-search", q, { cache: { staleTime: 6048e5, gcTime: 6048e5 } });
      var p = r && r.payload !== void 0 ? r.payload : r;
      if (typeof p === "string") {
        try {
          p = JSON.parse(p);
        } catch (e) {
        }
      }
      var ok = placeCC(), want = P.q.replace(/\D/g, ""), seen = {}, out = [];
      (p && p.features || []).forEach(function(f) {
        var a = f.properties && f.properties.address || {}, g = f.geometry && f.geometry.coordinates;
        if (!a.municipality || !a.countryCode || !ok[a.countryCode] || !g) return;
        var pc = String(a.postalCode || "").split(",")[0].trim();
        if (!pc || pc.replace(/\D/g, "").indexOf(want) !== 0) return;
        var n = canonPlace(a.municipality, a.countryCode), k = n + "|" + a.countryCode + "|" + pc;
        if (seen[k]) return;
        seen[k] = 1;
        out.push({ n, c: a.countryCode, a: pc + (a.municipalitySubdivision && norm(a.municipalitySubdivision) !== norm(n) ? " \xB7 " + a.municipalitySubdivision : ""), pg: g });
      });
      return out.slice(0, 10);
    }
    async function addrSearch(q) {
      var m = null;
      try {
        m = window.claude && claude.use ? await claude.use("mcp") : null;
      } catch (e) {
      }
      if (!m) return [];
      var V = addrVariants(q), seen = {}, out = [];
      for (var i = 0; i < V.length && !out.length; i++) {
        var p = null;
        try {
          p = ttPay(await m.callTool("TomTom Maps", "tomtom-fuzzy-search", { query: V[i], typeahead: true, idxSet: "PAD,Addr,Str", limit: 6 }, { cache: { staleTime: 864e5, gcTime: 864e5 } }));
        } catch (e) {
          return out;
        }
        (p && p.features || []).forEach(function(f) {
          var a = f.properties && f.properties.address || {}, g = f.geometry && f.geometry.coordinates;
          if (!a.streetName || !a.municipality || !a.countryCode || !g) return;
          var st = a.streetName + (a.streetNumber ? " " + a.streetNumber : ""), k = st + "|" + a.postalCode + "|" + a.municipality;
          if (seen[k]) return;
          seen[k] = 1;
          out.push({ addr: true, n: st, c: a.countryCode, a: "\u{1F4CD} " + [a.postalCode, a.municipality].filter(Boolean).join(" ") + (a.streetNumber ? "" : " \xB7 \u0434\u043E\u043F\u0438\u0448\u0438 \u2116"), city: a.municipality, st, num: !!a.streetNumber, pg: g });
        });
      }
      return out.slice(0, 6);
    }
    function attachAC(inp) {
      inp.setAttribute("autocomplete", "off");
      var dd = null, items = [], sel = 0, pzT = null, pzSeq = 0, adT = null, adSeq = 0;
      function close() {
        if (dd) {
          dd.remove();
          dd = null;
        }
      }
      function pick(x) {
        if (!x) return;
        if (x.addr) {
          close();
          inp.value = x.city + ", " + x.c;
          inp.dispatchEvent(new Event("input"));
          var j = inp.getAttribute("data-j"), vi = inp.getAttribute("data-vi"), sf = j ? document.querySelector('[data-j="' + j + 'A"]') : vi != null ? document.querySelector('[data-vi="' + vi + '"][data-vk="a"]') : null;
          if (sf) {
            sf.value = x.st + (x.num ? "" : " ");
            sf.dispatchEvent(new Event("input"));
          }
          if (x.num) {
            if (j === "from" || j === "to") JF[j + "G"] = x.pg;
            else if (vi != null && JF.via && JF.via[vi]) JF.via[vi].g = x.pg;
          } else if (sf) {
            sf.focus();
            try {
              sf.setSelectionRange(sf.value.length, sf.value.length);
            } catch (e) {
            }
          }
          return;
        }
        inp.value = x.n + ", " + x.c;
        inp.dispatchEvent(new Event("input"));
        close();
        var j = inp.getAttribute("data-j");
        if (x.pg && (j === "from" || j === "to") && typeof JF !== "undefined" && !String(JF[j + "A"] || "").trim()) JF[j + "G"] = x.pg;
      }
      function draw() {
        close();
        if (!items.length) return;
        dd = document.createElement("div");
        dd.className = "ac";
        items.forEach(function(x, i) {
          var el = document.createElement("div");
          if (i === sel) el.className = "on";
          el.innerHTML = "<b>" + esc(x.n) + "</b>, " + esc(x.c) + (x.a ? "<span>" + esc(x.a) + "</span>" : "");
          el.addEventListener("pointerdown", function(e) {
            e.preventDefault();
            pick(x);
          });
          dd.appendChild(el);
        });
        inp.insertAdjacentElement("afterend", dd);
      }
      inp.addEventListener("input", function(e) {
        if (!e.isTrusted) return;
        clearTimeout(pzT);
        pzSeq++;
        var PZ = plzQ(inp.value);
        if (PZ) {
          var s = pzSeq;
          items = [];
          close();
          dd = document.createElement("div");
          dd.className = "ac";
          var w = document.createElement("div");
          w.textContent = "\u23F3 \u0428\u0443\u043A\u0430\u044E \u043C\u0456\u0441\u0442\u0430 \u0437 \u0456\u043D\u0434\u0435\u043A\u0441\u043E\u043C " + PZ.q + "\u2026";
          dd.appendChild(w);
          inp.insertAdjacentElement("afterend", dd);
          pzT = setTimeout(function() {
            plzSearch(PZ).then(function(r) {
              if (s !== pzSeq || document.activeElement !== inp) return;
              items = r || [];
              sel = 0;
              draw();
              if (!items.length) {
                dd = document.createElement("div");
                dd.className = "ac";
                var n = document.createElement("div");
                n.textContent = r === null ? "\u041F\u043E\u0448\u0443\u043A \u0437\u0430 \u0456\u043D\u0434\u0435\u043A\u0441\u043E\u043C \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u2013 \u0432\u043F\u0438\u0448\u0438 \u043D\u0430\u0437\u0432\u0443 \u043C\u0456\u0441\u0442\u0430." : "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u0437\u0430 \u0456\u043D\u0434\u0435\u043A\u0441\u043E\u043C " + PZ.q + ".";
                dd.appendChild(n);
                inp.insertAdjacentElement("afterend", dd);
              }
            }).catch(function() {
              if (s !== pzSeq) return;
              close();
              dd = document.createElement("div");
              dd.className = "ac";
              var n = document.createElement("div");
              n.textContent = "TomTom \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0432 \u2013 \u0441\u043F\u0440\u043E\u0431\u0443\u0439 \u0449\u0435 \u0440\u0430\u0437 \u0430\u0431\u043E \u0432\u043F\u0438\u0448\u0438 \u043D\u0430\u0437\u0432\u0443 \u043C\u0456\u0441\u0442\u0430.";
              dd.appendChild(n);
              inp.insertAdjacentElement("afterend", dd);
            });
          }, 350);
          return;
        }
        items = search(inp.value);
        if (!items.length && window.tbAddrParse) {
          var P = tbAddrParse(inp.value);
          if (P && P.city) {
            items = search(P.city).filter(function(x) {
              return !P.cc || x.c === P.cc;
            });
            if (!items.length && P.cc) items = [{ n: P.city, c: P.cc, a: P.postal }];
          }
        }
        sel = 0;
        draw();
        clearTimeout(adT);
        var aq = inp.value.trim(), as = ++adSeq;
        if (items.length < 3 && aq.length >= 5 && /\s/.test(aq)) {
          adT = setTimeout(function() {
            addrSearch(aq).then(function(r) {
              if (as !== adSeq || document.activeElement !== inp || !r.length) return;
              items = items.concat(r);
              draw();
            });
          }, 450);
        }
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
        setTimeout(close, 150);
      });
      if (window.tbHere) window.tbHere(inp, function(f) {
        var a = f.properties && f.properties.address || {};
        inp.value = (a.municipality || a.freeformAddress || "") + (a.countryCode ? ", " + a.countryCode : "");
        inp.dispatchEvent(new Event("input"));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
    var EDIT = null;
    var LOG = null, LOGERR = "", LOGSUB = false, LOGUID = null, LOGMONTH = "", JF = { date: "", from: "", fromA: "", to: "", toA: "", km: "", price: "", client: "", paid: false, note: "", via: [] };
    async function logInit() {
      if (LOGSUB) return;
      LOGSUB = true;
      var db = null, u = null;
      try {
        db = window.claude && claude.use ? await claude.use("db") : null;
        u = window.claude && claude.use ? await claude.use("user") : null;
      } catch (e) {
      }
      if (!db || !u) {
        LOGERR = "\u0416\u0443\u0440\u043D\u0430\u043B \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u0443 \u0446\u044C\u043E\u043C\u0443 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434\u0456.";
        logPaint();
        return;
      }
      try {
        LOGUID = await u.id();
      } catch (e) {
      }
      if (!LOGUID) {
        LOGERR = "\u0416\u0443\u0440\u043D\u0430\u043B \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439: \u043D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0438\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u0430\u043A\u0430\u0443\u043D\u0442.";
        logPaint();
        return;
      }
      var timer = setTimeout(function() {
        if (LOG === null) {
          LOGERR = "\u0416\u0443\u0440\u043D\u0430\u043B \u043F\u043E\u043A\u0438 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0432\u0441\u044F \u2013 \u043F\u0435\u0440\u0435\u0432\u0456\u0440 \u0456\u043D\u0442\u0435\u0440\u043D\u0435\u0442.";
          logPaint();
        }
      }, 1e4);
      db.collection("data/users/" + LOGUID).onSnapshot(function(snap) {
        clearTimeout(timer);
        LOGERR = "";
        snap.docs.forEach(function(dc) {
          if (dc.id === "logists") {
            var lg = dc.data() || {};
            LOGISTS = Array.isArray(lg.list) ? lg.list.filter(function(x) {
              return x && typeof x === "string";
            }) : [];
            logistsPaint();
          }
        });
        LOG = snap.docs.map(function(dc) {
          var x = dc.data() || {};
          return { id: dc.id, date: x.date || "", from: x.from || "", fromA: x.fromA || "", to: x.to || "", toA: x.toA || "", km: x.km || 0, price: x.price || 0, client: x.client || "", paid: !!x.paid, note: x.note || "", cmrOn: !!x.cmrOn, cmr: Array.isArray(x.cmr) ? x.cmr : [], via: Array.isArray(x.via) ? x.via.filter(function(v) {
            return v && (v.c || v.a);
          }).map(function(v) {
            return { c: v.c || "", a: v.a || "" };
          }) : [] };
        }).filter(function(x) {
          return x.date;
        }).sort(function(a, b) {
          return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
        });
        logPaint();
      }, function(e) {
        clearTimeout(timer);
        LOGERR = "\u041F\u043E\u043C\u0438\u043B\u043A\u0430 \u0436\u0443\u0440\u043D\u0430\u043B\u0443: " + (e && e.code || e);
        logPaint();
      });
    }
    async function logCol() {
      var db = await claude.use("db");
      return db.collection("data/users/" + LOGUID);
    }
    function n2(v) {
      return (Math.round(v * 100) / 100).toFixed(2).replace(".", ",");
    }
    function eur0(v) {
      return new Intl.NumberFormat("de-AT", { maximumFractionDigits: 0 }).format(Math.round(v)) + " \u20AC";
    }
    function logRows() {
      return (LOG || []).filter(function(x) {
        return !LOGMONTH || x.date.slice(0, 7) === LOGMONTH;
      });
    }
    var LOGISTS = [];
    function logistHas(n) {
      n = String(n || "").trim().toLowerCase();
      return LOGISTS.some(function(x) {
        return x.toLowerCase() === n;
      });
    }
    async function logistsSave(list) {
      LOGISTS = list;
      logistsPaint();
      await (await logCol()).doc("logists").set({ list });
    }
    function logistsPaint() {
      var s = document.getElementById("jlogsel");
      if (!s) return;
      s.innerHTML = '<option value="" selected hidden>\u041C\u043E\u0457 \u043B\u043E\u0433\u0456\u0441\u0442\u0438</option>' + (LOGISTS.length ? LOGISTS.map(function(x) {
        return '<option value="' + esc(x) + '">' + esc(x) + "</option>";
      }).join("") + '<option value="__del">\u{1F5D1} \u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u043A\u043E\u0433\u043E\u0441\u044C \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443\u2026</option>' : '<option value="__none" disabled>\u0421\u043F\u0438\u0441\u043E\u043A \u043F\u043E\u0440\u043E\u0436\u043D\u0456\u0439 \u2013 \u0432\u043F\u0438\u0448\u0438 \u043B\u043E\u0433\u0456\u0441\u0442\u0430 \u0439 \u0437\u0431\u0435\u0440\u0435\u0436\u0438 \u0440\u0435\u0439\u0441</option>');
      s.onchange = async function() {
        var v = s.value;
        s.value = "";
        if (v === "__del") {
          logistDel();
          return;
        }
        if (!v || v === "__none") return;
        var el = document.querySelector('[data-j="client"]');
        if (el) {
          el.value = v;
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
        JF.client = v;
      };
    }
    function logistDel() {
      var m = document.getElementById("jmsg");
      if (!m) return;
      var w = document.createElement("div");
      w.className = "logoff";
      w.innerHTML = '\u041A\u043E\u0433\u043E \u043F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443?<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + LOGISTS.map(function(x, i) {
        return '<button type="button" class="no" data-ld="' + i + '">\u{1F5D1} ' + esc(x) + "</button>";
      }).join("") + '<button type="button" class="no" data-ld="x">\u0413\u043E\u0442\u043E\u0432\u043E</button></div>';
      m.innerHTML = "";
      m.appendChild(w);
      w.onclick = async function(e) {
        var b = e.target.closest("[data-ld]");
        if (!b) return;
        var i = b.getAttribute("data-ld");
        if (i === "x") {
          w.remove();
          return;
        }
        var n = LOGISTS[+i];
        try {
          await logistsSave(LOGISTS.filter(function(x) {
            return x !== n;
          }));
        } catch (err) {
        }
        if (LOGISTS.length) logistDel();
        else m.textContent = "\u0421\u043F\u0438\u0441\u043E\u043A \u043B\u043E\u0433\u0456\u0441\u0442\u0456\u0432 \u043F\u043E\u0440\u043E\u0436\u043D\u0456\u0439.";
      };
    }
    function logistOffer(m, n) {
      if (!n || logistHas(n)) return;
      var w = document.createElement("div");
      w.className = "logoff";
      w.innerHTML = '\u0414\u043E\u0434\u0430\u0442\u0438 \xAB<b></b>\xBB \u0443 \u0441\u043F\u0438\u0441\u043E\u043A \u043B\u043E\u0433\u0456\u0441\u0442\u0456\u0432? \u041D\u0430\u0441\u0442\u0443\u043F\u043D\u043E\u0433\u043E \u0440\u0430\u0437\u0443 \u0432\u0438\u0431\u0435\u0440\u0435\u0448 \u0439\u043E\u0433\u043E \u043A\u043D\u043E\u043F\u043A\u043E\u044E \u25BE \u0431\u0456\u043B\u044F \u043F\u043E\u043B\u044F.<div class="seg2" style="margin-top:8px"><button type="button" class="btn" data-lo="y" style="background:var(--ink);color:#fff">+ \u0414\u043E\u0434\u0430\u0442\u0438</button><button type="button" class="no" data-lo="n">\u041D\u0456</button></div>';
      w.querySelector("b").textContent = n;
      m.appendChild(w);
      w.onclick = async function(e) {
        var b = e.target.closest("[data-lo]");
        if (!b) return;
        if (b.getAttribute("data-lo") === "y") {
          try {
            await logistsSave(LOGISTS.concat([n]));
            w.textContent = "\xAB" + n + "\xBB \u0434\u043E\u0434\u0430\u043D\u043E \u0432 \u0441\u043F\u0438\u0441\u043E\u043A \u2713";
          } catch (err) {
            w.textContent = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F: " + (err && err.code || err);
          }
        } else w.remove();
      };
    }
    function logCard() {
      if (!JF.date) JF.date = today();
      function li(k, label, ph, type) {
        return "<div><label>" + label + '</label><input data-j="' + k + '" type="' + (type || "text") + '" value="' + esc(JF[k]) + '" placeholder="' + esc(ph || "") + '"' + (type === "num" ? ' inputmode="decimal"' : "") + "></div>";
      }
      return '<div class="card"><h2 id="jtitle">\u041D\u043E\u0432\u0438\u0439 \u0437\u0430\u043F\u0438\u0441</h2><div class="hint" style="margin:0 0 4px">\u0411\u0430\u0447\u0438\u0448 \u043B\u0438\u0448\u0435 \u0442\u0438 \u2013 \u043B\u043E\u0433\u0456\u0441\u0442\u0438 \u0439 \u0456\u043D\u0448\u0456 \u043B\u044E\u0434\u0438 \u0439\u043E\u0433\u043E \u043D\u0435 \u0431\u0430\u0447\u0430\u0442\u044C.</div><div class="g2">' + li("date", "\u0414\u0430\u0442\u0430", "", "date") + li("price", "\u0426\u0456\u043D\u0430, \u20AC", "350", "num") + '</div><div class="g2">' + li("from", "\u0417\u0432\u0456\u0434\u043A\u0438", "Linz, AT") + li("to", "\u041A\u0443\u0434\u0438", "M\xFCnchen, DE") + '</div><div class="g2">' + li("fromA", "\u0412\u0443\u043B\u0438\u0446\u044F, \u2116 (\u0437\u0432\u0456\u0434\u043A\u0438)", "\u043F\u043E\u0447\u043D\u0438 \u0432\u0432\u043E\u0434\u0438\u0442\u0438 \u0432\u0443\u043B\u0438\u0446\u044E") + li("toA", "\u0412\u0443\u043B\u0438\u0446\u044F, \u2116 (\u043A\u0443\u0434\u0438)", "\u043F\u043E\u0447\u043D\u0438 \u0432\u0432\u043E\u0434\u0438\u0442\u0438 \u0432\u0443\u043B\u0438\u0446\u044E") + '</div><div id="jviabox">' + viaHtml() + '</div><div class="jmaps" id="jmaps"></div><div class="g2">' + li("km", "\u041A\u043C (\u043F\u043E \u0434\u043E\u0440\u043E\u0433\u0430\u0445, TomTom)", "\u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u043E", "num") + '<div><label for="jlogsel">\u041A\u043B\u0456\u0454\u043D\u0442 / \u043B\u043E\u0433\u0456\u0441\u0442</label><div class="cliw"><input data-j="client" type="text" value="' + esc(JF.client) + '" placeholder="Spedition XY"><select id="jlogsel" aria-label="\u041C\u043E\u0457 \u043B\u043E\u0433\u0456\u0441\u0442\u0438"></select></div></div></div><div class="hint" id="jkmst"></div>' + li("note", "\u041F\u0440\u0438\u043C\u0456\u0442\u043A\u0430", "CMR-Nr., Rechnung-Nr. \u2026") + '<label class="chk"><input type="checkbox" data-j="paid"' + (JF.paid ? " checked" : "") + '> \u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043E</label><button type="button" id="jadd" class="btn" style="width:100%;margin-top:12px;background:var(--ink);color:#fff">+ \u0414\u043E\u0434\u0430\u0442\u0438 \u0432 \u0436\u0443\u0440\u043D\u0430\u043B</button><div id="jeditbar" class="seg2" style="display:none;margin-top:12px"><a id="jsave" class="btn" style="background:var(--ink);color:#fff;text-decoration:none" target="_blank" rel="noopener">\u{1F4BE} \u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438</a><button type="button" id="jcancel" class="no">\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438</button></div><div class="msg" id="jmsg"></div></div><div class="card"><h2>\u0417\u0430\u043F\u0438\u0441\u0438</h2><div id="logbox"></div></div>';
    }
    function logPaint() {
      var box = document.getElementById("logbox");
      if (!box) return;
      if (LOGERR && !LOG) {
        box.innerHTML = '<div class="cl mute">' + esc(LOGERR) + "</div>";
        return;
      }
      if (LOG === null) {
        box.innerHTML = '<div class="cl mute">\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u044E \u0436\u0443\u0440\u043D\u0430\u043B\u2026</div>';
        return;
      }
      var months = {};
      LOG.forEach(function(x) {
        months[x.date.slice(0, 7)] = 1;
      });
      var ms = Object.keys(months).sort().reverse();
      var rows = logRows(), s = logSum(rows), all = logSum(LOG);
      var sel = '<select id="jmonth"><option value="">\u0423\u0441\u0456 \u043C\u0456\u0441\u044F\u0446\u0456</option>' + ms.map(function(m) {
        return '<option value="' + m + '"' + (m === LOGMONTH ? " selected" : "") + ">" + new Intl.DateTimeFormat("uk-UA", { month: "long", year: "numeric" }).format(/* @__PURE__ */ new Date(m + "-15T12:00:00")) + "</option>";
      }).join("") + "</select>";
      var sum = '<div class="jsum"><div><b>' + s.n + "</b><span>\u0440\u0435\u0439\u0441\u0456\u0432</span></div><div><b>" + Math.round(s.km) + "</b><span>\u043A\u043C</span></div><div><b>" + eur0(s.eur) + "</b><span>\u0434\u043E\u0445\u0456\u0434</span></div><div><b>" + (s.km ? n2(s.eur / s.km) : "\u2013") + "</b><span>\u20AC/\u043A\u043C</span></div></div>" + (s.open ? '<div class="verd bad" style="margin-top:8px">\u041D\u0435 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043E: ' + eur0(s.open) + "</div>" : "");
      var list = rows.length ? rows.map(function(x) {
        var d = /* @__PURE__ */ new Date(x.date + "T12:00:00"), pk = x.km ? n2(x.price / x.km) : "\u2013";
        return '<div class="jrow"><div class="jd">' + new Intl.DateTimeFormat("uk-UA", { day: "2-digit", month: "2-digit" }).format(d) + '</div><div class="jm"><b>' + esc(String(x.from).replace(/,\s*[A-Z]{2}$/, "")) + (x.via && x.via.length ? ' \u2192 <span class="jvia">' + esc(viaTxt(x.via)) + "</span>" : "") + " \u2192 " + esc(String(x.to).replace(/,\s*[A-Z]{2}$/, "")) + "</b><small>" + Math.round(x.km) + " \u043A\u043C \xB7 " + pk + " \u20AC/\u043A\u043C" + (x.client ? " \xB7 " + esc(x.client) : "") + (x.note ? " \xB7 " + esc(x.note) : "") + "</small>" + (x.fromA || x.toA || (x.via || []).some(function(v) {
          return v.a;
        }) ? '<small class="jaddr">' + esc([x.fromA || short(x.from)].concat((x.via || []).map(function(v) {
          return v.a || short(v.c);
        }), [x.toA || short(x.to)]).join(" \u2192 ")) + "</small>" : "") + '<div class="jmaps">' + mapsLinks(x) + '</div></div><div class="jp"><b>' + eur0(x.price) + '</b><button type="button" data-jpaid="' + x.id + '" class="pbtn ' + (x.paid ? "paid" : "unpaid") + '">' + (x.paid ? "\u2713 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043E" : "\u043D\u0435 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043E") + '</button></div><div class="jact"><button type="button" class="jx" data-jedit="' + x.id + '" title="\u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u0442\u0438">\u270F\uFE0F</button><button type="button" class="jx" data-jdel="' + x.id + '">\u2715</button></div><div class="jgs"><button type="button" class="gsrow again" data-tbf="' + x.id + '">\u{1F4CE} CMR' + (x.cmr.length ? " (" + x.cmr.length + ")" : "") + "</button></div></div>";
      }).join("") : '<div class="cl mute">\u0417\u0430\u043F\u0438\u0441\u0456\u0432 \u043F\u043E\u043A\u0438 \u043D\u0435\u043C\u0430\u0454.</div>';
      box.innerHTML = '<div class="jhead" style="margin-top:0;padding-top:0;border-top:0">' + sel + '<span class="mute" style="font-size:13px">\u0443\u0441\u044C\u043E\u0433\u043E: ' + all.n + " \xB7 " + eur0(all.eur) + "</span></div>" + sum + '<div class="jlist">' + list + "</div>";
      var js = document.getElementById("jmonth");
      if (js) js.onchange = function() {
        LOGMONTH = js.value;
        logPaint();
      };
      box.querySelectorAll("[data-jpaid]").forEach(function(b) {
        b.addEventListener("click", async function() {
          var id = b.getAttribute("data-jpaid"), x = LOG.find(function(r) {
            return r.id === id;
          });
          if (!x) return;
          try {
            await (await logCol()).doc(id).update({ paid: !x.paid });
          } catch (e) {
          }
        });
      });
      box.querySelectorAll("[data-tbf]").forEach(function(b) {
        b.onclick = function() {
          var x = LOG.find(function(r) {
            return r.id === b.getAttribute("data-tbf");
          });
          if (x && window.TB_FILES) TB_FILES(x.id, short(x.from) + " \u2192 " + short(x.to));
        };
      });
      box.querySelectorAll("[data-jdel]").forEach(function(b) {
        b.onclick = function() {
          var x = LOG.find(function(r) {
            return r.id === b.getAttribute("data-jdel");
          });
          if (x) askDelete(x);
        };
      });
      box.querySelectorAll("[data-jedit]").forEach(function(b) {
        b.onclick = function() {
          var x = LOG.find(function(r) {
            return r.id === b.getAttribute("data-jedit");
          });
          if (!x) return;
          startEdit(x);
        };
      });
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
    function askDelete(x) {
      var old = document.getElementById("jmodal");
      if (old) old.remove();
      var d = /* @__PURE__ */ new Date(x.date + "T12:00:00");
      var m = document.createElement("div");
      m.id = "jmodal";
      m.className = "jmodal";
      m.innerHTML = '<div class="jbox" role="dialog" aria-modal="true"><div class="jicon">\u{1F5D1}</div><h3>\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0446\u0435\u0439 \u0440\u0435\u0439\u0441?</h3><p><b>' + esc(short(x.from)) + " \u2192 " + esc(short(x.to)) + "</b><br>" + new Intl.DateTimeFormat("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d) + " \xB7 " + eur0(x.price) + '</p><p class="mute" style="font-size:14px">' + ((x.cmr || []).length ? "\u0420\u0435\u0439\u0441 \u0431\u0443\u0434\u0435 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E \u0437 \u0436\u0443\u0440\u043D\u0430\u043B\u0443 \u0440\u0430\u0437\u043E\u043C \u0437\u0456 \u0441\u043A\u0430\u043D\u0430\u043C\u0438 CMR." : "\u0420\u0435\u0439\u0441 \u0431\u0443\u0434\u0435 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E \u0437 \u0436\u0443\u0440\u043D\u0430\u043B\u0443.") + ' \u0426\u0435 \u043D\u0435 \u043C\u043E\u0436\u043D\u0430 \u0441\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438.</p><div class="jbtns"><button type="button" class="jcancel">\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438</button><button type="button" class="jok">\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438</button></div></div>';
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
      m.querySelector(".jok").addEventListener("click", async function() {
        close();
        try {
          await (await logCol()).doc(x.id).delete();
        } catch (e) {
        }
        try {
          var as = await claude.use("assets");
          if (as) for (var i = 0; i < (x.cmr || []).length; i++) {
            try {
              await as.delete(x.cmr[i].id);
            } catch (e) {
            }
          }
        } catch (e) {
        }
      });
      m.querySelector(".jcancel").focus();
    }
    function mapsLinks(x) {
      var h = [];
      if (x.from || x.fromA) h.push('<a href="' + esc(gmapPlace(x.from, x.fromA)) + '" target="_blank" rel="noopener">\u{1F4CD} \u0417\u0432\u0456\u0434\u043A\u0438</a>');
      if (x.to || x.toA) h.push('<a href="' + esc(gmapPlace(x.to, x.toA)) + '" target="_blank" rel="noopener">\u{1F4CD} \u041A\u0443\u0434\u0438</a>');
      if ((x.from || x.fromA) && (x.to || x.toA)) h.push('<a href="' + esc(gmapRoute(x)) + '" target="_blank" rel="noopener">\u{1F5FA} \u041C\u0430\u0440\u0448\u0440\u0443\u0442</a>');
      return h.join("");
    }
    function jmapsUpd() {
      var e = document.getElementById("jmaps");
      if (e) e.innerHTML = JF.from || JF.fromA || JF.to || JF.toA ? mapsLinks(JF) : "";
    }
    function viaHtml() {
      return (JF.via || []).map(function(p, i) {
        return '<div class="vrow"><div class="vhd"><span>\u21B3 \u041F\u0440\u043E\u043C\u0456\u0436\u043D\u0430 \u0442\u043E\u0447\u043A\u0430 ' + (i + 1) + '</span><button type="button" class="vx" data-vdel="' + i + '" title="\u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438 \u0442\u043E\u0447\u043A\u0443">\u2715</button></div><div class="g2"><div><label>\u041C\u0456\u0441\u0442\u043E</label><input data-vi="' + i + '" data-vk="c" value="' + esc(p.c || "") + '" placeholder="Wels, AT"></div><div><label>\u0412\u0443\u043B\u0438\u0446\u044F, \u2116</label><input data-vi="' + i + '" data-vk="a" value="' + esc(p.a || "") + '" placeholder="\u043F\u043E\u0447\u043D\u0438 \u0432\u0432\u043E\u0434\u0438\u0442\u0438 \u0432\u0443\u043B\u0438\u0446\u044E"></div></div></div>';
      }).join("") + '<button type="button" class="vadd" id="jvadd">+ \u041F\u0440\u043E\u043C\u0456\u0436\u043D\u0430 \u0442\u043E\u0447\u043A\u0430 (\u043D\u0430\u043F\u0440. \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F)</button>';
    }
    var VIABIND = null;
    function viaPaint() {
      var box = document.getElementById("jviabox");
      if (!box) return;
      box.innerHTML = viaHtml();
      if (VIABIND) VIABIND(box);
    }
    function setForm() {
      TTSEQ++;
      clearTimeout(TTT);
      kmStatus("");
      ["date", "from", "fromA", "to", "toA", "km", "price", "client", "note"].forEach(function(k) {
        var el = document.querySelector('[data-j="' + k + '"]');
        if (el) el.value = JF[k];
      });
      viaPaint();
      jmapsUpd();
      var pc = document.querySelector('[data-j="paid"]');
      if (pc) pc.checked = !!JF.paid;
    }
    function editUpd() {
      if (!EDIT) return;
      var a = document.getElementById("jsave");
      var x = { id: EDIT.id, date: JF.date, from: JF.from, to: JF.to, km: JF.km, price: num(JF.price) || "", client: JF.client, paid: JF.paid, note: JF.note, via: JF.via };
      a.href = "#";
    }
    function startEdit(x) {
      EDIT = { id: x.id, orig: x };
      JF = { date: x.date, from: x.from, fromA: x.fromA || "", to: x.to, toA: x.toA || "", km: String(Math.round(x.km) || ""), price: String(x.price).replace(".", ","), client: x.client, paid: x.paid, note: x.note, via: (x.via || []).map(function(v) {
        return { c: v.c, a: v.a };
      }) };
      setForm();
      document.getElementById("jadd").style.display = "none";
      document.getElementById("jeditbar").style.display = "";
      document.getElementById("jtitle").textContent = "\u270F\uFE0F \u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u043D\u043D\u044F \u0437\u0430\u043F\u0438\u0441\u0443";
      document.getElementById("jmsg").textContent = "";
      editUpd();
      document.getElementById("jtitle").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function stopEdit(keepMsg) {
      EDIT = null;
      JF = { date: today(), from: "", fromA: "", to: "", toA: "", km: "", price: "", client: "", paid: false, note: "", via: [] };
      setForm();
      document.getElementById("jadd").style.display = "";
      document.getElementById("jeditbar").style.display = "none";
      document.getElementById("jtitle").textContent = "\u041D\u043E\u0432\u0438\u0439 \u0437\u0430\u043F\u0438\u0441";
      if (!keepMsg) document.getElementById("jmsg").textContent = "";
    }
    var TTSEQ = 0, TTT = null;
    function ttPay(r) {
      var p = r && r.payload !== void 0 ? r.payload : r;
      if (typeof p === "string") {
        try {
          p = JSON.parse(p);
        } catch (e) {
        }
      }
      return p;
    }
    async function ttGeo(m, city, addr) {
      var s = ttSplit(city), q = [String(addr || "").trim(), s.city].filter(Boolean).join(", ");
      if (!q) return null;
      var inp = { query: q, limit: 1 };
      if (s.cc) inp.countries = [s.cc];
      var p = ttPay(await m.callTool("TomTom Maps", "tomtom-geocode", inp, { cache: { staleTime: 6048e5, gcTime: 6048e5 } }));
      var f = p && p.features && p.features[0];
      return f && f.geometry && f.geometry.coordinates || null;
    }
    function ttAddrAC(inp) {
      var vi = inp.getAttribute("data-vi"), side = vi != null ? null : inp.getAttribute("data-j") === "fromA" ? "from" : "to", dd = null, items = [], sel = 0, tmr = null, seq = 0;
      inp.setAttribute("autocomplete", "off");
      function close() {
        if (dd) {
          dd.remove();
          dd = null;
        }
      }
      function cityOf() {
        return vi != null ? (JF.via[vi] || {}).c || "" : JF[side];
      }
      function setG(g) {
        if (vi != null) {
          if (JF.via[vi]) JF.via[vi].g = g;
        } else JF[side + "G"] = g;
      }
      function line1(a) {
        return [a.streetName, a.streetNumber].filter(Boolean).join(" ");
      }
      function line2(a) {
        return [a.postalCode, a.municipality].filter(Boolean).join(" ") + (a.countryCode ? ", " + a.countryCode : "");
      }
      function pick(f) {
        if (!f) return;
        var a = f.properties && f.properties.address || {}, isStr = !a.streetNumber && !(f.properties && f.properties.myPlace);
        close();
        var cf = vi != null ? document.querySelector('[data-vi="' + vi + '"][data-vk="c"]') : document.querySelector('[data-j="' + side + '"]');
        if (a.municipality && a.countryCode && !String(cityOf() || "").trim() && cf) {
          cf.value = a.municipality + ", " + a.countryCode;
          cf.dispatchEvent(new Event("input"));
        }
        inp.value = isStr ? (a.streetName || "") + " " : [line1(a), [a.postalCode, a.municipality].filter(Boolean).join(" ")].filter(Boolean).join(", ");
        inp.dispatchEvent(new Event("input"));
        if (!isStr && f.geometry && f.geometry.coordinates) setG(f.geometry.coordinates);
        if (f.properties && f.properties.myPlace && a.municipality && a.countryCode && cf) {
          cf.value = a.municipality + ", " + a.countryCode;
          cf.dispatchEvent(new Event("input"));
          setG(f.geometry.coordinates);
        }
        if (isStr) {
          inp.focus();
          try {
            inp.setSelectionRange(inp.value.length, inp.value.length);
          } catch (e) {
          }
        }
      }
      function draw() {
        close();
        if (!items.length) return;
        dd = document.createElement("div");
        dd.className = "ac";
        items.forEach(function(f, i) {
          var a = f.properties && f.properties.address || {}, el = document.createElement("div");
          if (i === sel) el.className = "on";
          var b = document.createElement("b");
          b.textContent = line1(a) || a.freeformAddress || "";
          var s = document.createElement("span");
          s.textContent = line2(a) + (a.streetNumber ? "" : " \xB7 \u0434\u043E\u043F\u0438\u0448\u0438 \u2116");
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
      function here() {
        if (!window.tbMyPlace) return;
        close();
        items = [];
        dd = document.createElement("div");
        dd.className = "ac";
        var el = document.createElement("div");
        el.className = "on";
        var b = document.createElement("b");
        b.textContent = "\u{1F4CD} \u041C\u043E\u0454 \u043C\u0456\u0441\u0446\u0435\u0437\u043D\u0430\u0445\u043E\u0434\u0436\u0435\u043D\u043D\u044F";
        var sp = document.createElement("span");
        sp.textContent = "\u0430\u0434\u0440\u0435\u0441\u0430 \u043F\u043E GPS \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430";
        el.appendChild(b);
        el.appendChild(sp);
        el.addEventListener("pointerdown", function(e) {
          e.preventDefault();
          if (el.getAttribute("data-busy")) return;
          el.setAttribute("data-busy", "1");
          b.textContent = "\u23F3 \u0412\u0438\u0437\u043D\u0430\u0447\u0430\u044E, \u0434\u0435 \u0442\u0438\u2026";
          window.tbMyPlace().then(function(f) {
            pick(f);
          }).catch(function(er) {
            close();
            if (typeof toast === "function") toast(er && er.msg || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0438\u0437\u043D\u0430\u0447\u0438\u0442\u0438 \u043C\u0456\u0441\u0446\u0435.");
          });
        });
        dd.appendChild(el);
        inp.insertAdjacentElement("afterend", dd);
      }
      inp.addEventListener("focus", function() {
        if (inp.value.trim().length < 3) here();
      });
      async function run(q) {
        var s = ++seq, m = null;
        try {
          m = window.claude && claude.use ? await claude.use("mcp") : null;
        } catch (e) {
        }
        if (!m) return;
        var c = ttSplit(cityOf()), inp2 = { query: c.city ? q + ", " + c.city : q, typeahead: true, idxSet: "PAD,Addr,Str", limit: 6 };
        if (c.cc) inp2.countries = [c.cc];
        var p = null;
        try {
          p = ttPay(await m.callTool("TomTom Maps", "tomtom-fuzzy-search", inp2, { cache: { staleTime: 864e5, gcTime: 864e5 } }));
        } catch (e) {
          return;
        }
        if (s !== seq || document.activeElement !== inp) return;
        var seen = {};
        items = (p && p.features || []).filter(function(f) {
          var a = f.properties && f.properties.address || {};
          if (!a.streetName) return false;
          var k = line1(a) + "|" + line2(a);
          if (seen[k]) return false;
          seen[k] = 1;
          return true;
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
          here();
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
          if (items[sel]) pick(items[sel]);
          e.preventDefault();
        } else if (e.key === "Escape") {
          close();
        }
      });
      inp.addEventListener("blur", function() {
        setTimeout(function() {
          if (!(dd && dd.querySelector("[data-busy]"))) close();
        }, 150);
      });
    }
    async function ttRoute(x) {
      var m = null;
      try {
        m = window.claude && claude.use ? await claude.use("mcp") : null;
      } catch (e) {
      }
      if (!m) throw { code: "no_mcp" };
      var pts = [{ c: x.from, a: x.fromA, g: x.fromG, w: "from" }].concat((x.via || []).filter(function(v) {
        return String(v.c || "").trim() || String(v.a || "").trim();
      }).map(function(v, i2) {
        return { c: v.c, a: v.a, g: v.g, w: "via", i: i2 + 1 };
      }), [{ c: x.to, a: x.toA, g: x.toG, w: "to" }]);
      var gs = await Promise.all(pts.map(async function(p) {
        var g = p.g || await ttGeo(m, p.c, p.a);
        if (!g && p.a && p.c) g = await ttGeo(m, p.c, "");
        return g;
      }));
      for (var i = 0; i < gs.length; i++) if (!gs[i]) throw { code: "not_found", w: pts[i].w, i: pts[i].i };
      var legs = await Promise.all(gs.slice(1).map(async function(b, i2) {
        var p = ttPay(await m.callTool("TomTom Maps", "tomtom-routing", { locations: [gs[i2], b], routeType: "fast" }));
        var f = p && p.features && p.features[0], s = f && f.properties && f.properties.summary;
        if (!s || !s.lengthInMeters) throw { code: "no_route" };
        return { km: Math.round(s.lengthInMeters / 1e3), min: Math.round((s.travelTimeInSeconds || 0) / 60) };
      }));
      return { km: legs.reduce(function(t, l) {
        return t + l.km;
      }, 0), min: legs.reduce(function(t, l) {
        return t + l.min;
      }, 0), legs };
    }
    function ttErr(e) {
      var c = e && e.code;
      if (c === "no_mcp" || c === "not_granted" || c === "capability_disabled" || c === "capability_removed") return "TomTom \u0442\u0443\u0442 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0438\u0439 \u2013 \u0432\u043F\u0438\u0448\u0438 \u043A\u043C \u0432\u0440\u0443\u0447\u043D\u0443.";
      if (c === "not_in_manifest" || c === "approval_required") return "\u041F\u043E\u0442\u0440\u0456\u0431\u0435\u043D \u0434\u043E\u0437\u0432\u0456\u043B \u043D\u0430 TomTom \u2013 \u043D\u0430\u0442\u0438\u0441\u043D\u0438 \xAB\u041F\u043E\u0440\u0430\u0445\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437\xBB \u0456 \u0434\u043E\u0437\u0432\u043E\u043B\u044C.";
      if (c === "not_found") return "TomTom \u043D\u0435 \u0437\u043D\u0430\u0439\u0448\u043E\u0432 \u0430\u0434\u0440\u0435\u0441\u0443 \xAB" + (e.w === "from" ? "\u0437\u0432\u0456\u0434\u043A\u0438" : e.w === "via" ? "\u043F\u0440\u043E\u043C\u0456\u0436\u043D\u0430 \u0442\u043E\u0447\u043A\u0430 " + e.i : "\u043A\u0443\u0434\u0438") + "\xBB \u2013 \u043F\u0435\u0440\u0435\u0432\u0456\u0440 \u0457\u0457 \u0430\u0431\u043E \u0432\u043F\u0438\u0448\u0438 \u043A\u043C \u0432\u0440\u0443\u0447\u043D\u0443.";
      if (c === "no_route") return "TomTom \u043D\u0435 \u043F\u043E\u0431\u0443\u0434\u0443\u0432\u0430\u0432 \u043C\u0430\u0440\u0448\u0440\u0443\u0442 \u2013 \u0432\u043F\u0438\u0448\u0438 \u043A\u043C \u0432\u0440\u0443\u0447\u043D\u0443.";
      return "TomTom \u043D\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0432 \u2013 \u0441\u043F\u0440\u043E\u0431\u0443\u0439 \u0449\u0435 \u0440\u0430\u0437 \u0430\u0431\u043E \u0432\u043F\u0438\u0448\u0438 \u043A\u043C \u0432\u0440\u0443\u0447\u043D\u0443.";
    }
    function kmStatus(h) {
      var e = document.getElementById("jkmst");
      if (e) e.innerHTML = h;
    }
    function logBind() {
      function autoKm() {
        var cs = [coordOf(JF.from)].concat(viaClean(JF.via).filter(function(v) {
          return v.c;
        }).map(function(v) {
          return coordOf(v.c);
        }), [coordOf(JF.to)]), k = document.querySelector('[data-j="km"]'), est = 0;
        for (var ci = 1; ci < cs.length; ci++) {
          if (!cs[ci - 1] || !cs[ci]) {
            est = 0;
            break;
          }
          est += hav(cs[ci - 1], cs[ci]);
        }
        JF.kmEst = est ? Math.round(est * 1.25) : 0;
        JF.km = "";
        if (k) {
          k.value = "";
          k.placeholder = JF.kmEst ? "\u2248" + JF.kmEst + " \u2013 \u0440\u0430\u0445\u0443\u044E\u2026" : "\u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u043E";
        }
        clearTimeout(TTT);
        var seq = ++TTSEQ;
        if (String(JF.from || "").trim().length < 3 || String(JF.to || "").trim().length < 3) {
          kmStatus("");
          return;
        }
        kmStatus("\u23F3 \u0420\u0430\u0445\u0443\u044E \u043C\u0430\u0440\u0448\u0440\u0443\u0442 \u0447\u0435\u0440\u0435\u0437 TomTom\u2026");
        TTT = setTimeout(async function() {
          try {
            var r = await ttRoute({ from: JF.from, fromA: JF.fromA, to: JF.to, toA: JF.toA, fromG: JF.fromG, toG: JF.toG, via: JF.via });
            if (seq !== TTSEQ) return;
            JF.km = String(r.km);
            var k2 = document.querySelector('[data-j="km"]');
            if (k2) k2.value = JF.km;
            editUpd();
            kmStatus("\u2713 TomTom: " + (r.legs.length > 1 ? r.legs.map(function(l) {
              return l.km;
            }).join(" + ") + " = " : "") + "<b>" + r.km + " \u043A\u043C</b>" + (r.min ? " \xB7 ~" + Math.floor(r.min / 60) + " \u0433\u043E\u0434 " + r.min % 60 + " \u0445\u0432" : "") + " (\u043D\u0430\u0439\u0448\u0432\u0438\u0434\u0448\u0438\u0439 \u043C\u0430\u0440\u0448\u0440\u0443\u0442)");
          } catch (e) {
            if (seq !== TTSEQ) return;
            kmStatus('<span style="color:var(--soon);font-weight:700">' + esc(ttErr(e)) + '</span><br><button type="button" class="gsbtn" id="jkmre" style="margin:6px 0 0">\u21BB \u041F\u043E\u0440\u0430\u0445\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437</button>');
            var rb = document.getElementById("jkmre");
            if (rb) rb.onclick = function() {
              autoKm();
            };
          }
        }, 800);
      }
      logistsPaint();
      root.querySelectorAll("[data-j]").forEach(function(el) {
        var k = el.getAttribute("data-j");
        el.addEventListener(k === "paid" ? "change" : "input", function() {
          JF[k] = k === "paid" ? el.checked : el.value;
          if (k === "from" || k === "to" || k === "fromA" || k === "toA") {
            JF[k === "from" || k === "fromA" ? "fromG" : "toG"] = null;
            autoKm();
            jmapsUpd();
          }
          if (k === "km") {
            TTSEQ++;
            clearTimeout(TTT);
            kmStatus(el.value ? "\u270E \u0412\u043F\u0438\u0441\u0430\u043D\u043E \u0432\u0440\u0443\u0447\u043D\u0443" : "");
          }
          editUpd();
        });
      });
      root.querySelectorAll('[data-j="from"],[data-j="to"]').forEach(attachAC);
      root.querySelectorAll('[data-j="fromA"],[data-j="toA"]').forEach(ttAddrAC);
      VIABIND = function(box) {
        box.querySelectorAll("[data-vi]").forEach(function(el) {
          var i = +el.getAttribute("data-vi"), k = el.getAttribute("data-vk");
          el.addEventListener("input", function() {
            if (!JF.via[i]) return;
            JF.via[i][k] = el.value;
            JF.via[i].g = null;
            autoKm();
            jmapsUpd();
            editUpd();
          });
          if (k === "c") attachAC(el);
          else ttAddrAC(el);
        });
        box.querySelectorAll("[data-vdel]").forEach(function(b) {
          b.onclick = function() {
            JF.via.splice(+b.getAttribute("data-vdel"), 1);
            viaPaint();
            autoKm();
            jmapsUpd();
            editUpd();
          };
        });
        var ad = document.getElementById("jvadd");
        if (ad) ad.onclick = function() {
          if (!JF.via) JF.via = [];
          if (JF.via.length >= 5) return;
          JF.via.push({ c: "", a: "" });
          viaPaint();
          var f = box.querySelector('[data-vi="' + (JF.via.length - 1) + '"][data-vk="c"]');
          if (f) f.focus();
        };
      };
      viaPaint();
      document.getElementById("jadd").onclick = async function() {
        var m = document.getElementById("jmsg"), btn = this, price = num(JF.price), km = num(JF.km) || JF.kmEst || null;
        if (!JF.date || !JF.from || !JF.to) {
          m.textContent = "\u0417\u0430\u043F\u043E\u0432\u043D\u0438 \u0434\u0430\u0442\u0443, \u0437\u0432\u0456\u0434\u043A\u0438 \u0456 \u043A\u0443\u0434\u0438.";
          return;
        }
        if (price === null) {
          m.textContent = "\u0412\u043F\u0438\u0448\u0438 \u0446\u0456\u043D\u0443.";
          return;
        }
        if (!LOGUID) {
          m.textContent = LOGERR || "\u0416\u0443\u0440\u043D\u0430\u043B \u0449\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u0442\u044C\u0441\u044F\u2026";
          return;
        }
        btn.disabled = true;
        m.textContent = "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u044E\u2026";
        try {
          var nid = "t" + Date.now().toString(36);
          await (await logCol()).doc(nid).set({ date: JF.date, from: JF.from, fromA: (JF.fromA || "").trim(), to: JF.to, toA: (JF.toA || "").trim(), km: km || 0, price, client: JF.client || "", paid: !!JF.paid, note: JF.note || "", via: viaClean(JF.via), created: (/* @__PURE__ */ new Date()).toISOString() });
          var newCl = (JF.client || "").trim();
          m.textContent = "\u0414\u043E\u0434\u0430\u043D\u043E \u0432 \u0436\u0443\u0440\u043D\u0430\u043B \u2713";
          logistOffer(m, newCl);
          JF = { date: today(), from: "", fromA: "", to: "", toA: "", km: "", price: "", client: "", paid: false, note: "", via: [] };
          ["date", "from", "fromA", "to", "toA", "km", "price", "client", "note"].forEach(function(k) {
            var el = document.querySelector('[data-j="' + k + '"]');
            if (el) el.value = JF[k];
          });
          viaPaint();
          jmapsUpd();
          var pc = document.querySelector('[data-j="paid"]');
          if (pc) pc.checked = false;
          var k0 = document.querySelector('[data-j="km"]');
          if (k0) k0.placeholder = "\u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u043E";
          TTSEQ++;
          clearTimeout(TTT);
          kmStatus("");
        } catch (e) {
          m.textContent = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438: " + (e && e.code || e);
        }
        btn.disabled = false;
      };
      document.getElementById("jcancel").onclick = function() {
        stopEdit();
      };
      document.getElementById("jsave").addEventListener("click", async function(ev) {
        var m = document.getElementById("jmsg"), price = num(JF.price);
        if (!EDIT) {
          ev.preventDefault();
          return;
        }
        if (!JF.date || !JF.from || !JF.to || price === null) {
          ev.preventDefault();
          m.textContent = "\u0417\u0430\u043F\u043E\u0432\u043D\u0438 \u0434\u0430\u0442\u0443, \u0437\u0432\u0456\u0434\u043A\u0438, \u043A\u0443\u0434\u0438 \u0456 \u0446\u0456\u043D\u0443.";
          return;
        }
        ev.preventDefault();
        try {
          await (await logCol()).doc(EDIT.id).update({ date: JF.date, from: JF.from, fromA: (JF.fromA || "").trim(), to: JF.to, toA: (JF.toA || "").trim(), km: num(JF.km) || JF.kmEst || 0, price, client: JF.client || "", paid: !!JF.paid, note: JF.note || "", via: viaClean(JF.via) });
          m.textContent = "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u2713";
          stopEdit(true);
        } catch (e) {
          m.textContent = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438: " + (e && e.code || e);
        }
      });
      logPaint();
      logInit();
    }
    function num(v) {
      v = parseFloat(String(v || "").replace(",", "."));
      return isNaN(v) ? null : v;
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
      root.innerHTML = '<div class="wrap ed"><div class="homebar"><a class="homebtn" href="status.html#edit-xdb74p99pkx74x">\u{1F3E0} \u0413\u043E\u043B\u043E\u0432\u043D\u0430</a></div><div class="edhead"><div class="who">\u{1F4D2} \u0416\u0443\u0440\u043D\u0430\u043B \u043F\u043E\u0457\u0437\u0434\u043E\u043A<small>\u0411\u0430\u0447\u0438\u0448 \u043B\u0438\u0448\u0435 \u0442\u0438</small></div><span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px"><a href="ausgaben.html">\u{1F4B6} \u0412\u0438\u0442\u0440\u0430\u0442\u0438 \u2192</a><a href="status.html">\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0441\u0442\u0430\u0442\u0443\u0441\u0443 \u2192</a></span></div>' + logCard() + '<details class="tbhelp"><summary>\u24D8 \u042F\u043A \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F</summary><div class="hint">\u0420\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0442\u0456\u043B\u044C\u043A\u0438 \u0432 \u043E\u0434\u0438\u043D \u0431\u0456\u043A. \u041A\u043C \u0440\u0430\u0445\u0443\u0454 TomTom \u043F\u043E \u0434\u043E\u0440\u043E\u0433\u0430\u0445 \u0432\u0456\u0434 \u0430\u0434\u0440\u0435\u0441\u0438 \u0434\u043E \u0430\u0434\u0440\u0435\u0441\u0438 (\u043D\u0430\u0439\u0448\u0432\u0438\u0434\u0448\u0438\u0439 \u043C\u0430\u0440\u0448\u0440\u0443\u0442) \u2013 \u0437 \u0443\u0441\u0456\u043C\u0430 \u043F\u0440\u043E\u043C\u0456\u0436\u043D\u0438\u043C\u0438 \u0442\u043E\u0447\u043A\u0430\u043C\u0438, \u043D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434 \u0434\u043E\u0457\u0437\u0434\u043E\u043C \u0434\u043E \u043C\u0456\u0441\u0446\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043D\u044F. \u041C\u043E\u0436\u043D\u0430 \u0437\u0432\u0456\u0440\u0438\u0442\u0438 \u0447\u0435\u0440\u0435\u0437 \xAB\u{1F5FA} \u041C\u0430\u0440\u0448\u0440\u0443\u0442\xBB \u0456 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0432\u0440\u0443\u0447\u043D\u0443.</div></details></div>';
      logBind();
    }
    start();
  })();
})();
