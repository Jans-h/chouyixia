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
      desc: "点右上角的「名单」，把班级名单粘进去。换行、逗号、顿号都能分；保存后还能存成「三年二班」这样的预设。"
    },
    {
      target: "#controlRow",
      place: "top",
      pad: 8,
      title: "一次抽几个人",
      desc: "用底部加减号选人数，最多 30 人。开着「抽中移除」，抽过的人下一轮不会重复出现；想重复抽就关掉它。"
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

  /* ---------- 状态 ---------- */

  function defaults() {
    return {
      v: 1,
      names: DEMO_NAMES.slice(),
      drawn: [],
      count: 1,
      anim: "wheel",
      remove: true,
      sound: true,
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
    if (typeof s.remove === "boolean") out.remove = s.remove;
    if (typeof s.sound === "boolean") out.sound = s.sound;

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

  function toast(msg) {
    var t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      t.classList.remove("is-on");
    }, 2400);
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

      var dur = 3200;
      disc.style.transition = "transform " + (dur - 180) + "ms cubic-bezier(.12,.78,.16,1)";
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
      var lastTick = 0;
      var lastBoundary = -1;
      var flickCursor = 0;
      var lastFlickAt = 0;
      function tick(ts) {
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
          }
          lastBoundary = boundary;
        }
        if (ts - startedAt < dur - 420) {
          if (ts - lastTick > 92) {
            lastTick = ts;
            nameEl.textContent = randomName();
            Sound.tick();
          }
        }
        if (ts - startedAt < dur) window.requestAnimationFrame(tick);
      }
      window.requestAnimationFrame(tick);

      window.setTimeout(function () {
        uprightLabels(currentDiscAngle());
        nameEl.textContent = picks.length === 1 ? picks[0] : (picks[0] + " +" + (picks.length - 1));
        for (var qi = 0; qi < pointers.length; qi++) {
          pointers[qi].classList.add("is-locked");
          var ft = pointers[qi].querySelector(".wheel-pointer-tip");
          if (ft) ft.style.setProperty("--pointer-flick", "0deg");
        }
        Sound.thud();
        window.setTimeout(resolve, 300);
      }, dur);
    });
  }

  function animSlot(picks) {
    return new Promise(function (resolve) {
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

      var longest = 0;
      for (var r = 0; r < reelMeta.length; r++) {
        (function (meta, idx) {
          var target = meta.target;
          var dur = 2000 + (idx % 3) * 380 + Math.floor(Math.random() * 120);
          longest = Math.max(longest, dur);
          meta.strip.style.transition = "transform " + dur + "ms cubic-bezier(.12,.72,.12,1)";
          meta.strip.style.transform = "translateY(0px)";
          void meta.strip.offsetWidth;
          window.requestAnimationFrame(function () {
            meta.strip.style.transform = "translateY(" + (-(target * itemH) + itemH) + "px)";
          });
        })(reelMeta[r], r);
      }

      var timer = window.setInterval(function () { Sound.tick(); }, 85);
      window.setTimeout(function () {
        window.clearInterval(timer);
        Sound.thud();
        resolve();
      }, longest + 120);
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
        var chips = stage.querySelectorAll(".spot-chip");
        var stageRect = stage.getBoundingClientRect();
        if (!chips.length || !stageRect.width) {
          window.setTimeout(resolve, 900);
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
            lockDur: reduceMotion ? 160 : 360,
            locked: false
          });
        }

        stage.setAttribute("data-beam-hits", "0");
        var beamHits = 0;
        var startAt = nowFn();
        var lockAt = startAt + (reduceMotion ? 700 : 2300);
        var rafId = 0;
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
          beam.lockDur = reduceMotion ? 160 : 360;
        }

        function finishAll() {
          if (finished) return;
          finished = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          stage.classList.add("is-locked");
          clearBeams();
          Sound.thud();
          window.setTimeout(resolve, 420);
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
          rafId = window.requestAnimationFrame(frame);
        }

        for (var b = 0; b < beams.length; b++) pickNext(beams[b]);
        rafId = window.requestAnimationFrame(frame);
      });
    });
  }

  function animCards(picks) {
    return new Promise(function (resolve) {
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

      var shuffleSound = window.setInterval(function () { Sound.tick(); }, 110);

      window.setTimeout(function () {
        window.clearInterval(shuffleSound);
        stage.classList.remove("is-shuffling");

        for (var j = 0; j < cards.length; j++) {
          if (winnerCards.indexOf(cards[j]) === -1) cards[j].classList.add("is-out");
        }
        for (var k = 0; k < winnerCards.length; k++) {
          if (fanMode) winnerCards[k].classList.add("is-winner");
        }

        var stagger = fanMode ? 120 : 95;
        var lastDelay = 0;
        for (var w = 0; w < winnerCards.length; w++) {
          (function (card, index, name) {
            var delay = index * stagger;
            lastDelay = delay;
            window.setTimeout(function () {
              card.querySelector(".fc-name").textContent = name;
              card.classList.add("is-flipped");
              Sound.tick();
            }, 80 + delay);
          })(winnerCards[w], w, targets[w]);
        }

        window.setTimeout(function () {
          Sound.thud();
          resolve();
        }, 80 + lastDelay + 760);
      }, 1500);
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
    busy = true;
    setStageDrawing(true);
    Sound.unlock();

    var settled = false;
    function finish() {
      if (settled) return;
      settled = true;
      busy = false;
      if (overflow) {
        toast("池里只剩 " + pool.length + " 人，这次抽 " + n + " 个");
      }
      finishDraw(picks);
    }

    Promise.resolve()
      .then(function () { return runAnim(picks); })
      .then(finish)
      .catch(finish);

    window.setTimeout(function () { finish(); }, 7000);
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
    $("drawSub").textContent = sub;

    $("btnPlus").disabled = n >= MAX_COUNT;
    $("btnMinus").disabled = n <= 1;
    $("toggleRemove").setAttribute("aria-checked", state.remove ? "true" : "false");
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

    $("btnMinus").addEventListener("click", function () { setCount(state.count - 1); });
    $("btnPlus").addEventListener("click", function () { setCount(state.count + 1); });

    $("toggleRemove").addEventListener("click", function () {
      state.remove = !state.remove;
      save();
      renderControls();
      toast(state.remove ? "抽中的人会移出名单" : "抽中的人留在名单里");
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
    maybeShowGuide();
    registerSW();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();