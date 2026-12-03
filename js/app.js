/* ==========================================================
   抽一下 · 随机点名
   原生 JS，无依赖
   ========================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "chouyixia.state.v1";
  var MAX_COUNT = 30;
  var MAX_NAMES = 300;
  var MAX_HISTORY = 30;
  var MAX_PRESETS = 12;
  var MAX_PRESET_NAME = 24;

  var DEMO_NAMES = [
    "张伟", "王芳", "李娜", "刘洋", "陈静", "杨帆",
    "赵晨曦", "黄晓明", "周涛", "吴敏", "徐磊", "孙媛",
    "马超", "朱琳", "胡杰", "郭静怡", "林浩", "何雨桐",
    "高峰", "罗欣", "郑凯", "梁爽", "谢子豪", "唐美好"
  ];

  var PRESETS = [
    { id: "aurora", name: "极光",
      css: "radial-gradient(120% 90% at 12% 0%, #4c2a85 0%, rgba(76,42,133,0) 55%), radial-gradient(110% 85% at 92% 6%, #0f6f8f 0%, rgba(15,111,143,0) 58%), linear-gradient(165deg, #0b0720 0%, #0a0718 55%, #05040d 100%)" },
    { id: "sunset", name: "晚霞",
      css: "radial-gradient(120% 80% at 10% 4%, #b8434f 0%, rgba(184,67,79,0) 56%), radial-gradient(120% 90% at 95% 12%, #d98a3e 0%, rgba(217,138,62,0) 52%), linear-gradient(170deg, #2a0f22 0%, #180a18 60%, #08040d 100%)" },
    { id: "ocean", name: "深海",
      css: "radial-gradient(120% 90% at 20% 0%, #0f6f8f 0%, rgba(15,111,143,0) 52%), radial-gradient(120% 90% at 85% 20%, #1b3a7a 0%, rgba(27,58,122,0) 58%), linear-gradient(170deg, #061b22 0%, #05131a 60%, #03090d 100%)" },
    { id: "sakura", name: "樱花",
      css: "radial-gradient(120% 85% at 15% 6%, #7a2f5e 0%, rgba(122,47,94,0) 55%), radial-gradient(120% 85% at 88% 14%, #b0476f 0%, rgba(176,71,111,0) 50%), linear-gradient(170deg, #2a1024 0%, #180a16 60%, #08040c 100%)" },
    { id: "midnight", name: "夜航",
      css: "radial-gradient(110% 80% at 12% 0%, #243b55 0%, rgba(36,59,85,0) 56%), radial-gradient(120% 90% at 90% 10%, #141e30 0%, rgba(20,30,48,0) 60%), linear-gradient(170deg, #0a1220 0%, #060a12 60%, #04060a 100%)" },
    { id: "citrus", name: "橘光",
      css: "radial-gradient(120% 85% at 12% 4%, #8a5a1d 0%, rgba(138,90,29,0) 52%), radial-gradient(120% 90% at 92% 12%, #a8402c 0%, rgba(168,64,44,0) 55%), linear-gradient(170deg, #1d1408 0%, #120d06 60%, #070502 100%)" }
  ];

  var ANIMS = [
    { id: "wheel", name: "幸运轮盘", desc: "转盘飞转", icon: "🎡" },
    { id: "slot", name: "老虎机", desc: "按人数分列", icon: "🎰" },
    { id: "spotlight", name: "聚光灯", desc: "多灯锁定", icon: "🔦" },
    { id: "cards", name: "翻牌", desc: "3D 翻牌", icon: "🃏" }
  ];

  var GUIDE_STEPS = [
    {
      target: "#btnRoster",
      place: "bottom",
      pad: 7,
      title: "先把名单放进来",
      desc: "点右上角的「名单」，把名单粘进去；有 Excel/CSV 就点「从 Excel / CSV 导入」。换行、逗号、顿号都能分，保存后还能存成预设。"
    },
    {
      target: "#controlRow",
      place: "top",
      pad: 8,
      title: "一次抽几个人",
      desc: "用底部加减号选人数，最多 30 人。开着「抽中移除」，抽过的人下一轮不会重复出现；打开「跳过动画」就直接出结果。"
    },
    {
      target: "#btnDraw",
      place: "top",
      pad: 8,
      title: "开始抽签",
      desc: "点中间的大圆球，或点这个按钮开始。幸运轮盘、老虎机、聚光灯、翻牌四种动画，可以在设置里换。"
    },
    {
      target: "#btnSettings",
      place: "bottom",
      pad: 7,
      title: "调成你的课堂样子",
      desc: "设置里可以换动画、上传班级照片当背景、开关音效。名单和设置只保存在这台设备上，不会上传。",
      next: "开始使用"
    }
  ];

  var state = null;
  var busy = false;
  var openSheetId = null;
  var modalAction = null;
  var toastTimer = 0;
  var saveWarned = false;
  var saveTimer = 0;
  var bgResizeTimer = 0;
  var guideStep = 0;
  var guideOpen = false;
  var guideLastFocus = null;
  var shareOpen = false;
  var importOpen = false;
  var importLastFocus = null;
  var activeSkip = null;
  var activeFinish = null;

  /* ---------- 小工具 ---------- */

  function $(id) { return document.getElementById(id); }

  function el(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function normalizeAngle(deg) {
    var v = deg % 360;
    return v < 0 ? v + 360 : v;
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function animTargetMs() {
    var sec = state && typeof state.animSec === "number" ? state.animSec : 3;
    return Math.round(clamp(sec, 1, 6) * 1000);
  }

  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  function fmtTime(ts) {
    var d = new Date(ts);
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function isArray(v) {
    return Object.prototype.toString.call(v) === "[object Array]";
  }

  function isStr(v) { return typeof v === "string"; }

  function uniq(arr) {
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var key = arr[i];
      if (!seen[key]) { seen[key] = 1; out.push(key); }
    }
    return out;
  }

  function parseNames(raw) {
    if (!isStr(raw)) return [];
    var parts = raw.split(/[\n\r,，、;；\t]+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var name = parts[i].replace(/\s+/g, " ").trim();
      if (name) out.push(name);
    }
    return uniq(out);
  }

  /* ---------- 名单文件导入 ---------- */

  function readArrayBuffer(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error("文件读取失败")); };
      reader.readAsArrayBuffer(file);
    });
  }

  function decodeRosterText(bytes) {
    var encodings = ["utf-8", "big5", "gbk"];
    var best = "";
    var bestScore = -1e9;
    for (var i = 0; i < encodings.length; i++) {
      try {
        var text = new TextDecoder(encodings[i]).decode(bytes);
        var bad = (text.match(/\uFFFD/g) || []).length;
        var cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
        var score = cjk * 2 - bad * 12;
        if (score > bestScore) { bestScore = score; best = text; }
      } catch (e) { /* 这个编码不支持就跳过 */ }
    }
    return (best || new TextDecoder("utf-8").decode(bytes)).replace(/^\uFEFF/, "");
  }

  function detectDelimiter(text) {
    var sample = text.split(/\r?\n/).slice(0, 16).join("\n");
    var chars = ["\t", ",", ";", "，", "；"];
    var best = ",";
    var bestCount = 0;
    for (var i = 0; i < chars.length; i++) {
      var count = 0;
      for (var j = 0; j < sample.length; j++) {
        if (sample.charAt(j) === chars[i]) count++;
      }
      if (count > bestCount) { bestCount = count; best = chars[i]; }
    }
    return best;
  }

  function parseDelimitedRows(text, delim) {
    var rows = [];
    var row = [];
    var field = "";
    var quoted = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { field += '"'; i++; }
          else quoted = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === delim) {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text.charAt(i + 1) === "\n") i++;
        row.push(field);
        field = "";
        rows.push(row);
        row = [];
      } else {
        field += ch;
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  var HEADER_WORDS = {
    "姓名": 1, "名字": 1, "学生姓名": 1, "學生姓名": 1, "学生名字": 1,
    "学生": 1, "學生": 1, "中文姓名": 1, "英文姓名": 1,
    "name": 1, "student": 1, "student name": 1, "full name": 1, "legacy name": 1
  };

  function isHeaderCell(value) {
    var key = String(value == null ? "" : value).replace(/\s+/g, " ").trim().toLowerCase();
    return HEADER_WORDS[key] === 1;
  }

  function cellText(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function chooseNameColumn(rows) {
    var maxCols = 0;
    for (var r = 0; r < rows.length; r++) {
      if (rows[r] && rows[r].length > maxCols) maxCols = rows[r].length;
    }
    if (!maxCols) return 0;

    var best = 0;
    var bestScore = -1e9;
    for (var c = 0; c < maxCols; c++) {
      var values = [];
      var nonEmpty = 0;
      var cjk = 0;
      var numeric = 0;
      var long = 0;
      var headerHits = 0;
      var headerFirst = false;
      for (var i = 0; i < rows.length; i++) {
        var v = rows[i] ? cellText(rows[i][c]) : "";
        if (!v) continue;
        if (isHeaderCell(v)) {
          headerHits++;
          if (nonEmpty === 0) headerFirst = true;
        }
        nonEmpty++;
        cjk += (v.match(/[\u4e00-\u9fff]/g) || []).length;
        if (/^[\d\s.+\-]+$/.test(v)) numeric++;
        if (v.length > 18) long++;
        values.push(v);
      }
      if (!nonEmpty) continue;
      var uniqueCount = uniq(values).length;
      var score = nonEmpty * 2 + uniqueCount * 3 + Math.min(cjk, nonEmpty * 4) * 1.2
        - numeric * 5 - long * 2 + headerHits * 45 + (headerFirst ? 10 : 0);
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  function namesFromRows(rows) {
    if (!rows || !rows.length) return [];
    var col = chooseNameColumn(rows);
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var v = rows[i] ? cellText(rows[i][col]) : "";
      if (!v || isHeaderCell(v)) continue;
      if (/^[\d\s.+\-]+$/.test(v)) continue;
      if (v.length > 40) continue;
      out.push(v);
    }
    return uniq(out).slice(0, MAX_NAMES);
  }

  function parseCsvBuffer(buffer, forceDelim) {
    var text = decodeRosterText(new Uint8Array(buffer));
    var delim = forceDelim || detectDelimiter(text);
    var rows = parseDelimitedRows(text, delim);
    var names = namesFromRows(rows);
    if (!names.length) throw new Error("没有在文件里找到名字，请确认姓名单独占一列");
    return names;
  }

  function xlsxColIndex(ref) {
    var letters = String(ref || "").replace(/[^A-Za-z]/g, "").toUpperCase();
    var n = 0;
    for (var i = 0; i < letters.length; i++) {
      n = n * 26 + (letters.charCodeAt(i) - 64);
    }
    return Math.max(0, n - 1);
  }

  function normalizeXlsxTarget(target) {
    var t = String(target || "").replace(/\\/g, "/");
    if (t.charAt(0) === "/") return t.slice(1);
    if (t.indexOf("xl/") === 0) return t;
    var parts = ("xl/" + t).split("/");
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p || p === ".") continue;
      if (p === "..") { out.pop(); continue; }
      out.push(p);
    }
    return out.join("/");
  }

  function parseXlsxBuffer(buffer) {
    if (!window.fflate || typeof window.fflate.unzipSync !== "function") {
      throw new Error("Excel 读取组件没有加载，请刷新页面后再试");
    }
    var zip;
    try {
      zip = window.fflate.unzipSync(new Uint8Array(buffer));
    } catch (e) {
      throw new Error("这个文件不是有效的 .xlsx，请另存为 .xlsx 或 .csv");
    }

    function zipText(path) {
      var bytes = zip[path];
      if (!bytes) return "";
      try { return window.fflate.strFromU8(bytes); } catch (e) { return ""; }
    }

    function xmlDoc(text) {
      if (!text) return null;
      try {
        var doc = new DOMParser().parseFromString(text, "application/xml");
        if (!doc || doc.getElementsByTagName("parsererror").length) return null;
        return doc;
      } catch (e) {
        return null;
      }
    }

    var shared = [];
    var ssDoc = xmlDoc(zipText("xl/sharedStrings.xml"));
    if (ssDoc) {
      var sis = ssDoc.getElementsByTagName("si");
      for (var si = 0; si < sis.length; si++) {
        var ts = sis[si].getElementsByTagName("t");
        var s = "";
        for (var ti = 0; ti < ts.length; ti++) s += ts[ti].textContent;
        shared.push(s);
      }
    }

    var relTargets = {};
    var relDoc = xmlDoc(zipText("xl/_rels/workbook.xml.rels"));
    if (relDoc) {
      var rels = relDoc.getElementsByTagName("Relationship");
      for (var ri = 0; ri < rels.length; ri++) {
        var rid = rels[ri].getAttribute("Id");
        var target = rels[ri].getAttribute("Target");
        if (rid && target) relTargets[rid] = target;
      }
    }

    var sheetPath = "";
    var wbDoc = xmlDoc(zipText("xl/workbook.xml"));
    if (wbDoc) {
      var sheetNodes = wbDoc.getElementsByTagName("sheet");
      if (sheetNodes.length) {
        var relId = sheetNodes[0].getAttribute("r:id");
        if (!relId) {
          try {
            relId = sheetNodes[0].getAttributeNS(
              "http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
          } catch (e) { relId = ""; }
        }
        if (relId && relTargets[relId]) sheetPath = normalizeXlsxTarget(relTargets[relId]);
      }
    }
    if (!sheetPath) {
      var keys = Object.keys(zip);
      for (var k = 0; k < keys.length; k++) {
        if (/^xl\/worksheets\/[^/]+\.xml$/.test(keys[k])) { sheetPath = keys[k]; break; }
      }
    }
    if (!sheetPath) throw new Error("Excel 里没有找到工作表");

    var sheetDoc = xmlDoc(zipText(sheetPath));
    if (!sheetDoc) throw new Error("这个工作表读不出来，请另存为 .csv 再试");

    var rowNodes = sheetDoc.getElementsByTagName("row");
    var rows = [];
    for (var r = 0; r < rowNodes.length && rows.length < 2000; r++) {
      var rowNode = rowNodes[r];
      var rowNum = parseInt(rowNode.getAttribute("r"), 10);
      var rowIndex = rowNum > 0 ? rowNum - 1 : rows.length;
      var cells = rowNode.getElementsByTagName("c");
      var arr = [];
      for (var ci = 0; ci < cells.length; ci++) {
        var cell = cells[ci];
        var ref = cell.getAttribute("r") || "";
        var col = ref ? xlsxColIndex(ref) : arr.length;
        var type = cell.getAttribute("t") || "";
        var value = "";
        if (type === "inlineStr") {
          var its = cell.getElementsByTagName("t");
          for (var iti = 0; iti < its.length; iti++) value += its[iti].textContent;
        } else {
          var vNode = cell.getElementsByTagName("v")[0];
          value = vNode ? vNode.textContent : "";
          if (type === "s") {
            var ssIndex = parseInt(value, 10);
            value = isFinite(ssIndex) ? (shared[ssIndex] || "") : "";
          } else if (type === "b") {
            value = value === "1" ? "TRUE" : "FALSE";
          }
        }
        if (value !== "") arr[col] = value;
      }
      rows[rowIndex] = arr;
    }

    var names = namesFromRows(rows);
    if (!names.length) throw new Error("没有在表格里找到姓名列，请把姓名单独放一列");
    return names;
  }

  function parseRosterFile(file) {
    var filename = file && file.name ? file.name : "";
    var ext = filename.indexOf(".") !== -1 ? filename.split(".").pop().toLowerCase() : "";
    if (ext === "xls") throw new Error("老版 .xls 暂不支持，请另存为 .xlsx 或 .csv");
    return readArrayBuffer(file).then(function (buffer) {
      var bytes = new Uint8Array(buffer);
      var isZip = bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4B;
      if (ext === "xlsx" || isZip) return parseXlsxBuffer(buffer);
      if (ext === "tsv") return parseCsvBuffer(buffer, "\t");
      return parseCsvBuffer(buffer, null);
    });
  }

  function handleRosterFile(file) {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      toast("文件太大了，请精简到 12MB 以内再试");
      return;
    }
    var btn = $("btnImportRoster");
    var label = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "正在读取…"; }
    Promise.resolve().then(function () {
      return parseRosterFile(file);
    }).then(function (names) {
      if (!names || !names.length) throw new Error("没有读到名字");
      var ta = $("rosterInput");
      ta.value = names.join("\n");
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      var pn = $("presetName");
      if (pn && !pn.value.trim()) {
        var base = String(file.name || "").replace(/\.[^.]+$/, "").replace(/\s+/g, " ").trim().slice(0, MAX_PRESET_NAME);
        if (base) pn.value = base;
      }
      toast("已读取 " + names.length + " 个名字，确认后点「保存名单」");
    }).catch(function (err) {
      Sound.error();
      toast(err && err.message ? err.message : "读取失败，请换一个文件试试");
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = label; }
    });
  }

  /* ---------- 状态 ---------- */

  function defaults() {
    return {
      v: 1,
      names: DEMO_NAMES.slice(),
      drawn: [],
      count: 1,
      anim: "wheel",
      animSec: 3,
      remove: true,
      sound: true,
      skipAnim: false,
      bg: { kind: "preset", preset: "aurora", image: "", dim: 30, blur: 0, x: 0, y: 0, zoom: 1, rotate: 0 },
      history: [],
      presets: [],
      guideSeen: false
    };
  }

  function findPreset(id) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].id === id) return PRESETS[i];
    }
    return null;
  }

  function findAnim(id) {
    for (var i = 0; i < ANIMS.length; i++) {
      if (ANIMS[i].id === id) return ANIMS[i];
    }
    return null;
  }

  function newPresetId() {
    return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function findSavedPreset(id) {
    for (var i = 0; i < state.presets.length; i++) {
      if (state.presets[i].id === id) return state.presets[i];
    }
    return null;
  }

  function sameNames(a, b) {
    if (!isArray(a) || !isArray(b) || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function loadState() {
    var d = defaults();
    var raw = null;
    try { raw = window.localStorage.getItem(STORAGE_KEY); } catch (e) { return d; }
    if (!raw) return d;

    var s = null;
    try { s = JSON.parse(raw); } catch (e) { return d; }
    if (!s || typeof s !== "object") return d;

    var out = d;

    if (isArray(s.names)) {
      var names = uniq(s.names.filter(isStr).map(function (n) { return n.trim(); }).filter(function (n) { return n.length > 0; }));
      if (names.length) out.names = names.slice(0, MAX_NAMES);
    }

    if (isArray(s.drawn)) {
      out.drawn = uniq(s.drawn.filter(isStr)).filter(function (n) {
        return out.names.indexOf(n) !== -1;
      });
    }

    if (typeof s.count === "number" && isFinite(s.count)) {
      out.count = clamp(Math.round(s.count), 1, MAX_COUNT);
    }
    if (isStr(s.anim) && findAnim(s.anim)) out.anim = s.anim;
    if (typeof s.animSec === "number" && isFinite(s.animSec)) {
      out.animSec = clamp(Math.round(s.animSec * 2) / 2, 1, 6);
    }
    if (typeof s.remove === "boolean") out.remove = s.remove;
    if (typeof s.sound === "boolean") out.sound = s.sound;
    if (typeof s.skipAnim === "boolean") out.skipAnim = s.skipAnim;

    if (s.bg && typeof s.bg === "object") {
      var bg = s.bg;
      var preset = findPreset(bg.preset) ? bg.preset : "aurora";
      out.bg = {
        kind: bg.kind === "image" ? "image" : "preset",
        preset: preset,
        image: isStr(bg.image) && bg.image.indexOf("data:image/") === 0 ? bg.image : "",
        dim: typeof bg.dim === "number" && isFinite(bg.dim) ? clamp(Math.round(bg.dim), 0, 80) : 30,
        blur: typeof bg.blur === "number" && isFinite(bg.blur) ? clamp(Math.round(bg.blur), 0, 16) : 0,
        x: typeof bg.x === "number" && isFinite(bg.x) ? clamp(Math.round(bg.x), -12, 12) : 0,
        y: typeof bg.y === "number" && isFinite(bg.y) ? clamp(Math.round(bg.y), -12, 12) : 0,
        zoom: typeof bg.zoom === "number" && isFinite(bg.zoom) ? clamp(Math.round(bg.zoom * 100) / 100, 1, 2.5) : 1,
        rotate: typeof bg.rotate === "number" && isFinite(bg.rotate) ? clamp(Math.round(bg.rotate), -180, 180) : 0
      };
      if (out.bg.kind === "image" && !out.bg.image) out.bg.kind = "preset";
    }

    if (isArray(s.presets)) {
      var presetNames = {};
      for (var pi = 0; pi < s.presets.length && out.presets.length < MAX_PRESETS; pi++) {
        var p = s.presets[pi];
        if (!p || typeof p !== "object") continue;
        var pname = isStr(p.name) ? p.name.replace(/\s+/g, " ").trim().slice(0, MAX_PRESET_NAME) : "";
        if (!pname || presetNames[pname]) continue;
        var pnames = isArray(p.names)
          ? uniq(p.names.filter(isStr).map(function (n) { return n.trim(); }).filter(function (n) { return n.length > 0; })).slice(0, MAX_NAMES)
          : [];
        if (!pnames.length) continue;
        presetNames[pname] = 1;
        out.presets.push({
          id: isStr(p.id) && p.id ? p.id : newPresetId(),
          name: pname,
          names: pnames,
          t: typeof p.t === "number" ? p.t : Date.now()
        });
      }
    }

    if (isArray(s.history)) {
      var hist = [];
      for (var i = 0; i < s.history.length && hist.length < MAX_HISTORY; i++) {
        var h = s.history[i];
        if (!h || typeof h !== "object") continue;
        if (!isArray(h.names) || !h.names.length) continue;
        var hn = h.names.filter(isStr).slice(0, MAX_COUNT);
        if (!hn.length) continue;
        hist.push({ t: typeof h.t === "number" ? h.t : Date.now(), names: hn });
      }
      out.history = hist;
    }

    out.guideSeen = s.guideSeen === true;

    return out;
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      if (state.bg && state.bg.image) {
        state.bg.image = "";
        state.bg.kind = "preset";
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          applyBackground();
          renderBgGrid();
          toast("图片太大没存下，已换回默认背景");
          return true;
        } catch (e2) { /* 继续走失败分支 */ }
      }
      if (!saveWarned) {
        saveWarned = true;
        toast("这台设备无法保存设置");
      }
      return false;
    }
  }

  function saveSoon() {
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      saveTimer = 0;
      save();
    }, 240);
  }

  function getPool() {
    return state.names.filter(function (n) {
      return state.drawn.indexOf(n) === -1;
    });
  }

  function sample(arr, n) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a.slice(0, n);
  }

  function randomName() {
    var pool = getPool();
    if (!pool.length) return "…";
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /* ---------- 提示 ---------- */

  function toast(msg, ms) {
    var t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      t.classList.remove("is-on");
    }, typeof ms === "number" ? ms : 2400);
  }

  /* ---------- 音效 ---------- */

  var Sound = (function () {
    var ctx = null;

    function getCtx() {
      if (!state || !state.sound) return null;
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (e) { return null; }
      }
      if (ctx.state === "suspended") {
        try { ctx.resume(); } catch (e) { /* 忽略 */ }
      }
      return ctx;
    }

    function blip(freq, dur, type, vol, delay) {
      var c = getCtx();
      if (!c) return;
      try {
        var t0 = c.currentTime + (delay || 0);
        var osc = c.createOscillator();
        var gain = c.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.03);
      } catch (e) { /* 忽略 */ }
    }

    return {
      unlock: function () { getCtx(); },
      tick: function () { blip(920 + Math.random() * 180, 0.05, "square", 0.018); },
      thud: function () { blip(190, 0.18, "sine", 0.09); },
      win: function () {
        var notes = [523.25, 659.25, 783.99, 1046.5];
        for (var i = 0; i < notes.length; i++) {
          blip(notes[i], 0.24, "triangle", 0.065, i * 0.085);
        }
        blip(1318.5, 0.5, "sine", 0.045, 0.36);
      },
      error: function () {
        blip(220, 0.16, "sawtooth", 0.045);
        blip(165, 0.22, "sawtooth", 0.045, 0.1);
      }
    };
  })();

  /* ---------- 彩带 ---------- */

  var Confetti = (function () {
    var canvas = null;
    var ctx = null;
    var w = 0;
    var h = 0;
    var dpr = 1;
    var parts = [];
    var running = false;

    function resize() {
      if (!canvas) return;
      var rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function init() {
      canvas = $("fxCanvas");
      if (!canvas || !canvas.getContext) return;
      ctx = canvas.getContext("2d");
      resize();
      window.addEventListener("resize", resize, { passive: true });
    }

    function burst() {
      if (!ctx) return;
      if (!w || !h) resize();
      var colors = ["#8b5cf6", "#22d3ee", "#f472b6", "#fbbf24", "#a78bfa", "#34d399", "#f97316"];
      for (var i = 0; i < 80; i++) {
        var ang = Math.random() * Math.PI * 2;
        var sp = 3 + Math.random() * 8;
        parts.push({
          x: w * 0.5,
          y: h * 0.4,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 3.5,
          g: 0.2 + Math.random() * 0.1,
          r: 2 + Math.random() * 4,
          rot: Math.random() * 6.28,
          vr: (Math.random() - 0.5) * 0.35,
          age: 0,
          life: 55 + Math.random() * 45,
          color: colors[i % colors.length],
          round: Math.random() < 0.35
        });
      }
      if (!running) {
        running = true;
        window.requestAnimationFrame(frame);
      }
    }

    function frame() {
      if (!ctx) { running = false; return; }
      ctx.clearRect(0, 0, w, h);
      var alive = 0;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.age++;
        if (p.age > p.life) continue;
        p.vy += p.g;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        var alpha = 1 - p.age / p.life;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.6, 0, 6.283);
          ctx.fill();
        } else {
          ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
        }
        ctx.restore();
        alive++;
      }
      parts = parts.filter(function (p) { return p.age <= p.life; });
      if (alive > 0) {
        window.requestAnimationFrame(frame);
      } else {
        running = false;
        ctx.clearRect(0, 0, w, h);
      }
    }

    return { init: init, burst: burst };
  })();

  /* ---------- 动画 ---------- */

  function clearAnimRoot() {
    var root = $("animRoot");
    if (root) root.innerHTML = "";
  }

  var SVG_NS = "http://www.w3.org/2000/svg";
  var WHEEL_MAX_SEGMENTS = 40;

  function wheelPoint(r, angle) {
    var rad = (angle - 90) * Math.PI / 180;
    return { x: 50 + r * Math.cos(rad), y: 50 + r * Math.sin(rad) };
  }

  function buildWheelModel(pool) {
    var total = pool.length;
    var grouped = total > WHEEL_MAX_SEGMENTS;
    var count = grouped ? WHEEL_MAX_SEGMENTS : total;
    var items = [];
    for (var i = 0; i < count; i++) {
      if (grouped) {
        var start = Math.floor(i * total / count);
        var end = Math.floor((i + 1) * total / count) - 1;
        items.push({
          label: start === end ? String(start + 1) : (start + 1) + "-" + (end + 1),
          start: start,
          end: end
        });
      } else {
        items.push({ label: pool[i], start: i, end: i });
      }
    }
    return { items: items, grouped: grouped, total: total, count: count };
  }

  function buildWheelSvg(model) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", "wheel-svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    var n = model.items.length;
    var seg = 360 / n;
    var rOuter = 47.5;
    var fills = [
      "rgba(139, 92, 246, 0.34)",
      "rgba(79, 70, 229, 0.24)",
      "rgba(34, 211, 238, 0.20)",
      "rgba(168, 85, 247, 0.27)"
    ];

    if (n === 1) {
      var circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "50");
      circle.setAttribute("cy", "50");
      circle.setAttribute("r", String(rOuter));
      circle.setAttribute("fill", fills[0]);
      svg.appendChild(circle);
    } else {
      for (var i = 0; i < n; i++) {
        var a0 = i * seg;
        var a1 = a0 + seg;
        var p0 = wheelPoint(rOuter, a0);
        var p1 = wheelPoint(rOuter, a1);
        var path = document.createElementNS(SVG_NS, "path");
        var large = seg > 180 ? 1 : 0;
        path.setAttribute("d",
          "M50 50 L" + p0.x.toFixed(3) + " " + p0.y.toFixed(3) +
          " A" + rOuter + " " + rOuter + " 0 " + large + " 1 " +
          p1.x.toFixed(3) + " " + p1.y.toFixed(3) + " Z");
        path.setAttribute("fill", fills[i % fills.length]);
        path.setAttribute("stroke", "rgba(8, 6, 18, 0.38)");
        path.setAttribute("stroke-width", "0.28");
        svg.appendChild(path);
      }
    }

    var rim = document.createElementNS(SVG_NS, "circle");
    rim.setAttribute("cx", "50");
    rim.setAttribute("cy", "50");
    rim.setAttribute("r", String(rOuter));
    rim.setAttribute("fill", "none");
    rim.setAttribute("stroke", "rgba(255, 255, 255, 0.22)");
    rim.setAttribute("stroke-width", "0.7");
    svg.appendChild(rim);

    var rLabel = 36.5;
    var arc = 2 * Math.PI * rLabel * (seg / 360);
    for (var j = 0; j < n; j++) {
      var center = n === 1 ? 0 : (j + 0.5) * seg;
      var label = model.items[j].label;
      if (label.length > 5) label = label.slice(0, 4) + "…";
      var size = Math.min(3.3, Math.max(1.28, arc / (Math.max(1, label.length) * 1.08)));
      var g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("transform", "rotate(" + center.toFixed(3) + " 50 50)");
      var tx = document.createElementNS(SVG_NS, "text");
      var anchorY = 50 - rLabel;
      tx.setAttribute("x", "50");
      tx.setAttribute("y", String(anchorY));
      tx.setAttribute("text-anchor", "middle");
      tx.setAttribute("dominant-baseline", "middle");
      tx.setAttribute("font-size", size.toFixed(2));
      tx.setAttribute("class", "wheel-label");
      tx.setAttribute("data-angle", center.toFixed(3));
      tx.setAttribute("data-anchor-y", anchorY.toFixed(3));
      tx.setAttribute("transform", "rotate(" + (-center).toFixed(3) + " 50 " + anchorY.toFixed(3) + ")");
      tx.textContent = label;
      g.appendChild(tx);
      svg.appendChild(g);
    }

    return svg;
  }

  function flickPointer(pointer, deg) {
    if (!pointer) return;
    var tip = pointer.querySelector(".wheel-pointer-tip");
    if (!tip) return;
    tip.style.setProperty("--pointer-flick", deg.toFixed(1) + "deg");
    if (pointer._flickTimer) window.clearTimeout(pointer._flickTimer);
    pointer.classList.add("is-flick");
    pointer._flickTimer = window.setTimeout(function () {
      pointer._flickTimer = 0;
      pointer.classList.remove("is-flick");
      tip.style.setProperty("--pointer-flick", "0deg");
    }, 88);
  }

  function animWheel(picks) {
    return new Promise(function (resolve) {
      var finished = false;
      var finishTimer = 0;
      var lockTimer = 0;
      var rafId = 0;
      function settleNow() {
        if (finished) return;
        finished = true;
        if (rafId) { window.cancelAnimationFrame(rafId); rafId = 0; }
        if (finishTimer) { window.clearTimeout(finishTimer); finishTimer = 0; }
        if (lockTimer) { window.clearTimeout(lockTimer); lockTimer = 0; }
        activeSkip = null;
        resolve();
      }
      activeSkip = settleNow;

      var root = $("animRoot");
      var pool = getPool();
      if (!pool.length) pool = picks.slice();
      var model = buildWheelModel(pool);
      var segAngle = 360 / model.items.length;
      var turns = 4 + Math.floor(Math.random() * 3);

      var picksInfo = [];
      for (var pi = 0; pi < picks.length; pi++) {
        var pickIndex = pool.indexOf(picks[pi]);
        if (pickIndex < 0) pickIndex = 0;
        var segIndex = model.grouped
          ? Math.min(model.items.length - 1, Math.floor(pickIndex * model.items.length / model.total))
          : pickIndex;
        var center = model.items.length === 1 ? 0 : (segIndex + 0.5) * segAngle;
        var jitter = picks.length === 1
          ? (Math.random() - 0.5) * segAngle * 0.5
          : (Math.random() - 0.5) * segAngle * 0.3;
        picksInfo.push({ name: picks[pi], center: center + jitter });
      }

      var finalAngle;
      var pointerSpecs = [];
      if (picks.length === 1) {
        finalAngle = turns * 360 + (360 - picksInfo[0].center);
        pointerSpecs.push({ name: picks[0], angle: 0 });
      } else {
        finalAngle = turns * 360 + Math.random() * 360;
        for (var pj = 0; pj < picksInfo.length; pj++) {
          pointerSpecs.push({
            name: picksInfo[pj].name,
            angle: normalizeAngle(picksInfo[pj].center + finalAngle)
          });
        }
      }

      var wrap = el("div", "wheel-wrap");
      wrap.setAttribute("data-wheel-total", String(model.total));
      wrap.setAttribute("data-pointers", String(pointerSpecs.length));
      if (pointerSpecs.length > 1) wrap.classList.add("is-multi-pointers");
      var disc = el("div", "wheel-disc");
      disc.setAttribute("data-wheel-count", String(model.items.length));
      disc.setAttribute("data-wheel-grouped", model.grouped ? "1" : "0");
      disc.appendChild(buildWheelSvg(model));
      var hub = el("div", "wheel-hub");
      var nameEl = el("span", "anim-name");
      nameEl.textContent = "?";
      hub.appendChild(nameEl);
      wrap.appendChild(disc);
      wrap.appendChild(hub);

      var pointerColors = ["#ffffff", "#67e8f9", "#f0abfc", "#fcd34d", "#a7f3d0"];
      var pointers = [];
      for (var pk = 0; pk < pointerSpecs.length; pk++) {
        var spec = pointerSpecs[pk];
        var pointer = el("div", "wheel-pointer");
        pointer.setAttribute("data-name", spec.name);
        pointer.setAttribute("data-angle", spec.angle.toFixed(2));
        pointer.style.setProperty("--pointer-angle", spec.angle.toFixed(2) + "deg");
        var tip = el("i", "wheel-pointer-tip");
        if (pointerSpecs.length > 1) {
          tip.style.setProperty("--pointer-color", pointerColors[pk % pointerColors.length]);
        }
        pointer.appendChild(tip);
        wrap.appendChild(pointer);
        pointers.push(pointer);
      }

      if (model.grouped) {
        var note = el("div", "wheel-note");
        note.textContent = "名单超过 " + WHEEL_MAX_SEGMENTS + " 人，转盘按组显示";
        wrap.appendChild(note);
      }
      clearAnimRoot();
      root.appendChild(wrap);

      var targetMs = animTargetMs();
      var dur = Math.max(700, targetMs - 300);
      disc.style.transition = "transform " + dur + "ms cubic-bezier(.12,.78,.16,1)";
      disc.style.transform = "rotate(0deg)";
      void disc.offsetWidth;
      window.requestAnimationFrame(function () {
        disc.style.transform = "rotate(" + finalAngle + "deg)";
      });

      var labels = disc.querySelectorAll(".wheel-label");
      function uprightLabels(angle) {
        for (var k = 0; k < labels.length; k++) {
          var c = Number(labels[k].getAttribute("data-angle")) || 0;
          var ay = labels[k].getAttribute("data-anchor-y") || "13.5";
          labels[k].setAttribute("transform", "rotate(" + (-(c + angle)).toFixed(2) + " 50 " + ay + ")");
        }
      }
      function currentDiscAngle() {
        var tr = window.getComputedStyle(disc).transform;
        if (!tr || tr === "none") return 0;
        var m = tr.match(/matrix\(([^)]+)\)/);
        if (m) {
          var p = m[1].split(",").map(Number);
          return Math.atan2(p[1], p[0]) * 180 / Math.PI;
        }
        var m3 = tr.match(/matrix3d\(([^)]+)\)/);
        if (m3) {
          var q = m3[1].split(",").map(Number);
          return Math.atan2(q[1], q[0]) * 180 / Math.PI;
        }
        return 0;
      }

      var startedAt = 0;
      var lastBoundary = -1;
      var flickCursor = 0;
      var lastFlickAt = 0;
      function tick(ts) {
        if (finished) return;
        if (!startedAt) startedAt = ts;
        var angle = currentDiscAngle();
        uprightLabels(angle);
        var boundary = Math.floor(Math.abs(angle) / segAngle);
        if (lastBoundary === -1) {
          lastBoundary = boundary;
        } else if (boundary !== lastBoundary) {
          if (ts - lastFlickAt > 56) {
            lastFlickAt = ts;
            flickPointer(pointers[flickCursor % pointers.length], (flickCursor % 2 ? -1 : 1) * (14 + Math.random() * 7));
            flickCursor++;
            nameEl.textContent = randomName();
            Sound.tick();
          }
          lastBoundary = boundary;
        }
        if (ts - startedAt < dur) rafId = window.requestAnimationFrame(tick);
      }
      rafId = window.requestAnimationFrame(tick);

      var locked = false;
      function lockWheel() {
        if (finished || locked) return;
        locked = true;
        if (lockTimer) { window.clearTimeout(lockTimer); lockTimer = 0; }
        uprightLabels(currentDiscAngle());
        nameEl.textContent = picks.length === 1 ? picks[0] : (picks[0] + " +" + (picks.length - 1));
        for (var qi = 0; qi < pointers.length; qi++) {
          pointers[qi].classList.add("is-locked");
          var ft = pointers[qi].querySelector(".wheel-pointer-tip");
          if (ft) ft.style.setProperty("--pointer-flick", "0deg");
        }
        Sound.thud();
        finishTimer = window.setTimeout(settleNow, 300);
      }
      disc.addEventListener("transitionend", function (event) {
        if (event && event.target !== disc) return;
        if (event && event.propertyName && event.propertyName !== "transform") return;
        lockWheel();
      });
      lockTimer = window.setTimeout(lockWheel, dur + 140);
    });
  }

  function animSlot(picks) {
    return new Promise(function (resolve) {
      var finished = false;
      var finishTimer = 0;
      var tickTimer = 0;
      function settleNow() {
        if (finished) return;
        finished = true;
        if (tickTimer) { window.clearInterval(tickTimer); tickTimer = 0; }
        if (finishTimer) { window.clearTimeout(finishTimer); finishTimer = 0; }
        activeSkip = null;
        resolve();
      }
      activeSkip = settleNow;

      var root = $("animRoot");
      var pool = getPool();
      if (!pool.length) pool = picks.slice();
      if (!pool.length) pool = ["…"];

      var winners = picks.slice();
      if (!winners.length) winners = [pool[0]];
      while (winners.length < 3) winners.push(picks[winners.length % picks.length]);

      var rows = Math.max(1, Math.ceil(winners.length / 7));
      var cols = Math.max(3, Math.ceil(winners.length / rows));
      var machine = el("div", "slot-machine");
      machine.style.setProperty("--cols", String(cols));
      machine.setAttribute("data-cols", String(cols));
      machine.setAttribute("data-rows", String(rows));

      var reelMeta = [];
      var reelIndex = 0;
      for (var rr = 0; rr < rows; rr++) {
        var row = el("div", "slot-row");
        for (var cc = 0; cc < cols; cc++) {
          if (reelIndex >= winners.length) {
            row.appendChild(el("div", "reel-ghost"));
            continue;
          }
          var winner = winners[reelIndex];
          var reel = el("div", "reel");
          var strip = el("div", "reel-strip");
          var count = 18;
          var target = 13 + Math.floor(Math.random() * 3);
          for (var i = 0; i < count; i++) {
            var item = el("div", "reel-item");
            item.textContent = pool[(i + reelIndex * 5 + rr * 3) % pool.length];
            strip.appendChild(item);
          }
          strip.children[target].textContent = winner;
          reel.setAttribute("data-winner", winner);
          reel.appendChild(strip);
          row.appendChild(reel);
          reelMeta.push({ strip: strip, target: target, winner: winner });
          reelIndex++;
        }
        machine.appendChild(row);
      }

      clearAnimRoot();
      root.appendChild(machine);

      var rootH = root.clientHeight || 520;
      var pad = window.innerWidth >= 900 ? 40 : 32;
      var rowGap = window.innerWidth >= 900 ? 12 : 10;
      var avail = rootH - pad - (rows - 1) * rowGap - 12;
      var maxItem = window.innerWidth >= 900 ? 104 : 84;
      var itemH = Math.max(26, Math.min(maxItem, Math.floor(avail / (rows * 3))));
      machine.style.setProperty("--reel-h", itemH + "px");

      var machineW = machine.getBoundingClientRect().width || 340;
      var reelW = (machineW - pad - rowGap * (cols - 1)) / cols;
      var maxLen = 2;
      for (var n = 0; n < pool.length; n++) {
        maxLen = Math.min(4, Math.max(maxLen, pool[n].length));
      }
      var maxFont = window.innerWidth >= 900 ? 29 : 23;
      var fontSize = Math.max(10, Math.min(maxFont, Math.floor(reelW * 0.9 / maxLen)));
      machine.style.setProperty("--slot-font", fontSize + "px");

      var firstItem = machine.querySelector(".reel-item");
      if (firstItem) itemH = Math.round(firstItem.getBoundingClientRect().height) || itemH;

      var targetMs = animTargetMs();
      var total = Math.max(900, targetMs - 120);
      var lastStop = 0;
      for (var r = 0; r < reelMeta.length; r++) {
        (function (meta, idx) {
          var target = meta.target;
          var dur = Math.max(420, Math.round(total * (0.80 + (idx % 3) * 0.10)) + Math.floor(Math.random() * 30));
          lastStop = Math.max(lastStop, dur);
          meta.strip.style.transition = "transform " + dur + "ms cubic-bezier(.12,.72,.12,1)";
          meta.strip.style.transform = "translateY(0px)";
          void meta.strip.offsetWidth;
          window.requestAnimationFrame(function () {
            meta.strip.style.transform = "translateY(" + (-(target * itemH) + itemH) + "px)";
          });
        })(reelMeta[r], r);
      }

      tickTimer = window.setInterval(function () { Sound.tick(); }, 85);
      finishTimer = window.setTimeout(function () {
        if (finished) return;
        window.clearInterval(tickTimer);
        tickTimer = 0;
        Sound.thud();
        settleNow();
      }, Math.max(total + 60, lastStop + 50));
    });
  }

  var SPOT_MAX_CHIPS = 48;
  var CARD_SHUFFLES = ["fan", "cut", "cascade"];
  var cardShuffleCursor = 0;

  function shuffleCopy(arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function animSpotlight(picks) {
    return new Promise(function (resolve) {
      var settled = false;
      var settleTimer = 0;
      var rafHandle = 0;
      function settleNow() {
        if (settled) return;
        settled = true;
        if (rafHandle) { window.cancelAnimationFrame(rafHandle); rafHandle = 0; }
        if (settleTimer) { window.clearTimeout(settleTimer); settleTimer = 0; }
        activeSkip = null;
        resolve();
      }
      activeSkip = settleNow;

      var root = $("animRoot");
      var pool = getPool();
      if (!pool.length) pool = picks.slice();
      if (!pool.length) pool = ["…"];

      var targets = picks.slice();
      if (!targets.length) targets = [pool[0]];

      var display = shuffleCopy(pool);
      if (display.length > SPOT_MAX_CHIPS) {
        display = targets.slice();
        var rest = shuffleCopy(pool);
        for (var d = 0; d < rest.length && display.length < SPOT_MAX_CHIPS; d++) {
          if (display.indexOf(rest[d]) === -1) display.push(rest[d]);
        }
      }

      var stage = el("div", "spot-stage");
      stage.setAttribute("data-targets", String(targets.length));
      var wall = el("div", "spot-wall");
      wall.setAttribute("data-total", String(display.length));
      var chipMap = {};
      for (var c = 0; c < display.length; c++) {
        var chip = el("div", "spot-chip");
        chip.textContent = display[c];
        chip.setAttribute("data-name", display[c]);
        chip.style.setProperty("--r", ((Math.random() * 8) - 4).toFixed(1) + "deg");
        chip.style.setProperty("--dy", ((Math.random() * 5) - 2.5).toFixed(1) + "px");
        if (display[c].length >= 5) chip.style.gridColumn = "span 2";
        wall.appendChild(chip);
        chipMap[display[c]] = chip;
      }
      stage.appendChild(wall);
      if (pool.length > SPOT_MAX_CHIPS) {
        var note = el("div", "spot-note");
        note.textContent = "名单较多，亮出 " + SPOT_MAX_CHIPS + " 个名字";
        stage.appendChild(note);
      }

      clearAnimRoot();
      root.appendChild(stage);

      window.requestAnimationFrame(function () {
        if (settled) return;
        var chips = stage.querySelectorAll(".spot-chip");
        var stageRect = stage.getBoundingClientRect();
        if (!chips.length || !stageRect.width) {
          settleTimer = window.setTimeout(settleNow, 900);
          return;
        }

        function centerOf(node) {
          var r = node.getBoundingClientRect();
          return {
            x: r.left - stageRect.left + r.width / 2,
            y: r.top - stageRect.top + r.height / 2
          };
        }

        var chipInfo = [];
        for (var ci = 0; ci < chips.length; ci++) {
          var cr = chips[ci].getBoundingClientRect();
          var cp = centerOf(chips[ci]);
          chipInfo.push({
            node: chips[ci],
            name: chips[ci].getAttribute("data-name"),
            x: cp.x,
            y: cp.y,
            hitR: Math.max(28, Math.min(50, cr.width * 0.58)),
            until: 0
          });
        }

        function clearBeams() {
          for (var cb = 0; cb < chipInfo.length; cb++) {
            chipInfo[cb].node.classList.remove("is-beam");
            chipInfo[cb].until = 0;
          }
        }

        function easeInOutCubic(t) {
          return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        }

        function setLight(light, x, y) {
          light.style.transform = "translate3d(" + x + "px," + y + "px,0) translate(-50%,-50%)";
        }

        var nowFn = (window.performance && window.performance.now)
          ? function () { return window.performance.now(); }
          : function () { return Date.now(); };
        var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        var lockDurMs = reduceMotion ? 160 : Math.max(140, Math.round(animTargetMs() * 0.14));
        var lockAtOffset = reduceMotion ? 700 : Math.round(animTargetMs() * 0.72);

        var beams = [];
        for (var i = 0; i < targets.length; i++) {
          var hue = (265 + i * 47) % 360;
          var color = "hsl(" + hue + ", 90%, 66%)";
          var light = el("div", "spot-light");
          light.style.setProperty("--c", color);
          light.setAttribute("data-target", targets[i]);
          stage.appendChild(light);

          var startChip = chipInfo[Math.floor(Math.random() * chipInfo.length)];
          var startX = startChip.x + (Math.random() * 2 - 1) * 9;
          var startY = startChip.y + (Math.random() * 2 - 1) * 9;
          setLight(light, startX, startY);
          beams.push({
            el: light,
            color: color,
            targetName: targets[i],
            currentChip: startChip,
            x: startX,
            y: startY,
            fromX: startX,
            fromY: startY,
            toX: startX,
            toY: startY,
            legStart: 0,
            legDur: 520,
            mode: "sweep",
            lockFromX: startX,
            lockFromY: startY,
            lockToX: startX,
            lockToY: startY,
            lockStart: 0,
            lockDur: lockDurMs,
            locked: false
          });
        }

        stage.setAttribute("data-beam-hits", "0");
        var beamHits = 0;
        var startAt = nowFn();
        var lockAt = startAt + lockAtOffset;
        var finished = false;

        function pickNext(beam) {
          var best = null;
          for (var tries = 0; tries < 12; tries++) {
            var c = chipInfo[Math.floor(Math.random() * chipInfo.length)];
            var dx = c.x - beam.x;
            var dy = c.y - beam.y;
            if (c !== beam.currentChip && dx * dx + dy * dy > 55 * 55) {
              best = c;
              break;
            }
            if (!best) best = c;
          }
          beam.currentChip = best;
          beam.fromX = beam.x;
          beam.fromY = beam.y;
          beam.toX = best.x;
          beam.toY = best.y;
          beam.legStart = nowFn();
          beam.legDur = 420 + Math.random() * 260;
          Sound.tick();
        }

        function beginLock(beam, now) {
          var tc = chipMap[beam.targetName];
          var p = tc ? centerOf(tc) : { x: beam.x, y: beam.y };
          beam.mode = "lock";
          beam.lockFromX = beam.x;
          beam.lockFromY = beam.y;
          beam.lockToX = p.x;
          beam.lockToY = p.y;
          beam.lockStart = now;
          beam.lockDur = lockDurMs;
        }

        function finishAll() {
          if (finished) return;
          finished = true;
          if (rafHandle) { window.cancelAnimationFrame(rafHandle); rafHandle = 0; }
          stage.classList.add("is-locked");
          clearBeams();
          Sound.thud();
          settleTimer = window.setTimeout(settleNow, reduceMotion ? 300 : Math.max(180, Math.round(animTargetMs() * 0.14)));
        }

        function frame(now) {
          if (finished) return;
          var allLocked = true;
          for (var bi = 0; bi < beams.length; bi++) {
            var beam = beams[bi];
            if (beam.locked) continue;
            allLocked = false;

            if (beam.mode === "sweep") {
              if (now >= lockAt) {
                beginLock(beam, now);
              } else {
                var t = (now - beam.legStart) / beam.legDur;
                if (t >= 1) {
                  beam.x = beam.toX;
                  beam.y = beam.toY;
                  setLight(beam.el, beam.x, beam.y);
                  pickNext(beam);
                } else {
                  var e = easeInOutCubic(Math.max(0, Math.min(1, t)));
                  beam.x = beam.fromX + (beam.toX - beam.fromX) * e;
                  beam.y = beam.fromY + (beam.toY - beam.fromY) * e;
                  setLight(beam.el, beam.x, beam.y);
                }
              }
            }

            if (beam.mode === "lock") {
              var lt = Math.min(1, (now - beam.lockStart) / beam.lockDur);
              var le = easeInOutCubic(lt);
              beam.x = beam.lockFromX + (beam.lockToX - beam.lockFromX) * le;
              beam.y = beam.lockFromY + (beam.lockToY - beam.lockFromY) * le;
              setLight(beam.el, beam.x, beam.y);
              if (lt >= 1) {
                beam.locked = true;
                beam.el.classList.add("is-locked");
                beam.el.setAttribute("data-name", beam.targetName);
                var targetChip = chipMap[beam.targetName];
                if (targetChip) {
                  targetChip.classList.add("is-lit");
                  targetChip.style.setProperty("--lit-color", beam.color);
                }
              }
            }

            if (beam.mode === "sweep") {
              for (var hi = 0; hi < chipInfo.length; hi++) {
                var hit = chipInfo[hi];
                var hx = hit.x - beam.x;
                var hy = hit.y - beam.y;
                var hr = hit.hitR + 4;
                if (hx * hx + hy * hy <= hr * hr) {
                  if (!hit.node.classList.contains("is-beam")) {
                    beamHits++;
                    stage.setAttribute("data-beam-hits", String(beamHits));
                  }
                  hit.node.classList.add("is-beam");
                  hit.node.style.setProperty("--beam-color", beam.color);
                  hit.until = now + 220;
                }
              }
            }
          }

          for (var qi = 0; qi < chipInfo.length; qi++) {
            var q = chipInfo[qi];
            if (q.until && now > q.until) {
              q.node.classList.remove("is-beam");
              q.until = 0;
            }
          }

          if (allLocked) {
            finishAll();
            return;
          }
          rafHandle = window.requestAnimationFrame(frame);
        }

        for (var b = 0; b < beams.length; b++) pickNext(beams[b]);
        rafHandle = window.requestAnimationFrame(frame);
      });
    });
  }

  function animCards(picks) {
    return new Promise(function (resolve) {
      var finished = false;
      var timers = [];
      var shuffleSound = 0;
      function later(fn, ms) {
        var id = window.setTimeout(function () {
          var at = timers.indexOf(id);
          if (at !== -1) timers.splice(at, 1);
          if (finished) return;
          fn();
        }, ms);
        timers.push(id);
        return id;
      }
      function settleNow() {
        if (finished) return;
        finished = true;
        for (var i = 0; i < timers.length; i++) window.clearTimeout(timers[i]);
        timers = [];
        if (shuffleSound) { window.clearInterval(shuffleSound); shuffleSound = 0; }
        activeSkip = null;
        resolve();
      }
      activeSkip = settleNow;

      var root = $("animRoot");
      var pool = getPool();
      if (!pool.length) pool = picks.slice();
      if (!pool.length) pool = ["…"];

      var targets = picks.slice();
      if (!targets.length) targets = [pool[0]];
      var n = targets.length;
      var fanMode = n === 1;

      var stage = el("div", "card-stage");
      stage.setAttribute("data-total", String(n));
      var shuffleStyle = CARD_SHUFFLES[cardShuffleCursor % CARD_SHUFFLES.length];
      cardShuffleCursor++;
      stage.setAttribute("data-shuffle", shuffleStyle);
      stage.classList.add("is-shuffling");

      var cards = [];
      var winnerCards = [];

      function makeCard(name, isWinner) {
        var card = el("div", "flip-card");
        card.setAttribute("data-name", name);
        var inner = el("div", "flip-inner");
        var back = el("div", "flip-face flip-back");
        var mark = el("span", "fc-mark");
        mark.textContent = "?";
        back.appendChild(mark);
        var front = el("div", "flip-face flip-front");
        var fc = el("span", "fc-name");
        fc.textContent = randomName();
        front.appendChild(fc);
        inner.appendChild(back);
        inner.appendChild(front);
        card.appendChild(inner);
        if (isWinner) winnerCards.push(card);
        return card;
      }

      function prepShuffle(card, index, total, fanMode) {
        var dir = index < total / 2 ? -1 : 1;
        var baseX = fanMode ? 15 : 9;
        var spanX = fanMode ? 11 : 13;
        var baseY = fanMode ? 6 : 4;
        var spanY = fanMode ? 4 : 7;
        card.style.setProperty("--sh-x", (dir * (baseX + Math.random() * spanX)).toFixed(1) + "px");
        card.style.setProperty("--sh-y", (((Math.random() * 2) - 1) * (baseY + Math.random() * spanY)).toFixed(1) + "px");
        card.style.setProperty("--sh-r", (((Math.random() * 2) - 1) * (fanMode ? 3.5 : 5.5)).toFixed(1) + "deg");
        card.style.setProperty("--sd", Math.min(170, index * 16) + "ms");
      }

      if (fanMode) {
        var fan = el("div", "card-fan");
        var slots = n === 1 ? [3] : (n === 2 ? [2, 4] : [2, 3, 4]);
        for (var i = 0; i < 7; i++) {
          var slot = slots.indexOf(i);
          var isWinner = slot !== -1;
          var name = isWinner ? targets[slot] : randomName();
          var card = makeCard(name, isWinner);
          card.style.setProperty("--r", ((i - 3) * 11) + "deg");
          card.style.setProperty("--y", (Math.abs(i - 3) * 7) + "px");
          card.style.setProperty("--d", (i * 37) + "ms");
          prepShuffle(card, i, 7, true);
          card.style.zIndex = String(10 - Math.abs(i - 3));
          fan.appendChild(card);
          cards.push(card);
        }
        stage.appendChild(fan);
      } else {
        var cols = n <= 4 ? n : (n <= 12 ? 5 : 6);
        var grid = el("div", "card-grid");
        if (n > 12) grid.classList.add("is-dense");
        grid.style.setProperty("--cols", String(cols));
        for (var g = 0; g < n; g++) {
          var gc = makeCard(targets[g], true);
          gc.style.setProperty("--d", (g * 31) + "ms");
          prepShuffle(gc, g, n, false);
          grid.appendChild(gc);
          cards.push(gc);
        }
        stage.appendChild(grid);
      }

      clearAnimRoot();
      root.appendChild(stage);

      if (!fanMode) {
        var gridEl = stage.querySelector(".card-grid");
        if (gridEl) {
          var gridW = gridEl.getBoundingClientRect().width || 320;
          var gap = parseFloat(window.getComputedStyle(gridEl).columnGap) || 10;
          var cardW = (gridW - gap * (cols - 1)) / cols;
          var maxLen = 1;
          for (var q = 0; q < targets.length; q++) maxLen = Math.max(maxLen, targets[q].length);
          var cap = n === 2 ? 26 : (n === 3 ? 22 : (n <= 6 ? 20 : (n <= 12 ? 14 : 13)));
          var font = Math.max(9, Math.min(cap, Math.floor((cardW - 12) / maxLen)));
          gridEl.style.setProperty("--fc-font", font + "px");
        }
      }

      var targetMs = animTargetMs();
      var shuffleMs = Math.max(380, Math.min(1600, Math.round(targetMs * 0.42)));
      var available = Math.max(260, targetMs - shuffleMs);
      var flipAnimMs = Math.max(160, Math.min(760, Math.round(targetMs * 0.18)));
      var revealCount = Math.max(1, winnerCards.length);
      var revealBudget = Math.max(120, available - 160);
      var stagger = revealCount > 1
        ? Math.max(0, Math.min(150, Math.round((revealBudget - flipAnimMs - 80) / (revealCount - 1))))
        : 0;
      var revealStart = revealCount === 1
        ? Math.max(80, available - flipAnimMs - 120)
        : 80;
      stage.style.setProperty("--shuffle-anim-ms", Math.max(180, shuffleMs - 180) + "ms");
      stage.style.setProperty("--flip-ms", flipAnimMs + "ms");
      stage.style.setProperty("--flip-half", Math.round(flipAnimMs / 2) + "ms");

      shuffleSound = window.setInterval(function () { Sound.tick(); }, 110);

      later(function () {
        if (shuffleSound) { window.clearInterval(shuffleSound); shuffleSound = 0; }
        stage.classList.remove("is-shuffling");

        for (var j = 0; j < cards.length; j++) {
          if (winnerCards.indexOf(cards[j]) === -1) cards[j].classList.add("is-out");
        }
        for (var k = 0; k < winnerCards.length; k++) {
          if (fanMode) winnerCards[k].classList.add("is-winner");
        }

        for (var w = 0; w < winnerCards.length; w++) {
          (function (card, index, name) {
            later(function () {
              card.querySelector(".fc-name").textContent = name;
              card.classList.add("is-flipped");
              Sound.tick();
            }, revealStart + index * stagger);
          })(winnerCards[w], w, targets[w]);
        }

        later(function () {
          Sound.thud();
          settleNow();
        }, available);
      }, shuffleMs);
    });
  }

  function runAnim(picks) {
    switch (state.anim) {
      case "slot": return animSlot(picks);
      case "spotlight": return animSpotlight(picks);
      case "cards": return animCards(picks);
      default: return animWheel(picks);
    }
  }

  /* ---------- 抽取流程 ---------- */

  function setStageDrawing(on) {
    var stage = $("stage");
    if (!stage) return;
    if (on) stage.classList.add("is-drawing");
    else stage.classList.remove("is-drawing");
  }

  function startDraw() {
    if (busy) return;
    if (!$("modal").hidden) return;

    var skipBtn = $("btnSkipAnim");
    if (skipBtn) skipBtn.hidden = true;

    var toastEl = $("toast");
    if (toastEl) {
      toastEl.classList.remove("is-on");
      window.clearTimeout(toastTimer);
    }

    var pool = getPool();
    if (!pool.length) {
      Sound.error();
      toast("名单空了，先添加同学");
      window.setTimeout(function () {
        if (!openSheetId) openSheet("sheetRoster");
      }, 520);
      return;
    }

    var want = clamp(state.count, 1, MAX_COUNT);
    var n = Math.min(want, pool.length);
    var overflow = want > pool.length;
    var picks = sample(pool, n);

    hideResult(true);
    Sound.unlock();

    if (state.skipAnim) {
      if (overflow) {
        toast("池里只剩 " + pool.length + " 人，这次抽 " + n + " 个");
      }
      finishDraw(picks);
      return;
    }

    busy = true;
    setStageDrawing(true);

    var settled = false;
    var fallbackTimer = 0;
    function finish() {
      if (settled) return;
      settled = true;
      if (fallbackTimer) { window.clearTimeout(fallbackTimer); fallbackTimer = 0; }
      activeSkip = null;
      activeFinish = null;
      busy = false;
      if (skipBtn) skipBtn.hidden = true;
      if (overflow) {
        toast("池里只剩 " + pool.length + " 人，这次抽 " + n + " 个");
      }
      finishDraw(picks);
    }

    activeFinish = finish;
    activeSkip = null;
    if (skipBtn) skipBtn.hidden = false;

    Promise.resolve()
      .then(function () { return runAnim(picks); })
      .then(finish)
      .catch(finish);

    fallbackTimer = window.setTimeout(function () {
      fallbackTimer = 0;
      finish();
    }, Math.max(1800, animTargetMs() + 1600));
  }

  function skipCurrentDraw() {
    if (!busy) return;
    var cancel = activeSkip;
    activeSkip = null;
    if (cancel) cancel();
    if (activeFinish) {
      var finish = activeFinish;
      activeFinish = null;
      finish();
    }
    clearAnimRoot();
  }

  function finishDraw(picks) {
    state.history.unshift({ t: Date.now(), names: picks.slice() });
    if (state.history.length > MAX_HISTORY) {
      state.history = state.history.slice(0, MAX_HISTORY);
    }
    if (state.remove) {
      for (var i = 0; i < picks.length; i++) {
        if (state.drawn.indexOf(picks[i]) === -1) state.drawn.push(picks[i]);
      }
    }
    save();
    renderAll();
    showResult(picks);
    Sound.win();
    Confetti.burst();
  }

  function showResult(picks) {
    var panel = $("resultPanel");
    var animRoot = $("animRoot");
    if (animRoot) animRoot.classList.add("is-muted");
    panel.setAttribute("data-count", picks.length <= 1 ? "1" : (picks.length === 2 ? "2" : "many"));
    panel.classList.toggle("is-crowded", picks.length >= 20);
    $("resultLabel").textContent = picks.length === 1 ? "本次抽中" : "本次抽中 · " + picks.length + " 人";

    var box = $("resultNames");
    box.innerHTML = "";
    for (var i = 0; i < picks.length; i++) {
      var chip = el("div", "result-name");
      chip.textContent = picks[i];
      chip.style.animationDelay = (i * 45) + "ms";
      box.appendChild(chip);
    }

    panel.hidden = false;
    void panel.offsetWidth;
    panel.classList.add("is-visible");
    box.classList.toggle("is-scrollable", box.scrollHeight > box.clientHeight + 2);

    $("btnAgain").textContent = getPool().length ? "再抽一次" : "名单空了";
  }

  function hideResult(instant) {
    var panel = $("resultPanel");
    if (!panel || panel.hidden) return;
    panel.classList.remove("is-visible");
    var done = function () {
      panel.hidden = true;
      var animRoot = $("animRoot");
      if (animRoot) animRoot.classList.remove("is-muted");
      if (!busy) {
        setStageDrawing(false);
        clearAnimRoot();
      }
    };
    if (instant) done();
    else window.setTimeout(done, 230);
  }

  /* ---------- 渲染 ---------- */

  function renderAll() {
    renderPool();
    renderControls();
    renderRoster(false);
    renderRemovedChips();
    renderHistory();
    renderPresetList();
    renderAnimSec();
  }

  function renderPool() {
    var pool = getPool();
    var text = pool.length + " 人在池";
    if (state.drawn.length) text += " · 已抽 " + state.drawn.length;
    $("poolText").textContent = text;
    $("footnote").textContent = "共 " + state.names.length + " 人" +
      (state.drawn.length ? "，已抽中 " + state.drawn.length + " 人" : "");
    $("btnRestoreQuick").hidden = state.drawn.length === 0;
  }

  function renderControls() {
    var pool = getPool();
    var n = state.count;
    $("countValue").textContent = String(n);
    $("orbNum").textContent = String(n);
    $("drawLabel").textContent = "抽 " + n + " 人";

    var sub = "点击开始";
    if (!pool.length) sub = "名单是空的";
    else if (n > pool.length) sub = "只够抽 " + pool.length + " 人";
    else if (state.skipAnim) sub = "直接出结果";
    $("drawSub").textContent = sub;

    $("btnPlus").disabled = n >= MAX_COUNT;
    $("btnMinus").disabled = n <= 1;
    $("toggleRemove").setAttribute("aria-checked", state.remove ? "true" : "false");
    $("toggleSkipAnim").setAttribute("aria-checked", state.skipAnim ? "true" : "false");
    $("swRemove").setAttribute("aria-checked", state.remove ? "true" : "false");
    $("swSound").setAttribute("aria-checked", state.sound ? "true" : "false");
  }

  function renderRoster(force) {
    var ta = $("rosterInput");
    if (ta && (force || document.activeElement !== ta)) {
      ta.value = state.names.join("\n");
    }
    $("rosterCount").textContent = state.names.length + " 个名字";
    $("rosterMeta").textContent = "共 " + state.names.length + " 人";
  }

  function renderPresetList() {
    var box = $("presetList");
    if (!box) return;
    box.innerHTML = "";
    for (var i = 0; i < state.presets.length; i++) {
      (function (preset) {
        var active = sameNames(state.names, preset.names);
        var item = el("div", "preset-item" + (active ? " is-active" : ""));
        item.setAttribute("data-preset-id", preset.id);

        var apply = el("button", "preset-apply");
        apply.type = "button";
        apply.setAttribute("aria-label", "使用预设 " + preset.name + "，共 " + preset.names.length + " 人");
        var name = el("span", "preset-name");
        name.textContent = preset.name;
        var meta = el("span", "preset-meta");
        meta.textContent = preset.names.length + " 人" + (active ? " · 当前" : " · 点击使用");
        apply.appendChild(name);
        apply.appendChild(meta);
        apply.addEventListener("click", function () { applyPreset(preset.id); });

        var remove = el("button", "preset-del");
        remove.type = "button";
        remove.textContent = "删除";
        remove.setAttribute("aria-label", "删除预设 " + preset.name);
        remove.addEventListener("click", function () { deletePreset(preset.id); });

        item.appendChild(apply);
        item.appendChild(remove);
        box.appendChild(item);
      })(state.presets[i]);
    }
  }

  function renderRemovedChips() {
    var box = $("removedChips");
    if (!box) return;
    box.innerHTML = "";
    for (var i = 0; i < state.drawn.length; i++) {
      (function (name) {
        var chip = el("button", "chip");
        chip.type = "button";
        chip.textContent = name;
        chip.setAttribute("aria-label", "把 " + name + " 放回名单");
        chip.addEventListener("click", function () {
          restoreNames([name]);
        });
        box.appendChild(chip);
      })(state.drawn[i]);
    }
  }

  function renderHistory() {
    var list = $("historyList");
    if (!list) return;
    list.innerHTML = "";
    for (var i = 0; i < state.history.length; i++) {
      (function (h) {
        var row = el("div", "history-item");
        var main = el("div", "history-main");
        var time = el("span", "history-time");
        time.textContent = fmtTime(h.t);
        var names = el("span", "history-names");
        names.textContent = h.names.join("、");
        main.appendChild(time);
        main.appendChild(names);

        var btn = el("button", "mini-restore");
        btn.type = "button";
        btn.textContent = "放回";
        var canRestore = false;
        for (var k = 0; k < h.names.length; k++) {
          if (state.drawn.indexOf(h.names[k]) !== -1) { canRestore = true; break; }
        }
        btn.disabled = !canRestore;
        btn.addEventListener("click", function () { restoreNames(h.names); });

        row.appendChild(main);
        row.appendChild(btn);
        list.appendChild(row);
      })(state.history[i]);
    }
  }

  function renderAnimSec() {
    var input = $("animSec");
    var out = $("animSecVal");
    if (!input) return;
    input.value = String(state.animSec);
    if (out) out.textContent = state.animSec.toFixed(1) + " 秒";
  }

  function renderAnimGrid() {
    var grid = $("animGrid");
    if (!grid) return;
    grid.innerHTML = "";
    for (var i = 0; i < ANIMS.length; i++) {
      (function (a) {
        var btn = el("button", "anim-opt");
        btn.type = "button";
        btn.setAttribute("aria-pressed", state.anim === a.id ? "true" : "false");
        var ic = el("span", "anim-ic");
        ic.textContent = a.icon;
        var tx = el("span", "anim-tx");
        var nm = el("b");
        nm.textContent = a.name;
        var ds = el("small");
        ds.textContent = a.desc;
        tx.appendChild(nm);
        tx.appendChild(ds);
        btn.appendChild(ic);
        btn.appendChild(tx);
        btn.addEventListener("click", function () {
          state.anim = a.id;
          save();
          renderAnimGrid();
          toast("动画：" + a.name);
        });
        grid.appendChild(btn);
      })(ANIMS[i]);
    }
  }

  function renderBgGrid() {
    var grid = $("bgGrid");
    if (!grid) return;
    grid.innerHTML = "";

    for (var i = 0; i < PRESETS.length; i++) {
      (function (p) {
        var wrap = el("div", "bg-item");
        var swatch = el("button", "bg-swatch");
        swatch.type = "button";
        swatch.style.backgroundImage = p.css;
        swatch.setAttribute("aria-label", p.name);
        swatch.setAttribute("aria-pressed", state.bg.kind === "preset" && state.bg.preset === p.id ? "true" : "false");
        swatch.addEventListener("click", function () {
          state.bg.kind = "preset";
          state.bg.preset = p.id;
          save();
          applyBackground();
          renderBgGrid();
          toast("背景：" + p.name);
        });
        var nm = el("span", "bg-name");
        nm.textContent = p.name;
        wrap.appendChild(swatch);
        wrap.appendChild(nm);
        grid.appendChild(wrap);
      })(PRESETS[i]);
    }

    if (state.bg.kind === "image" && state.bg.image) {
      var wrap2 = el("div", "bg-item");
      var swatch2 = el("button", "bg-swatch");
      swatch2.type = "button";
      swatch2.style.backgroundImage = "url(\"" + state.bg.image + "\")";
      swatch2.style.backgroundSize = "cover";
      swatch2.style.backgroundPosition = "center";
      swatch2.setAttribute("aria-label", "我的图片");
      swatch2.setAttribute("aria-pressed", "true");
      swatch2.addEventListener("click", function () { toast("现在用的就是这张图片"); });
      var nm2 = el("span", "bg-name");
      nm2.textContent = "我的图片";
      wrap2.appendChild(swatch2);
      wrap2.appendChild(nm2);
      grid.appendChild(wrap2);
    }
  }

  function coverScale(rotateDeg, xPct, yPct, w, h) {
    var width = w || window.innerWidth || 1;
    var height = h || window.innerHeight || 1;
    var rad = rotateDeg * Math.PI / 180;
    var cos = Math.cos(rad);
    var sin = Math.sin(rad);
    var tx = xPct / 100 * width;
    var ty = yPct / 100 * height;
    var hw = width / 2;
    var hh = height / 2;
    var corners = [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]];
    var need = 1;
    for (var i = 0; i < corners.length; i++) {
      var dx = corners[i][0] - tx;
      var dy = corners[i][1] - ty;
      var lx = dx * cos + dy * sin;
      var ly = -dx * sin + dy * cos;
      need = Math.max(need, Math.abs(lx) * 2 / width, Math.abs(ly) * 2 / height);
    }
    return Math.max(1.06, need * 1.02);
  }

  function updateBgAdjustUI() {
    var box = $("bgAdjust");
    if (!box) return;
    var isPhoto = state.bg.kind === "image" && !!state.bg.image;
    box.hidden = !isPhoto;
    var x = $("bgX");
    var y = $("bgY");
    var zoom = $("bgZoom");
    var rotate = $("bgRotate");
    if (x) x.value = String(state.bg.x);
    if (y) y.value = String(state.bg.y);
    if (zoom) zoom.value = String(state.bg.zoom);
    if (rotate) rotate.value = String(state.bg.rotate);
    var xv = $("bgXVal");
    var yv = $("bgYVal");
    var zv = $("bgZoomVal");
    var rv = $("bgRotateVal");
    if (xv) xv.textContent = (state.bg.x > 0 ? "+" : "") + state.bg.x + "%";
    if (yv) yv.textContent = (state.bg.y > 0 ? "+" : "") + state.bg.y + "%";
    if (zv) zv.textContent = state.bg.zoom.toFixed(2).replace(/0$/, "") + "×";
    if (rv) rv.textContent = state.bg.rotate + "°";
  }

  function applyBackground() {
    var layer = $("bgLayer");
    if (!layer) return;
    var isPhoto = state.bg.kind === "image" && !!state.bg.image;
    if (isPhoto) {
      layer.style.backgroundImage = "url(\"" + state.bg.image + "\")";
      layer.classList.add("has-photo");
      var safe = coverScale(state.bg.rotate, state.bg.x, state.bg.y, layer.clientWidth, layer.clientHeight);
      var scale = Math.max(safe, state.bg.zoom);
      layer.style.transform = "translate(" + state.bg.x + "vw, " + state.bg.y + "vh) scale(" + scale.toFixed(4) + ") rotate(" + state.bg.rotate + "deg)";
    } else {
      var preset = findPreset(state.bg.preset) || PRESETS[0];
      layer.style.backgroundImage = preset.css;
      layer.classList.remove("has-photo");
      layer.style.transform = "";
    }
    layer.style.filter = state.bg.blur > 0 ? "blur(" + state.bg.blur + "px)" : "none";
    var shade = $("bgShade");
    if (shade) shade.style.opacity = String(state.bg.dim / 100);
    var dimInput = $("bgDim");
    if (dimInput) dimInput.value = String(state.bg.dim);
    var blurInput = $("bgBlur");
    if (blurInput) blurInput.value = String(state.bg.blur);
    updateBgAdjustUI();
  }

  /* ---------- 名单操作 ---------- */

  function setCount(next) {
    var v = clamp(Math.round(next), 1, MAX_COUNT);
    if (v === state.count) return;
    state.count = v;
    save();
    renderControls();
  }

  function restoreNames(names) {
    var changed = false;
    for (var i = 0; i < names.length; i++) {
      var idx = state.drawn.indexOf(names[i]);
      if (idx !== -1) {
        state.drawn.splice(idx, 1);
        changed = true;
      }
    }
    if (!changed) {
      toast("这些人已经在名单里了");
      return;
    }
    save();
    renderAll();
    toast(names.length === 1 ? ("已放回 " + names[0]) : "已放回 " + names.length + " 人");
  }

  function restoreAll() {
    if (!state.drawn.length) {
      toast("没有人需要恢复");
      return;
    }
    state.drawn = [];
    save();
    renderAll();
    toast("全部回到名单里了");
  }

  function saveRoster() {
    var list = parseNames($("rosterInput").value);
    if (!list.length) {
      Sound.error();
      toast("至少留一个名字");
      return;
    }
    var trimmed = false;
    if (list.length > MAX_NAMES) {
      list = list.slice(0, MAX_NAMES);
      trimmed = true;
    }
    state.names = list;
    state.drawn = state.drawn.filter(function (n) {
      return list.indexOf(n) !== -1;
    });
    state.count = clamp(state.count, 1, MAX_COUNT);
    save();
    renderAll();
    closeSheet();
    toast(trimmed ? ("名单已保存，只保留前 " + MAX_NAMES + " 个") : ("名单已保存：" + list.length + " 人"));
  }

  function savePresetFromEditor() {
    var list = parseNames($("rosterInput").value);
    if (!list.length) {
      Sound.error();
      toast("名单还是空的，先把名字写上");
      return;
    }
    list = list.slice(0, MAX_NAMES);

    var nameInput = $("presetName");
    var name = (nameInput.value || "").replace(/\s+/g, " ").trim().slice(0, MAX_PRESET_NAME);
    if (!name) {
      Sound.error();
      nameInput.focus();
      toast("先给预设起个名字");
      return;
    }

    var existing = null;
    for (var i = 0; i < state.presets.length; i++) {
      if (state.presets[i].name === name) { existing = state.presets[i]; break; }
    }

    if (existing) {
      existing.names = list;
      existing.t = Date.now();
      var idx = state.presets.indexOf(existing);
      if (idx > 0) {
        state.presets.splice(idx, 1);
        state.presets.unshift(existing);
      }
    } else {
      if (state.presets.length >= MAX_PRESETS) {
        Sound.error();
        toast("最多保存 " + MAX_PRESETS + " 个预设，先删一个吧");
        return;
      }
      state.presets.unshift({ id: newPresetId(), name: name, names: list, t: Date.now() });
    }

    save();
    renderPresetList();
    nameInput.value = "";
    toast((existing ? "已更新预设「" : "已保存预设「") + name + "」· " + list.length + " 人");
  }

  function applyPreset(id, force) {
    var preset = findSavedPreset(id);
    if (!preset) return;
    if (busy) {
      toast("等这次抽完再切换");
      return;
    }

    var ta = $("rosterInput");
    var typed = ta ? parseNames(ta.value) : [];
    if (!force && ta && !sameNames(typed, state.names)) {
      askConfirm("切换预设？", "名单输入框里还有没保存的修改，切换后会丢失。", "仍然切换", function () {
        closeModal();
        applyPreset(id, true);
      });
      return;
    }

    state.names = preset.names.slice(0, MAX_NAMES);
    state.drawn = [];
    state.count = clamp(state.count, 1, Math.min(MAX_COUNT, state.names.length));
    var pnInput = $("presetName");
    if (pnInput) pnInput.value = preset.name;
    hideResult(true);
    save();
    renderAll();
    renderRoster(true);
    closeSheet();
    toast("已切换到「" + preset.name + "」· " + preset.names.length + " 人");
  }

  function deletePreset(id) {
    var preset = findSavedPreset(id);
    if (!preset) return;
    askConfirm("删除预设？", "「" + preset.name + "」会从列表里移除，当前名单不受影响。", "删除", function () {
      state.presets = state.presets.filter(function (p) { return p.id !== id; });
      save();
      renderPresetList();
      closeModal();
      toast("已删除预设「" + preset.name + "」");
    });
  }


  /* ---------- 传到手机 ---------- */

  function base64UrlFromBytes(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return window.btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function utf8FromBase64Url(raw) {
    var b64 = String(raw || "").replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var bin = window.atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  var SHARE_FALLBACK_BASE = "https://jans-h.github.io/chouyixia/";

  function shareBaseUrl() {
    var proto = window.location.protocol;
    var host = window.location.hostname;
    if (proto === "http:" || proto === "https:") {
      if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") {
        return SHARE_FALLBACK_BASE;
      }
      return window.location.origin + window.location.pathname;
    }
    return SHARE_FALLBACK_BASE;
  }

  function buildShareLink(name, names) {
    var payload = JSON.stringify({ v: 1, n: name, d: names.slice(0, MAX_NAMES) });
    var bytes = new TextEncoder().encode(payload);
    return shareBaseUrl() + "#r=" + base64UrlFromBytes(bytes);
  }

  function decodeSharePayload(raw) {
    raw = String(raw || "").trim();
    if (!raw || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
    var json = "";
    try { json = utf8FromBase64Url(raw); } catch (e) { return null; }
    var data = null;
    try { data = JSON.parse(json); } catch (e) { return null; }
    if (!data || data.v !== 1 || !isArray(data.d)) return null;
    var names = uniq(data.d.filter(isStr).map(function (n) {
      return n.replace(/\s+/g, " ").trim();
    }).filter(function (n) { return n.length > 0; })).slice(0, MAX_NAMES);
    if (!names.length) return null;
    var name = isStr(data.n) ? data.n.replace(/\s+/g, " ").trim().slice(0, MAX_PRESET_NAME) : "";
    return { name: name || "手机导入", d: names };
  }

  function decodeShareHash() {
    var hash = window.location.hash || "";
    if (hash.indexOf("#r=") !== 0) return null;
    return decodeSharePayload(hash.slice(3));
  }

  function extractSharePayload(text) {
    var raw = String(text || "").trim();
    if (!raw) return null;
    var match = raw.match(/(?:^|[#?&])r=([A-Za-z0-9_-]+)/);
    if (match) return decodeSharePayload(match[1]);
    raw = raw.split(/[\s#&]+/)[0];
    if (raw.indexOf("r=") === 0) raw = raw.slice(2);
    return decodeSharePayload(raw);
  }

  function findPresetByName(name) {
    for (var i = 0; i < state.presets.length; i++) {
      if (state.presets[i].name === name) return state.presets[i];
    }
    return null;
  }

  function clearShareHash() {
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (e) { /* ignore */ }
  }

  function renderShareQr(url) {
    var box = $("shareQr");
    if (!box) return;
    box.innerHTML = "";
    if (!window.qrcode) {
      var p = el("p", "share-qr-empty");
      p.textContent = "二维码组件没有加载，请直接复制下面的链接。";
      box.appendChild(p);
      return;
    }
    try {
      var qr = window.qrcode(0, "M");
      qr.addData(url);
      qr.make();
      box.innerHTML = qr.createSvgTag({
        cellSize: 4,
        margin: 4,
        scalable: true,
        alt: "名单传送二维码"
      });
    } catch (e) {
      var p2 = el("p", "share-qr-empty");
      p2.textContent = "名单太长，二维码放不下；请直接复制下面的链接。";
      box.appendChild(p2);
    }
  }

  function openShareRoster() {
    if (busy) {
      toast("等这次抽完再传");
      return;
    }
    var names = parseNames($("rosterInput").value).slice(0, MAX_NAMES);
    if (!names.length) {
      Sound.error();
      toast("名单还是空的，先写上名字");
      return;
    }
    var nameInput = $("presetName");
    var name = (nameInput.value || "").replace(/\s+/g, " ").trim().slice(0, MAX_PRESET_NAME);
    if (!name) {
      for (var pi = 0; pi < state.presets.length; pi++) {
        if (sameNames(state.names, state.presets[pi].names)) {
          name = state.presets[pi].name;
          break;
        }
      }
      if (!name) name = "我的名单";
      nameInput.value = name;
    }
    var url = buildShareLink(name, names);
    var localFallback = url.indexOf(SHARE_FALLBACK_BASE) === 0 &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" ||
       window.location.hostname === "::1" || window.location.hostname === "[::1]");
    $("shareLink").value = url;
    $("shareMeta").textContent = "「" + name + "」· " + names.length + " 人";
    var baseTip = localFallback
      ? "当前是本机地址，手机直接打开 127.0.0.1 会失败；二维码已改用线上地址，手机联网即可扫码。"
      : "链接里只有这份名单，不含其他设置；名单不会上传到服务器。";
    $("shareTip").textContent = baseTip + " 主屏幕 App 请用「从分享链接导入」粘贴此链接。";
    renderShareQr(url);
    closeSheet();
    $("shareBackdrop").hidden = false;
    $("shareModal").hidden = false;
    shareOpen = true;
    $("shareClose").focus();
  }

  function closeShare() {
    $("shareBackdrop").hidden = true;
    $("shareModal").hidden = true;
    shareOpen = false;
  }

  function copyShareLink() {
    var input = $("shareLink");
    if (!input || !input.value) return;
    function fallback() {
      input.focus();
      input.select();
      try {
        if (document.execCommand("copy")) toast("链接已复制，发到手机打开");
        else toast("长按链接复制");
      } catch (e) {
        toast("长按链接复制");
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(input.value).then(function () {
        toast("链接已复制，发到手机打开");
      }, fallback);
    } else {
      fallback();
    }
  }

  function isStandaloneApp() {
    return window.navigator.standalone === true ||
      !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }

  function importSharedRoster(data) {
    if (!data || !isArray(data.d) || !data.d.length) return { ok: false, reason: "invalid" };
    if (busy) return { ok: false, reason: "busy" };
    var existing = findPresetByName(data.name);
    if (!existing && state.presets.length >= MAX_PRESETS) return { ok: false, reason: "full" };

    if (existing) {
      existing.names = data.d.slice();
      existing.t = Date.now();
      var idx = state.presets.indexOf(existing);
      if (idx > 0) {
        state.presets.splice(idx, 1);
        state.presets.unshift(existing);
      }
    } else {
      state.presets.unshift({ id: newPresetId(), name: data.name, names: data.d.slice(), t: Date.now() });
    }

    state.names = data.d.slice(0, MAX_NAMES);
    state.drawn = [];
    state.count = clamp(state.count, 1, Math.min(MAX_COUNT, state.names.length));
    var pnInput = $("presetName");
    if (pnInput) pnInput.value = data.name;
    hideResult(true);
    save();
    renderAll();
    renderRoster(true);
    closeSheet();
    return { ok: true, updated: !!existing, name: data.name, count: state.names.length };
  }

  function showImportError(msg) {
    var node = $("importError");
    if (!node) return;
    node.textContent = msg;
    node.hidden = false;
  }

  function updateImportPreview() {
    var preview = $("importPreview");
    var err = $("importError");
    if (err) err.hidden = true;
    if (!preview) return;
    var input = $("importInput");
    var raw = input ? input.value : "";
    if (!raw.trim()) {
      preview.textContent = "等待粘贴链接";
      return;
    }
    var data = extractSharePayload(raw);
    if (!data) {
      preview.textContent = "还认不出这个链接";
      return;
    }
    var existing = findPresetByName(data.name);
    preview.textContent = (existing ? "将更新「" : "将导入「") + data.name + "」· " + data.d.length + " 人";
  }

  function openImportShare() {
    if (busy) {
      toast("等这次抽完再导入");
      return;
    }
    importLastFocus = document.activeElement;
    var input = $("importInput");
    if (input) input.value = "";
    var preview = $("importPreview");
    if (preview) preview.textContent = "等待粘贴链接";
    var err = $("importError");
    if (err) err.hidden = true;
    $("importBackdrop").hidden = false;
    $("importModal").hidden = false;
    importOpen = true;
    if (input) input.focus();
  }

  function closeImportShare(skipFocus) {
    $("importBackdrop").hidden = true;
    $("importModal").hidden = true;
    importOpen = false;
    var target = importLastFocus;
    importLastFocus = null;
    if (!skipFocus && target && document.body.contains(target) && target.offsetParent !== null) {
      try { target.focus(); } catch (e) { /* ignore */ }
    }
  }

  function pasteShareLink() {
    var input = $("importInput");
    function fallback() {
      toast("长按输入框，选择「粘贴」");
      if (input) input.focus();
    }
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      fallback();
      return;
    }
    try {
      navigator.clipboard.readText().then(function (text) {
        if (!text || !text.trim()) {
          toast("剪贴板是空的");
          return;
        }
        if (input) input.value = text.trim();
        updateImportPreview();
        if (input) input.focus();
      }, fallback);
    } catch (e) {
      fallback();
    }
  }

  function doImportShare() {
    var input = $("importInput");
    var data = extractSharePayload(input ? input.value : "");
    if (!data) {
      Sound.error();
      showImportError("这个链接无效，请重新复制完整的分享链接");
      return;
    }
    var result = importSharedRoster(data);
    if (!result.ok) {
      Sound.error();
      if (result.reason === "full") showImportError("预设已经满了，先在名单里删一个再导入");
      else if (result.reason === "busy") showImportError("等这次抽完再导入");
      else showImportError("这个链接无效，请重新复制完整的分享链接");
      return;
    }
    closeImportShare(true);
    toast((result.updated ? "已更新「" : "已汇入「") + result.name + "」· " + result.count + " 人");
  }

  function handleIncomingShare() {
    var hash = window.location.hash || "";
    if (hash.indexOf("#r=") !== 0) return;
    var data = decodeShareHash();
    if (!data) {
      clearShareHash();
      toast("这个传送到手机的链接无效");
      return;
    }
    if (busy) {
      toast("等这次抽完再汇入名单");
      return;
    }
    if (shareOpen) closeShare();

    var existing = findPresetByName(data.name);
    if (!existing && state.presets.length >= MAX_PRESETS) {
      clearShareHash();
      toast("预设已满，先删一个再汇入");
      return;
    }
    clearShareHash();
    askConfirm("汇入名单？", "「" + data.name + "」共 " + data.d.length + " 人，会保存为预设并切换到这个名单。", "汇入", function () {
      var result = importSharedRoster(data);
      closeModal();
      if (!result.ok) {
        toast(result.reason === "full" ? "预设已满，先删一个再汇入" : "这个传送到手机的链接无效");
        return;
      }
      var msg = (result.updated ? "已更新「" : "已汇入「") + result.name + "」· " + result.count + " 人";
      if (!isStandaloneApp()) msg += "；主屏幕 App 请用「从分享链接导入」";
      toast(msg, 3600);
    });
  }

  /* ---------- 背景上传 ---------- */

  function handleImageFile(file) {
    if (!file) return;
    if (!file.type || file.type.indexOf("image/") !== 0) {
      toast("请选择一张图片");
      return;
    }
    toast("正在处理图片…");

    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var maxSide = 1400;
          var iw = img.naturalWidth || img.width;
          var ih = img.naturalHeight || img.height;
          if (!iw || !ih) { toast("图片读取失败"); return; }
          var scale = Math.min(1, maxSide / Math.max(iw, ih));
          var cw = Math.max(1, Math.round(iw * scale));
          var ch = Math.max(1, Math.round(ih * scale));
          var cv = document.createElement("canvas");
          cv.width = cw;
          cv.height = ch;
          var cx = cv.getContext("2d");
          cx.drawImage(img, 0, 0, cw, ch);

          var data = cv.toDataURL("image/jpeg", 0.82);
          var qualities = [0.7, 0.58, 0.45];
          for (var q = 0; q < qualities.length && data.length > 900000; q++) {
            data = cv.toDataURL("image/jpeg", qualities[q]);
          }
          if (data.length > 1600000) {
            toast("这张图太大了，换一张试试");
            return;
          }

          state.bg.kind = "image";
          state.bg.image = data;
          state.bg.x = 0;
          state.bg.y = 0;
          state.bg.zoom = 1;
          state.bg.rotate = 0;
          var ok = save();
          applyBackground();
          renderBgGrid();
          toast(ok ? "背景已更新" : "图片已应用，但没能保存");
        } catch (err) {
          toast("图片处理失败，换一张试试");
        }
      };
      img.onerror = function () { toast("图片读取失败"); };
      img.src = reader.result;
    };
    reader.onerror = function () { toast("图片读取失败"); };
    reader.readAsDataURL(file);
  }

  /* ---------- 抽屉与弹窗 ---------- */

  function openSheet(id) {
    if (openSheetId) closeSheet();
    var sheet = $(id);
    if (!sheet) return;
    if (id === "sheetRoster") {
      renderRoster(true);
      renderPresetList();
    }
    $("sheetBackdrop").classList.add("is-open");
    sheet.classList.add("is-open");
    sheet.setAttribute("aria-hidden", "false");
    openSheetId = id;
  }

  function closeSheet() {
    if (!openSheetId) return;
    var sheet = $(openSheetId);
    if (sheet) {
      sheet.classList.remove("is-open");
      sheet.setAttribute("aria-hidden", "true");
    }
    $("sheetBackdrop").classList.remove("is-open");
    openSheetId = null;
  }

  function askConfirm(title, desc, okText, cb) {
    $("modalTitle").textContent = title;
    $("modalDesc").textContent = desc;
    $("modalConfirm").textContent = okText || "确定";
    $("modalBackdrop").hidden = false;
    $("modal").hidden = false;
    modalAction = cb;
  }

  function closeModal() {
    $("modalBackdrop").hidden = true;
    $("modal").hidden = true;
    modalAction = null;
  }

  /* ---------- 新手引导 ---------- */

  function renderGuideDots() {
    var wrap = $("guideDots");
    if (!wrap) return;
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
    for (var i = 0; i < GUIDE_STEPS.length; i++) {
      var dot = el("span", "guide-dot" + (i === guideStep ? " is-on" : ""));
      wrap.appendChild(dot);
    }
  }

  function positionGuide() {
    if (!guideOpen) return;
    var step = GUIDE_STEPS[guideStep];
    var target = document.querySelector(step.target);
    var hole = $("guideHole");
    var card = $("guideCard");
    if (!hole || !card) return;

    if (!target) {
      hole.style.opacity = "0";
      card.classList.remove("is-top");
      return;
    }

    var rect = target.getBoundingClientRect();
    var pad = step.pad || 8;
    var left = clamp(rect.left - pad, 6, window.innerWidth - 6);
    var top = clamp(rect.top - pad, 6, window.innerHeight - 6);
    var width = Math.max(28, Math.min(window.innerWidth - 12, rect.width + pad * 2));
    var height = Math.max(28, Math.min(window.innerHeight - 12, rect.height + pad * 2));
    var radius = parseFloat(window.getComputedStyle(target).borderTopLeftRadius) || 16;
    hole.style.opacity = "1";
    hole.style.left = left + "px";
    hole.style.top = top + "px";
    hole.style.width = width + "px";
    hole.style.height = height + "px";
    hole.style.borderRadius = Math.max(12, radius + 4) + "px";

    var useTop = step.place === "top";
    card.classList.toggle("is-top", useTop);
  }

  function renderGuide() {
    var step = GUIDE_STEPS[guideStep];
    if (!step) return;
    $("guideStepNum").textContent = String(guideStep + 1);
    $("guideStepTotal").textContent = String(GUIDE_STEPS.length);
    $("guideTitle").textContent = step.title;
    $("guideDesc").textContent = step.desc;
    $("guidePrev").hidden = guideStep === 0;
    $("guideNext").textContent = step.next || (guideStep === GUIDE_STEPS.length - 1 ? "开始使用" : "下一步");
    renderGuideDots();
    positionGuide();
  }

  function openGuide() {
    if (busy) {
      toast("等这一轮抽完再看引导");
      return;
    }
    if (openSheetId) closeSheet();
    if (!$("modal").hidden) closeModal();
    if (!$("resultPanel").hidden) hideResult(true);
    guideStep = 0;
    guideOpen = true;
    guideLastFocus = document.activeElement;
    $("guide").hidden = false;
    document.body.classList.add("guide-open");
    renderGuide();
    window.setTimeout(function () {
      positionGuide();
      var next = $("guideNext");
      if (next && typeof next.focus === "function") {
        try { next.focus({ preventScroll: true }); } catch (e) { next.focus(); }
      }
    }, 40);
  }

  function closeGuide() {
    if (!guideOpen) return;
    guideOpen = false;
    $("guide").hidden = true;
    document.body.classList.remove("guide-open");
    if (!state.guideSeen) {
      state.guideSeen = true;
      save();
    }
    var back = guideLastFocus;
    guideLastFocus = null;
    if (back && typeof back.focus === "function") {
      try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }

  function nextGuide() {
    if (!guideOpen) return;
    if (guideStep >= GUIDE_STEPS.length - 1) {
      closeGuide();
      toast("可以开始抽签了");
      return;
    }
    guideStep++;
    renderGuide();
    var next = $("guideNext");
    if (next && typeof next.focus === "function") {
      try { next.focus({ preventScroll: true }); } catch (e) { next.focus(); }
    }
  }

  function prevGuide() {
    if (!guideOpen || guideStep <= 0) return;
    guideStep--;
    renderGuide();
    var prev = $("guidePrev");
    if (prev && typeof prev.focus === "function") {
      try { prev.focus({ preventScroll: true }); } catch (e) { prev.focus(); }
    }
  }

  function maybeShowGuide() {
    var force = false;
    try { force = new URLSearchParams(window.location.search).get("guide") === "1"; } catch (e) { /* ignore */ }
    if (!force && state.guideSeen) return;
    window.setTimeout(function () {
      if (guideOpen || busy || openSheetId || !$("modal").hidden) return;
      openGuide();
    }, 700);
  }

  /* ---------- 事件 ---------- */

  function bindEvents() {
    $("orb").addEventListener("click", startDraw);
    $("btnDraw").addEventListener("click", startDraw);
    $("btnSkipAnim").addEventListener("click", skipCurrentDraw);

    $("btnMinus").addEventListener("click", function () { setCount(state.count - 1); });
    $("btnPlus").addEventListener("click", function () { setCount(state.count + 1); });

    $("toggleRemove").addEventListener("click", function () {
      state.remove = !state.remove;
      save();
      renderControls();
      toast(state.remove ? "抽中的人会移出名单" : "抽中的人留在名单里");
    });

    $("toggleSkipAnim").addEventListener("click", function () {
      state.skipAnim = !state.skipAnim;
      save();
      renderControls();
      if (state.skipAnim) {
        toast(busy ? "已开启：这次抽完，下次直接出结果" : "已开启：抽签直接出结果");
      } else {
        toast("已恢复抽签动画");
      }
    });

    $("btnRoster").addEventListener("click", function () { openSheet("sheetRoster"); });
    $("btnSettings").addEventListener("click", function () { openSheet("sheetSettings"); });
    $("sheetBackdrop").addEventListener("click", closeSheet);

    $("btnShowGuide").addEventListener("click", function () {
      closeSheet();
      window.setTimeout(openGuide, 380);
    });
    $("guideSkip").addEventListener("click", closeGuide);
    $("guideNext").addEventListener("click", nextGuide);
    $("guidePrev").addEventListener("click", prevGuide);

    var closers = document.querySelectorAll("[data-close]");
    for (var i = 0; i < closers.length; i++) {
      closers[i].addEventListener("click", closeSheet);
    }

    $("btnSaveRoster").addEventListener("click", saveRoster);
    $("btnRestoreAll2").addEventListener("click", restoreAll);

    $("rosterInput").addEventListener("input", function () {
      $("rosterCount").textContent = parseNames(this.value).length + " 个名字";
    });

    $("swRemove").addEventListener("click", function () {
      state.remove = !state.remove;
      save();
      renderControls();
    });

    $("swSound").addEventListener("click", function () {
      state.sound = !state.sound;
      if (state.sound) Sound.unlock();
      save();
      renderControls();
      if (state.sound) Sound.tick();
    });

    $("btnAgain").addEventListener("click", function () {
      hideResult(true);
      startDraw();
    });
    $("btnDone").addEventListener("click", function () { hideResult(false); });
    $("btnResultClose").addEventListener("click", function () { hideResult(false); });

    $("btnSavePreset").addEventListener("click", savePresetFromEditor);
    $("presetName").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      savePresetFromEditor();
    });

    $("btnImportRoster").addEventListener("click", function () {
      $("rosterFile").click();
    });
    $("rosterFile").addEventListener("change", function () {
      var file = this.files && this.files[0];
      this.value = "";
      handleRosterFile(file);
    });

    $("btnShareRoster").addEventListener("click", openShareRoster);
    $("shareClose").addEventListener("click", closeShare);
    $("shareCancel").addEventListener("click", closeShare);
    $("shareBackdrop").addEventListener("click", closeShare);
    $("btnCopyShare").addEventListener("click", copyShareLink);

    $("btnImportShare").addEventListener("click", openImportShare);
    $("importClose").addEventListener("click", function () { closeImportShare(false); });
    $("importCancel").addEventListener("click", function () { closeImportShare(false); });
    $("importBackdrop").addEventListener("click", function () { closeImportShare(false); });
    $("btnPasteLink").addEventListener("click", pasteShareLink);
    $("btnDoImportLink").addEventListener("click", doImportShare);
    $("importInput").addEventListener("input", updateImportPreview);

    window.addEventListener("hashchange", handleIncomingShare);

    $("btnRestoreQuick").addEventListener("click", restoreAll);
    $("btnRestoreAll").addEventListener("click", restoreAll);

    $("btnClearHistory").addEventListener("click", function () {
      askConfirm("清空抽取记录？", "名单和设置不会受影响，只清掉「最近抽取」列表。", "清空", function () {
        state.history = [];
        save();
        renderHistory();
        closeModal();
        toast("记录已清空");
      });
    });

    $("btnResetAll").addEventListener("click", function () {
      askConfirm("恢复出厂设置？", "名单会回到 24 个示例名字，已抽中、抽取记录和背景设置都会清空。", "恢复默认", function () {
        state = defaults();
        save();
        applyBackground();
        renderAll();
        renderAnimGrid();
        renderBgGrid();
        closeModal();
        closeSheet();
        toast("已恢复默认");
      });
    });

    $("animSec").addEventListener("input", function () {
      state.animSec = clamp(Math.round(Number(this.value) * 2) / 2, 1, 6);
      renderAnimSec();
      saveSoon();
    });
    $("animSec").addEventListener("change", function () {
      window.clearTimeout(saveTimer); saveTimer = 0; save();
    });

    $("bgDim").addEventListener("input", function () {
      state.bg.dim = clamp(Math.round(Number(this.value) || 0), 0, 80);
      var shade = $("bgShade");
      if (shade) shade.style.opacity = String(state.bg.dim / 100);
      saveSoon();
    });
    $("bgDim").addEventListener("change", function () {
      window.clearTimeout(saveTimer); saveTimer = 0; save();
    });

    $("bgBlur").addEventListener("input", function () {
      state.bg.blur = clamp(Math.round(Number(this.value) || 0), 0, 16);
      var layer = $("bgLayer");
      if (layer) layer.style.filter = state.bg.blur > 0 ? "blur(" + state.bg.blur + "px)" : "none";
      saveSoon();
    });
    $("bgBlur").addEventListener("change", function () {
      window.clearTimeout(saveTimer); saveTimer = 0; save();
    });

    var bgAdjustFields = [
      { id: "bgX", key: "x", min: -12, max: 12 },
      { id: "bgY", key: "y", min: -12, max: 12 },
      { id: "bgZoom", key: "zoom", min: 1, max: 2.5 },
      { id: "bgRotate", key: "rotate", min: -180, max: 180 }
    ];
    for (var bi = 0; bi < bgAdjustFields.length; bi++) {
      (function (cfg) {
        var input = $(cfg.id);
        if (!input) return;
        input.addEventListener("input", function () {
          var v = Number(this.value);
          if (!isFinite(v)) v = cfg.key === "zoom" ? 1 : 0;
          v = cfg.key === "zoom" ? Math.round(v * 100) / 100 : Math.round(v);
          state.bg[cfg.key] = clamp(v, cfg.min, cfg.max);
          applyBackground();
          saveSoon();
        });
        input.addEventListener("change", function () {
          window.clearTimeout(saveTimer); saveTimer = 0; save();
        });
      })(bgAdjustFields[bi]);
    }

    $("btnResetBgAdjust").addEventListener("click", function () {
      state.bg.x = 0;
      state.bg.y = 0;
      state.bg.zoom = 1;
      state.bg.rotate = 0;
      applyBackground();
      save();
      toast("图片位置已复位");
    });

    $("bgFile").addEventListener("change", function () {
      var file = this.files && this.files[0];
      this.value = "";
      handleImageFile(file);
    });

    $("btnClearBg").addEventListener("click", function () {
      if (state.bg.kind === "preset" && !state.bg.image) {
        toast("现在就是默认背景");
        return;
      }
      state.bg.kind = "preset";
      state.bg.image = "";
      save();
      applyBackground();
      renderBgGrid();
      toast("已恢复默认背景");
    });

    $("modalCancel").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", closeModal);
    $("modalConfirm").addEventListener("click", function () {
      var cb = modalAction;
      modalAction = null;
      if (typeof cb === "function") cb();
    });

    document.addEventListener("keydown", function (e) {
      if (guideOpen) {
        if (e.key === "Escape") { e.preventDefault(); closeGuide(); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); nextGuide(); return; }
        if (e.key === "ArrowLeft") { e.preventDefault(); prevGuide(); return; }
        return;
      }
      if (importOpen) {
        if (e.key === "Escape") { e.preventDefault(); closeImportShare(false); }
        return;
      }
      if (shareOpen) {
        if (e.key === "Escape") { e.preventDefault(); closeShare(); }
        return;
      }
      if (e.key === "Escape") {
        if (!$("modal").hidden) { closeModal(); return; }
        if (openSheetId) { closeSheet(); return; }
        if (!$("resultPanel").hidden) { hideResult(false); return; }
      }
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      if (openSheetId || !$("modal").hidden) return;
      if (e.key === " " || e.key === "Enter") {
        if (tag === "BUTTON") return;
        e.preventDefault();
        startDraw();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setCount(state.count + 1);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setCount(state.count - 1);
      }
    });

    document.addEventListener("pointerdown", function () { Sound.unlock(); }, { once: true, passive: true });
  }

  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    var host = window.location.hostname;
    var ok = window.location.protocol === "https:" || host === "localhost" || host === "127.0.0.1";
    if (!ok) return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* 离线缓存失败不影响使用 */ });
    });
  }

  function bindViewport() {
    window.addEventListener("resize", function () {
      if (guideOpen) positionGuide();
      if (!state || state.bg.kind !== "image") return;
      window.clearTimeout(bgResizeTimer);
      bgResizeTimer = window.setTimeout(function () {
        bgResizeTimer = 0;
        applyBackground();
      }, 120);
    });
  }

  /* ---------- 启动 ---------- */

  function init() {
    state = loadState();
    Confetti.init();
    bindEvents();
    bindViewport();
    applyBackground();
    renderAll();
    renderAnimGrid();
    renderBgGrid();
    handleIncomingShare();
    maybeShowGuide();
    registerSW();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();