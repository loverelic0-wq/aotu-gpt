// 凹凸 GPT 工作台前端 —— UI 1:1 复刻 standalone 设计稿，后端为真实出图。
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function api(path, opts) {
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || `HTTP ${res.status}`);
    if (data.hint) e.hint = data.hint;
    throw e;
  }
  return data;
}

/* ---------------- 内联 SVG 图标（移植自设计稿） ---------------- */
const svg = (inner, sw) =>
  (c) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" class="${c || ""}">${inner}</svg>`;
const IC = {
  spark: (c) => `<svg viewBox="0 0 24 24" fill="none" class="${c || ""}"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" fill="currentColor"/></svg>`,
  history: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 4v4h4"/><path d="M12 8v4l3 2"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v2.5M12 19v2.5M21.5 12H19M5 12H2.5M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8M18.4 18.4l-1.8-1.8M7.4 7.4 5.6 5.6"/>'),
  chev: svg('<path d="M6 9l6 6 6-6"/>', 2.2),
  img: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>', 1.8),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  dl: svg('<path d="M12 3v12"/><path d="M7 11l5 4 5-4"/><path d="M5 21h14"/>'),
  expand: svg('<path d="M9 3H3v6"/><path d="M21 9V3h-6"/><path d="M3 15v6h6"/><path d="M15 21h6v-6"/>'),
  redo: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
  ratio: svg('<rect x="2.5" y="5.5" width="19" height="13" rx="2"/>', 1.8),
  chat: svg('<path d="M21 12a8 8 0 0 1-11.5 7.2L3 21l1.8-6.5A8 8 0 1 1 21 12z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  upload: svg('<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 20h16"/>'),
};

/* 每个场景一个渐变缩略色（移植自设计稿调色板） */
const SCENE_GRADS = {
  packaging: "linear-gradient(135deg,#ffd479,#ff9a5a)",
  "booth-3d": "linear-gradient(135deg,#8ec5ff,#6a7cff)",
  "booth-dualview": "linear-gradient(135deg,#7be0c4,#3aa6a0)",
  "dining-standee": "linear-gradient(135deg,#ff9ea0,#ff6f9c)",
  "light-poster": "linear-gradient(135deg,#c79bff,#ff8fd0)",
  "science-booklet": "linear-gradient(135deg,#9be7a0,#5fb98a)",
  "rare-style": "linear-gradient(135deg,#ffb86b,#ff7a8a 45%,#c79bff)",
};
const grad = (id) => SCENE_GRADS[id] || "linear-gradient(135deg,#ffb070,#ff6585)";

/* 空状态示例：点一下填进第一个必填字段 */
const EXAMPLES = {
  packaging: ["山茶记", "拾光", "鹿野", "原麦森林"],
  "booth-3d": ["云图智能 / 智能硬件", "沐光照明 / 家居", "格物科技 / 机器人"],
  "dining-standee": ["巷子口炸串", "椒香记", "暖锅物语"],
  "light-poster": ["一杯小满", "柚见茶事", "椰子日记"],
  "science-booklet": ["发射场的一天", "深海生物图鉴", "古代水利工程", "小小气象站"],
  "rare-style": ["橘猫咖啡机", "发光的折纸狐狸", "赛博茶馆", "一只机械蝴蝶"],
};

const state = {
  scenes: [],
  meta: null,
  current: null,
  tab: "gen",
  theme: localStorage.getItem("aotu-theme") || "dark",
  pollTimer: null,
  lastSig: null,
  promptOpen: false,
  refs: [], // 参考图 data URL 数组
  hist: { page: 1, scene: "all", status: "all", q: "" },
};
const MAX_REFS = 4;

/* ---------------- 参考图：缩放 + 读取为 data URL ---------------- */
function fileToDataURL(file, maxDim = 1536) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth, h = img.naturalHeight;
        if (Math.max(w, h) > maxDim) { const s = maxDim / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
        const cv = document.createElement("canvas");
        cv.width = w; cv.height = h;
        cv.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(cv.toDataURL("image/jpeg", 0.9));
      };
      img.onerror = reject;
      img.src = fr.result;
    };
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

async function addRefFiles(fileList) {
  const files = [...(fileList || [])].filter((f) => f.type && f.type.startsWith("image/"));
  const room = MAX_REFS - state.refs.length;
  for (const f of files.slice(0, room)) {
    try { state.refs.push(await fileToDataURL(f)); } catch {}
  }
  renderRefUpload();
}

function pickRefFiles() {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = "image/*";
  inp.multiple = true;
  inp.onchange = () => addRefFiles(inp.files);
  inp.click();
}

function renderRefUpload() {
  const refs = state.refs;
  const full = refs.length >= MAX_REFS;
  const thumbs = refs.map((src, i) => `<div class="ref-thumb"><img src="${src}"/><div class="rm" data-rmref="${i}" title="移除">×</div></div>`).join("");
  $("#refUpload").innerHTML = `<div class="ref-block">
    <div class="ref-head"><span class="lab">参考图（可选）</span><span class="ref-tip">真实产品 / 物料，最多 ${MAX_REFS} 张</span></div>
    ${full ? "" : `<div class="ref-zone" id="refZone">${IC.upload()}<div class="rz-main">拖入图片 · 点击选择 · 粘贴 Ctrl+V</div><div class="rz-sub">接入后以你的真实产品实物为准出图（图生图）</div></div>`}
    ${refs.length ? `<div class="ref-grid">${thumbs}</div>` : ""}
    ${refs.length ? `<div class="ref-note">✓ 已接 ${refs.length} 张参考图 → 本次走「图生图」，忠实还原真实产品</div>` : ""}
  </div>`;
  const zone = $("#refZone");
  if (zone) {
    zone.onclick = pickRefFiles;
    zone.ondragover = (e) => { e.preventDefault(); zone.classList.add("drag"); };
    zone.ondragleave = () => zone.classList.remove("drag");
    zone.ondrop = (e) => { e.preventDefault(); zone.classList.remove("drag"); addRefFiles(e.dataTransfer.files); };
  }
  $$("#refUpload [data-rmref]").forEach((b) => (b.onclick = () => { state.refs.splice(Number(b.dataset.rmref), 1); renderRefUpload(); }));
}

/* ===================== 初始化 ===================== */
async function init() {
  applyTheme(state.theme);
  state.meta = await api("/api/meta");
  state.scenes = state.meta.scenes;

  renderTabs();
  renderThemeSeg();
  renderPresets();
  renderStatus();
  $("#settingsBtn").innerHTML = `${IC.gear()} 设置（API Key / 模型）`;
  $("#settingsBtn").onclick = openSettings;
  $("#fabHelp").innerHTML = IC.chat();
  $("#fabHelp").onclick = openHelp;
  $("#genBtn").onclick = submitGenerate;
  $("#previewBtn").innerHTML = `${IC.eye()} 预览 prompt`;
  $("#previewBtn").onclick = togglePreview;

  selectScene(state.scenes[0].id);
  bindHistory();
  // 粘贴图片（生成页）→ 作为参考图
  document.addEventListener("paste", (e) => {
    if (state.tab !== "gen") return;
    const imgs = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
    if (imgs.length) { e.preventDefault(); addRefFiles(imgs); }
  });
  pollTasks();
}

/* ===================== 侧栏 ===================== */
function renderTabs() {
  const t = state.tab;
  $("#tabs").innerHTML =
    `<button class="tab ${t === "gen" ? "on" : ""}" data-tab="gen">${t === "gen" ? '<span class="pill"></span>' : ""}${IC.spark()} 生成</button>` +
    `<button class="tab ${t === "his" ? "on" : ""}" data-tab="his">${t === "his" ? '<span class="pill"></span>' : ""}${IC.history()} 历史</button>`;
  $$("#tabs .tab").forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)));
}

function switchTab(tab) {
  state.tab = tab;
  renderTabs();
  $("#view-gen").classList.toggle("hidden", tab !== "gen");
  $("#view-his").classList.toggle("hidden", tab !== "his");
  if (tab === "his") loadHistory();
}

function renderThemeSeg() {
  const d = state.theme === "dark";
  $("#themeSeg").innerHTML =
    `<button class="seg-opt ${d ? "on" : ""}" data-theme="dark">${IC.moon()} 深色</button>` +
    `<button class="seg-opt ${!d ? "on" : ""}" data-theme="light">${IC.sun()} 浅色</button>`;
  $$("#themeSeg .seg-opt").forEach((b) => (b.onclick = () => setTheme(b.dataset.theme)));
}

function setTheme(t) {
  state.theme = t;
  localStorage.setItem("aotu-theme", t);
  applyTheme(t);
  renderThemeSeg();
}
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
}

function renderPresets() {
  const counts = state.meta.counts || {};
  $("#presets").innerHTML = state.scenes
    .map((s) => {
      const n = counts[s.id] || 0;
      const on = state.current && state.current.id === s.id;
      return `<button class="preset ${on ? "on" : ""}" data-id="${s.id}">
        <div class="thumb" style="background:${grad(s.id)}"></div>
        <div class="preset-body">
          <div class="preset-name">${esc(s.label)}</div>
          <div class="preset-meta">${n ? n + " 张产出" : "尚未生成"}</div>
        </div>
        <span class="count">${n}</span>
      </button>`;
    })
    .join("");
  $$("#presets .preset").forEach((b) => (b.onclick = () => { switchTab("gen"); selectScene(b.dataset.id); }));
}

function renderStatus() {
  const m = state.meta;
  const proxy = (m.baseUrl || "").replace(/^https?:\/\//, "");
  $("#status").innerHTML =
    `<div class="status-row"><span class="dot" style="background:${m.hasKey ? "var(--good)" : "var(--a2)"};box-shadow:0 0 0 3px ${m.hasKey ? "rgba(95,214,160,.16)" : "rgba(255,111,97,.16)"}"></span> <b>${m.hasKey ? "Key 已配置" : "Key 未配置"}</b></div>` +
    `<div class="status-row">模型 <b>${esc(m.model)}</b></div>` +
    `<div class="status-row">代理 <span class="kbd">${esc(proxy)}</span></div>` +
    `<div class="status-row">并发 <span class="kbd">${m.queue.concurrency}</span></div>`;
  renderKeyBanner();
}

function renderKeyBanner() {
  const el = $("#keyBanner");
  if (!el) return;
  el.innerHTML = state.meta.hasKey
    ? ""
    : `<div class="banner"><span>⚠ 还没配置 API Key，无法出图。点这里去设置。</span><button id="bannerSet">去设置</button></div>`;
  if (!state.meta.hasKey) $("#bannerSet").onclick = openSettings;
}

/* ===================== 场景 / 表单 ===================== */
function selectScene(id) {
  const scene = state.scenes.find((s) => s.id === id);
  if (!scene) return;
  state.current = scene;
  $$("#presets .preset").forEach((b) => b.classList.toggle("on", b.dataset.id === id));

  $("#hTitle").textContent = scene.label;
  $("#hDesc").textContent = scene.description;
  $("#hMeta").innerHTML =
    `<span class="chip accent">${IC.ratio()} 画幅 <b>${esc(scene.aspectNote)}</b></span>` +
    `<span class="chip">${IC.img()} 模型 <b>${esc(state.meta.model)}</b></span>` +
    `<span class="chip">${IC.spark()} 系统级 prompt 模板</span>`;

  renderForm(scene);
  renderControls(scene);
  state.refs = [];
  renderRefUpload();
  state.promptOpen = false;
  $("#promptBox").innerHTML = "";
  $("#formMsg").textContent = "";
  $("#formMsg").className = "form-msg";
}

function selWrap(name, options, value) {
  return `<div class="sel-wrap"><select class="sel" name="${name}">${options
    .map((o) => `<option value="${esc(o.value)}" ${o.value === value ? "selected" : ""}>${esc(o.label)}</option>`)
    .join("")}</select>${IC.chev()}</div>`;
}

function renderForm(scene, values = {}) {
  $("#genForm").innerHTML = scene.fields
    .map((f) => {
      const full = f.type === "textarea" ? "full" : "";
      const v = values[f.key] ?? "";
      let control;
      if (f.type === "select") control = selWrap(f.key, f.options, v);
      else if (f.type === "textarea") control = `<textarea class="inp" name="${f.key}" placeholder="${esc(f.placeholder || "")}">${esc(v)}</textarea>`;
      else control = `<input class="inp" name="${f.key}" type="text" value="${esc(v)}" placeholder="${esc(f.placeholder || "")}" />`;
      return `<div class="field ${full}">
        <label class="lab">${esc(f.label)}${f.required ? '<span class="req">*</span>' : ""}</label>
        ${control}
        ${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ""}
      </div>`;
    })
    .join("");
}

function renderControls(scene) {
  const qual = [
    { value: "", label: "默认" },
    { value: "low", label: "low" },
    { value: "medium", label: "medium" },
    { value: "high", label: "high" },
  ];
  const counts = ["1", "2", "3", "4", "6", "8"].map((v) => ({ value: v, label: v }));
  $("#genControls").innerHTML =
    `<div class="field"><label class="lab">尺寸</label>${selWrap("__size", scene.sizeOptions, scene.defaultSize)}</div>` +
    `<div class="field"><label class="lab">质量</label>${selWrap("__qual", qual, "")}</div>` +
    `<div class="field"><label class="lab">数量</label>${selWrap("__count", counts, "1")}</div>`;
  $("#genBtn").innerHTML = `${IC.spark()} 生成`;
}

function collectArgs() {
  const args = {};
  $$("#genForm [name]").forEach((el) => (args[el.name] = el.value));
  return args;
}
function controlVal(name) {
  const el = $(`#genControls [name="${name}"]`);
  return el ? el.value : "";
}

/* ===================== 生成 ===================== */
async function submitGenerate() {
  const btn = $("#genBtn");
  const msg = $("#formMsg");
  msg.className = "form-msg";
  msg.textContent = "";
  const spec = {
    sceneId: state.current.id,
    args: collectArgs(),
    size: controlVal("__size"),
    quality: controlVal("__qual") || undefined,
    count: Number(controlVal("__count")) || 1,
    refImages: state.refs.length ? state.refs : undefined,
  };
  btn.disabled = true;
  btn.innerHTML = `${IC.redo("spin")} 生成中…`;
  try {
    await api("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(spec) });
    msg.className = "form-msg ok";
    msg.textContent = `已入队 ${spec.count} 个任务`;
    state.lastSig = null;
    pollTasks();
  } catch (e) {
    msg.className = "form-msg err";
    msg.textContent = e.message;
  } finally {
    btn.disabled = false;
    btn.innerHTML = `${IC.spark()} 生成`;
  }
}

async function togglePreview() {
  if (state.promptOpen) {
    state.promptOpen = false;
    $("#promptBox").innerHTML = "";
    return;
  }
  try {
    const r = await api("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sceneId: state.current.id, args: collectArgs(), refCount: state.refs.length }),
    });
    state.promptOpen = true;
    $("#promptBox").innerHTML = `<div class="prompt-box">
      <div class="pb-head"><span class="pb-tag">已编排 Prompt · ${esc(r.title)}</span><button class="pb-copy" id="pbCopy">${IC.copy()} 复制</button></div>
      ${esc(r.prompt)}
    </div>`;
    $("#pbCopy").onclick = (e) => { navigator.clipboard.writeText(r.prompt); e.currentTarget.innerHTML = `${IC.copy()} 已复制`; };
  } catch (e) {
    $("#formMsg").className = "form-msg err";
    $("#formMsg").textContent = e.message;
  }
}

/* ===================== 结果区轮询 ===================== */
async function pollTasks() {
  try {
    const { tasks, queue } = await api("/api/tasks");
    renderResults(tasks, queue);
    const busy = queue.running > 0 || queue.pending > 0;
    clearTimeout(state.pollTimer);
    if (busy) state.pollTimer = setTimeout(pollTasks, 1500);
    else refreshCounts();
  } catch {
    clearTimeout(state.pollTimer);
    state.pollTimer = setTimeout(pollTasks, 4000);
  }
}

// 比例预设的真实输出像素（模型只出 1024x1536 / 1536x1024），缩略图框按真实比例显示
const RATIO_REAL = { "3:4": "1024 / 1536", "9:16": "1024 / 1536", "4:3": "1536 / 1024", "16:9": "1536 / 1024" };
function arOf(size) {
  if (RATIO_REAL[size]) return RATIO_REAL[size];
  const m = /^(\d+)x(\d+)$/.exec(size || "");
  return m ? `${m[1]} / ${m[2]}` : "3 / 2";
}
function shortSize(size) {
  return (size || "").replace("x", "×");
}

function renderResults(tasks, queue) {
  $("#runstat").innerHTML = `<span>运行 <b class="${queue.running ? "live" : ""}">${queue.running}</b></span><span>等待 <b>${queue.pending}</b></span>`;
  const sig = tasks.map((t) => `${t.id}:${t.status}:${t.file ? 1 : 0}`).join("|");
  if (sig === state.lastSig) return;
  state.lastSig = sig;

  const body = $("#resultBody");
  if (!tasks.length) {
    const ex = EXAMPLES[state.current?.id] || [];
    body.innerHTML = `<div class="empty">
      <div class="empty-frame">${IC.img()}${IC.spark("spark")}</div>
      <h4>还没有生成结果</h4>
      <p>填写左侧表单后点击「生成」，作品会出现在这里。${ex.length ? "<br/>试试这些快速开始：" : ""}</p>
      ${ex.length ? `<div class="examples">${ex.map((e) => `<button class="ex">${esc(e)}</button>`).join("")}</div>` : ""}
    </div>`;
    $$("#resultBody .ex").forEach((b) => (b.onclick = () => fillFirstRequired(b.textContent)));
    return;
  }

  body.innerHTML = `<div class="gallery">${tasks.map(tile).join("")}</div>`;
  $$("#resultBody [data-img]").forEach((el) => (el.onclick = () => openImage(el.dataset.img)));
  $$("#resultBody [data-redo]").forEach((b) => (b.onclick = () => regen(b.dataset.redo, tasks)));
}

function tile(t) {
  const cap = `<div class="shot-cap"><b>${esc(t.title === "(待生成)" ? t.sceneLabel : t.title)}</b>${t.latencyMs ? " · " + (t.latencyMs / 1000).toFixed(1) + "s" : ""}</div>`;
  if (t.status === "done" && t.file) {
    return `<div class="shot" style="animation-delay:0ms">
      <span class="badge">${esc(shortSize(t.size))}</span>
      <img src="/${esc(t.file)}" data-img="/${esc(t.file)}" />
      <div class="shot-foot">${cap}
        <div class="shot-acts">
          <button class="ico-btn" data-img="/${esc(t.file)}" title="放大">${IC.expand()}</button>
          <a class="ico-btn" href="/${esc(t.file)}" download title="下载">${IC.dl()}</a>
          <button class="ico-btn" data-redo="${t.id}" title="重生成">${IC.redo()}</button>
        </div>
      </div></div>`;
  }
  if (t.status === "failed") {
    return `<div class="shot failed">
      <div class="canvas"><span class="big">⚠</span><span>${esc(t.hint || t.error || "失败")}</span></div>
      <div class="shot-foot">${cap.replace("</b>", "</b> · 失败")}
        <div class="shot-acts"><button class="ico-btn" data-redo="${t.id}" title="重试">${IC.redo()}</button></div>
      </div></div>`;
  }
  // pending / running → 骨架
  return `<div class="sk"><div class="canvas"></div><div class="bar"></div></div>`;
}

function fillFirstRequired(val) {
  const f = state.current.fields.find((x) => x.required);
  if (!f) return;
  const el = $(`#genForm [name="${f.key}"]`);
  if (el) { el.value = val; el.focus(); }
}

function regen(id, tasks) {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  selectScene(t.sceneId);
  renderForm(state.current, t.args);
  api("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sceneId: t.sceneId, args: t.args, size: t.size, quality: t.quality, count: 1 }),
  }).then(() => { state.lastSig = null; pollTasks(); });
}

async function refreshCounts() {
  try {
    const m = await api("/api/meta");
    state.meta.counts = m.counts;
    state.meta.hasKey = m.hasKey;
    state.meta.model = m.model;
    state.meta.baseUrl = m.baseUrl;
    const counts = m.counts || {};
    $$("#presets .preset").forEach((b) => {
      const n = counts[b.dataset.id] || 0;
      b.querySelector(".count").textContent = n;
      b.querySelector(".preset-meta").textContent = n ? n + " 张产出" : "尚未生成";
    });
  } catch {}
}

/* ===================== 历史 ===================== */
function bindHistory() {
  $("#hisFilters").innerHTML =
    `${selWrap("__hscene", [{ value: "all", label: "全部场景" }, ...state.scenes.map((s) => ({ value: s.id, label: s.label }))], "all")}` +
    `${selWrap("__hstatus", [{ value: "all", label: "全部状态" }, { value: "done", label: "成功" }, { value: "failed", label: "失败" }], "all")}` +
    `<input class="inp" id="hSearch" type="search" placeholder="搜标题 / prompt…" style="flex:1;min-width:200px" />`;
  $('#hisFilters [name="__hscene"]').onchange = (e) => { state.hist.scene = e.target.value; state.hist.page = 1; loadHistory(); };
  $('#hisFilters [name="__hstatus"]').onchange = (e) => { state.hist.status = e.target.value; state.hist.page = 1; loadHistory(); };
  let timer;
  $("#hSearch").oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.hist.q = e.target.value; state.hist.page = 1; loadHistory(); }, 350); };
}

async function loadHistory() {
  const { scene, status, q, page } = state.hist;
  const qs = new URLSearchParams({ scene, status, q, page: String(page), pageSize: "24" });
  const data = await api("/api/history?" + qs.toString());
  renderHistory(data);
}

function renderHistory(data) {
  $("#hisMeta").innerHTML = `<span class="chip accent">${data.total} 张作品</span><span class="chip">${state.scenes.length} 个场景</span>`;
  if (!data.items.length) {
    $("#histGrid").innerHTML = `<div class="h-desc">没有匹配的记录。</div>`;
    $("#histPager").innerHTML = "";
    return;
  }
  $("#histGrid").innerHTML = data.items
    .map((it, i) => {
      const img =
        it.status === "done" && it.file
          ? `<img class="himg" src="/${esc(it.file)}" loading="lazy" data-id="${it.id}" />`
          : `<div class="himg failed" data-id="${it.id}">✕ ${esc(it.hint || it.error || "失败")}</div>`;
      return `<div class="hcard" style="animation:rise .4s var(--ease) both;animation-delay:${i * 40}ms">
        ${img}
        <div class="hcard-foot"><div class="hcard-title">${esc(it.title)}</div><div class="hcard-sub"><span>${esc(it.scene_label)}</span><span>${esc(shortSize(it.size))}</span></div></div>
      </div>`;
    })
    .join("");
  $$("#histGrid [data-id]").forEach((el) => (el.onclick = () => openDetail(el.dataset.id)));

  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  $("#histPager").innerHTML =
    `<button ${data.page <= 1 ? "disabled" : ""} data-pg="${data.page - 1}">上一页</button>` +
    `<span>${data.page} / ${pages}（共 ${data.total}）</span>` +
    `<button ${data.page >= pages ? "disabled" : ""} data-pg="${data.page + 1}">下一页</button>`;
  $$("#histPager button[data-pg]").forEach((b) => (b.onclick = () => { state.hist.page = Number(b.dataset.pg); loadHistory(); }));
}

/* ===================== 弹层 ===================== */
function modalEl() { return $("#modal"); }
function openLb(html, klass = "") {
  modalEl().innerHTML = `<div class="lb"><div class="lb-bg" data-close></div><div class="lb-card ${klass}"><button class="lb-x" data-close>×</button>${html}</div></div>`;
  modalEl().querySelectorAll("[data-close]").forEach((e) => (e.onclick = closeModal));
}
function closeModal() { modalEl().innerHTML = ""; }
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

function openImage(src) {
  openLb(`<img class="lb-img" src="${esc(src)}" /><div class="actions" style="margin-top:14px"><a class="btn-ghost" href="${esc(src)}" download>${IC.dl()} 下载原图</a></div>`);
}

function openHelp() {
  openLb(`<h3>使用说明</h3>
    <div class="kv">· 左侧选场景 → 填表单 → 点「生成」，结果在右侧。点图可放大。</div>
    <div class="kv">· 「数量」可一次出多张；随机稀有风格每张都会抽到不同组合。</div>
    <div class="kv">· 「预览 prompt」看拼好的完整提示词。</div>
    <div class="kv">· 历史里点任意作品可看参数、复制 prompt、或「再次出图」。</div>
    <div class="kv">· 右上角 ⚙ 设置里填 API Key / 地址 / 模型，可切换深浅色主题。</div>`, "lb-narrow");
}

async function openDetail(id) {
  const it = await api("/api/generation/" + id);
  let args = {};
  try { args = JSON.parse(it.args_json); } catch {}
  const argRows = Object.entries(args)
    .filter(([, v]) => v !== "" && v != null)
    .map(([k, v]) => `<div class="kv"><b>${esc(k)}</b> ${esc(v)}</div>`)
    .join("");
  const left =
    it.status === "done" && it.file
      ? `<img class="lb-img" src="/${esc(it.file)}" />`
      : `<div class="shot failed"><div class="canvas"><span class="big">✕</span><span>${esc(it.error || "失败")}<br/>${esc(it.hint || "")}</span></div></div>`;
  openLb(`<div class="lb-grid"><div>${left}</div><div>
    <h3>${esc(it.title)}</h3>
    <div class="kv"><b>场景</b> ${esc(it.scene_label)}</div>
    <div class="kv"><b>状态</b> ${it.status === "done" ? "✅ 成功" : "❌ 失败"}${it.latency_ms ? " · " + (it.latency_ms / 1000).toFixed(1) + "s" : ""}</div>
    <div class="kv"><b>尺寸</b> ${esc(shortSize(it.size) || "-")}${it.quality ? " · " + esc(it.quality) : ""}</div>
    ${argRows}
    <div class="kv" style="margin-top:8px"><b>Prompt</b></div>
    <div class="det-prompt">${esc(it.prompt)}</div>
    <div class="actions" style="margin-top:14px">
      <button class="btn-primary" id="dRerun">${IC.redo()} 再次出图</button>
      <button class="btn-ghost" id="dCopy">${IC.copy()} 复制</button>
      ${it.file ? `<a class="btn-ghost" href="/${esc(it.file)}" download>${IC.dl()} 下载</a>` : ""}
    </div>
  </div></div>`);
  $("#dCopy").onclick = (e) => { navigator.clipboard.writeText(it.prompt); e.currentTarget.innerHTML = `${IC.copy()} 已复制`; };
  $("#dRerun").onclick = () => {
    closeModal();
    switchTab("gen");
    selectScene(it.scene_id);
    renderForm(state.current, args);
    $("#formMsg").className = "form-msg ok";
    $("#formMsg").textContent = "已载入历史参数，点「生成」再次出图。";
  };
}

/* ===================== 设置 ===================== */
async function openSettings() {
  const s = await api("/api/settings");
  openLb(`<h3>设置</h3>
    <div class="set-grid">
      <div class="field">
        <label class="lab">API Key</label>
        <input class="inp" id="setKey" type="password" autocomplete="off" placeholder="${s.hasKey ? "已保存：" + esc(s.keyMask) + "（留空=不改）" : "sk-... 或代理 token"}" />
        <div class="hint">${s.hasKey ? '已有 key，留空不改。<span class="clear-link" id="clearKey">清除</span>' : "OpenAI 官方 key，或 147ai / oneapi 等兼容代理的 token"}</div>
      </div>
      <div class="field">
        <label class="lab">服务地址 Base URL</label>
        <input class="inp" id="setBase" type="text" value="${esc(s.baseUrl)}" placeholder="https://api.openai.com/v1 或 https://代理域名/v1" />
        <div class="hint">第三方代理填它的地址 + <code>/v1</code>。</div>
      </div>
      <div class="field">
        <label class="lab">图像模型 Model</label>
        <div class="set-row">
          <div class="field" style="gap:0"><input class="inp" id="setModel" type="text" value="${esc(s.model)}" placeholder="如 gpt-image-2 / dall-e-3" /></div>
          <button class="btn-ghost" id="fetchModels" style="height:42px">获取模型列表</button>
        </div>
        <div class="model-pick hidden" id="modelPickWrap">
          <label class="chk"><input type="checkbox" id="imgOnly" checked /> 只看图像类模型</label>
          <select id="modelPick" size="6"></select>
        </div>
        <div class="hint">不同平台 model 命名不同；填好 key 和地址后可「获取模型列表」，也可手填。</div>
      </div>
      <div class="set-msg" id="setMsg"></div>
      <div class="actions">
        <button class="btn-primary" id="saveSettings" style="flex:0 0 auto;padding:0 26px">保存</button>
        <button class="btn-ghost" data-close>取消</button>
      </div>
    </div>`, "lb-narrow");
  modalEl().querySelectorAll("[data-close]").forEach((e) => (e.onclick = closeModal));

  let models = [];
  const msg = $("#setMsg");
  const setMsg = (t, c = "") => { msg.className = "set-msg " + c; msg.textContent = t; };
  const clr = $("#clearKey");
  if (clr) clr.onclick = () => { $("#setKey").value = ""; $("#setKey").dataset.clear = "1"; setMsg("保存后将清除已存 key"); };

  $("#fetchModels").onclick = async () => {
    const btn = $("#fetchModels");
    btn.disabled = true; setMsg("拉取中…");
    try {
      const r = await api("/api/models", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey: $("#setKey").value.trim(), baseUrl: $("#setBase").value.trim() }) });
      models = r.models;
      $("#modelPickWrap").classList.remove("hidden");
      drawModels(models, $("#imgOnly").checked);
      setMsg(`拉到 ${models.length} 个模型（疑似图像类 ${models.filter((m) => m.image).length} 个）`, "ok");
    } catch (e) { setMsg(e.message + (e.hint ? "（" + e.hint + "）" : ""), "err"); }
    finally { btn.disabled = false; }
  };
  $("#imgOnly").onchange = () => drawModels(models, $("#imgOnly").checked);
  $("#modelPick").onchange = (e) => { if (e.target.value) $("#setModel").value = e.target.value; };

  $("#saveSettings").onclick = async () => {
    const body = { baseUrl: $("#setBase").value.trim(), model: $("#setModel").value.trim() };
    const k = $("#setKey").value.trim();
    if (k) body.apiKey = k;
    else if ($("#setKey").dataset.clear === "1") body.apiKey = "";
    try {
      await api("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const m = await api("/api/meta");
      Object.assign(state.meta, { hasKey: m.hasKey, model: m.model, baseUrl: m.baseUrl });
      renderStatus();
      if (state.current) selectScene(state.current.id);
      closeModal();
    } catch (e) { setMsg(e.message, "err"); }
  };
}

function drawModels(models, imgOnly) {
  const list = imgOnly && models.some((m) => m.image) ? models.filter((m) => m.image) : models;
  $("#modelPick").innerHTML = list.map((m) => `<option value="${esc(m.id)}">${m.image ? "🖼 " : ""}${esc(m.id)}</option>`).join("");
}

init().catch((e) => {
  document.body.innerHTML = `<div style="padding:40px;color:#ff6f61;font-family:sans-serif">初始化失败：${esc(e.message)}<br/>确认服务端已启动。</div>`;
});
