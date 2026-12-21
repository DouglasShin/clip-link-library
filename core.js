/* core.js — shared by popup and library pages.
   Pages set window.onStateChange() to re-render after data changes. */

const KEY = "clip-yt-saver-v1";
const $ = (id) => document.getElementById(id);
const FOLDER_COLORS = ["#E8503A","#5B4BC7","#0F9E75","#E0991A","#D4537E","#378ADD"];
let state = { items: [], folders: [] };
const selfWrites = new Set(); // exact JSON of writes this context made, to ignore our own echoes
var activeFolder = "__fav__"; // shared; library reassigns it. default view = 즐겨찾기

const PH = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='320' height='180'><rect width='320' height='180' fill='%23EDEAE3'/><path d='M140 78l44 12-44 12z' fill='%23c9c4ba'/></svg>";

function hasChromeStorage(){ return typeof chrome !== "undefined" && chrome.storage && chrome.storage.local; }

function normalize(){
  if(!state || typeof state !== "object") state = {};
  if(!Array.isArray(state.items)) state.items = [];
  if(!Array.isArray(state.folders)) state.folders = [];
  if(!Array.isArray(state.favFolders)) state.favFolders = [];
  state.items.forEach(it=>{
    if(!it.kind) it.kind = "yt";
    if(it.kind === "yt" && !it.url) it.url = watchUrl(it.id);
    if(it.deletedAt === undefined) it.deletedAt = null;
    if(!Array.isArray(it.tags)) it.tags = [];   // 비파괴적 기본값 (구항목: 빈 배열, note/desc/opens는 사용 시점에 판별)
  });
  state.folders.forEach(f=>{
    if(!f.cat){
      const its = state.items.filter(it=>it.folderId===f.id);
      f.cat = (its.length && its.every(it=>it.kind==="web")) ? "web" : "yt";
    }
  });
  state.items.forEach(it=>{
    if(it.folderId){
      const f = state.folders.find(x=>x.id===it.folderId);
      if(!f || f.cat !== it.kind) it.folderId = null;
    }
  });
  // resilience/recovery: if items reference favorite folders that are missing from the
  // favFolders array (e.g. an older synced client dropped it), REBUILD the folders rather
  // than orphaning the items. Never silently null a favFolder link — that loses data.
  state.items.forEach(it=>{
    if(it.favFolder && !state.favFolders.some(f=>f.id===it.favFolder)){
      state.favFolders.push({ id: it.favFolder, name:msg("recoveredFolder"), color: FOLDER_COLORS[state.favFolders.length % FOLDER_COLORS.length], pos: state.favFolders.length, u: (it.u||Date.now()) });
    }
  });
  // backfill any folder missing a color/pos (e.g. reconstructed by an older sync path) — deterministic by pos
  state.favFolders.forEach((f,i)=>{ if(f.pos === undefined || f.pos === null) f.pos = i; if(!f.color) f.color = FOLDER_COLORS[(f.pos ?? i) % FOLDER_COLORS.length]; });
  state.folders.forEach((f,i)=>{ if(!f.color) f.color = FOLDER_COLORS[i % FOLDER_COLORS.length]; });
  if(!state.catOrder || typeof state.catOrder !== "object" || !Array.isArray(state.catOrder.seq)){
    state.catOrder = { seq:["yt","web"], u:0 };
  }
}
function orderedCats(){
  const def = ["yt","web"];
  const src = (state.catOrder && Array.isArray(state.catOrder.seq)) ? state.catOrder.seq : [];
  const seq = src.filter(c=>def.includes(c));
  def.forEach(c=>{ if(!seq.includes(c)) seq.push(c); });
  return seq;
}
async function load(){
  try{
    if(hasChromeStorage()){ const r = await chrome.storage.local.get(KEY); if(r && r[KEY]) state = r[KEY]; }
    else { const raw = localStorage.getItem(KEY); if(raw) state = JSON.parse(raw); }
  }catch(e){}
  normalize();
}
/* 저장은 하나의 직렬 큐로 통과시킨다.
   - 동시에 여러 곳에서 save()를 불러도 쓰기 순서가 보장된다.
   - 실패를 조용히 삼키지 않고 사용자에게 알린다. */
let _saveChain = Promise.resolve();
let _saveFailed = false;
function save(){
  _saveChain = _saveChain.then(async ()=>{
    let snap;
    try{ snap = JSON.stringify(state); }
    catch(e){ notifySaveFail(msg("serializeFailed")); return; }
    selfWrites.add(snap);
    if(selfWrites.size > 30) selfWrites.delete(selfWrites.values().next().value);
    try{
      if(hasChromeStorage()){ await chrome.storage.local.set({ [KEY]: state }); }
      else { localStorage.setItem(KEY, snap); }
      if(_saveFailed){ _saveFailed = false; toast(msg("savingRecovered")); }
    }catch(e){
      selfWrites.delete(snap);
      const q = /quota|QUOTA|exceeded/i.test(e && (e.message||String(e)));
      notifySaveFail(q ? msg("storageFull")
                      : msg("storageFailed"));
      try{ console.error("[clip] save failed:", e); }catch(_){}
    }
  });
  return _saveChain;
}
function notifySaveFail(msg){
  if(_saveFailed) return;          // 연속 실패로 토스트가 도배되지 않도록 첫 실패만 알린다
  _saveFailed = true;
  toast(msg);
}
function saveFailed(){ return _saveFailed; }
function changed(){ if(typeof window.onStateChange === "function") window.onStateChange(); }
let _uClock = 0;
function nextU(){ _uClock = Math.max(Date.now(), _uClock + 1); return _uClock; }   // strictly increasing → no same-ms ties
function touch(o){ if(o) o.u = nextU(); return o; }

// Live-refresh across surfaces (popup/other tabs = local) and devices (sync).
function startStorageSync(){
  if(typeof chrome === "undefined" || !chrome.storage || !chrome.storage.onChanged) return;
  chrome.storage.onChanged.addListener(async (changes, area)=>{
    if(area === "local" && changes[KEY]){
      const incoming = changes[KEY].newValue;
      if(!incoming) return;
      let s; try{ s = JSON.stringify(incoming); }catch(e){ s = null; }
      if(s !== null && selfWrites.has(s)){ selfWrites.delete(s); return; } // our own echo
      try{ if(s === JSON.stringify(state)) return; }catch(e){}
      state = incoming; normalize(); changed();
      return;
    }
  });
}

/* ---------- youtube ---------- */
function watchUrl(id){ return `https://www.youtube.com/watch?v=${id}`; }
function extractId(raw){
  raw = (raw||"").trim();
  if(!raw) return null;
  try{
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./,"").replace(/^m\./,"").replace(/^music\./,"");
    if(host === "youtu.be") return (u.pathname.slice(1).split("/")[0]) || null;
    if(host.endsWith("youtube.com")){
      if(u.searchParams.get("v")) return u.searchParams.get("v");
      const p = u.pathname.split("/").filter(Boolean);
      if(["shorts","embed","live","v"].includes(p[0])) return p[1] || null;
    }
  }catch(e){
    if(/^[\w-]{11}$/.test(raw)) return raw;
  }
  return null;
}
function ytFallback(img){
  if(!img || img.dataset.done) return;
  const id = img.dataset.vid;
  const steps = ["mqdefault","0"];
  let i = parseInt(img.dataset.step || "0", 10);
  if(i < steps.length){ img.dataset.step = i + 1; img.src = `https://i.ytimg.com/vi/${id}/${steps[i]}.jpg`; }
  else { img.dataset.done = "1"; img.src = PH; }
}

/* ---------- general links ---------- */
function toUrl(raw){
  raw = (raw||"").trim();
  if(!raw) return null;
  if(/^https?:\/\//i.test(raw)){ try{ new URL(raw); return raw; }catch(e){ return null; } }
  if(/^[\w-]+(\.[\w-]+)+(\/[^\s]*)?$/i.test(raw)){ try{ const u="https://"+raw; new URL(u); return u; }catch(e){ return null; } }
  return null;
}
function shortHost(u){ const h=hostOf(u); return h.length>26 ? h.slice(0,24)+"…" : h; }
function favicon(host){ return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`; }
function looksLikeLink(text){
  return (text||"").split(/[\s\n]+/).some(c => /^https?:\/\//i.test(c) || /youtu\.?be|youtube\.com/i.test(c) || toUrl(c));
}

function matchesQuery(it, q){
  let hay = (it.title||"").toLowerCase();
  if(it.kind === "web") hay += " " + hostOf(it.url).toLowerCase() + " " + (it.url||"").toLowerCase();
  else hay += msg("youtubeSearchAliases");
  if(Array.isArray(it.tags) && it.tags.length) hay += " " + it.tags.join(" ").toLowerCase();
  if(it.note) hay += " " + it.note.toLowerCase();
  return hay.indexOf(q) !== -1;
}

/* ---------- mutations ---------- */
function addTargetFolder(kind){ const f = state.folders.find(x=>x.id===activeFolder); return (f && f.cat===kind) ? f.id : null; }
async function addFromText(text, pageTitle){
  const chunks = (text||"").split(/[\s\n]+/).filter(Boolean);
  const knownTitle = chunks.length === 1 && typeof pageTitle === "string" ? pageTitle.trim() : "";
  let added = 0;
  for(const c of chunks){
    const ytId = extractId(c);
    if(ytId){
      const ex = state.items.find(it => it.kind==="yt" && it.id === ytId);
      if(ex){ if(ex.deletedAt || ex.purged){ ex.deletedAt=null; ex.purged=null; ex.addedAt=Date.now(); ex.title=knownTitle || msg("videoFallbackTitle", ytId); ex.titleTried=false; ex.mTry=0; touch(ex); added++; } continue; }
      const item = { id: ytId, kind:"yt", url: watchUrl(ytId), title:knownTitle || msg("videoFallbackTitle", ytId), folderId: addTargetFolder("yt"), tags:[], opens:0, addedAt: Date.now(), deletedAt: null, u: nextU() };
      state.items.unshift(item); added++;
      continue;
    }
    const url = toUrl(c);
    if(!url) continue;
    const norm = normalizeUrl(url);
    const ex = state.items.find(it => it.kind==="web" && normalizeUrl(it.url) === norm);
    if(ex){ if(ex.deletedAt || ex.purged){ ex.deletedAt=null; ex.purged=null; ex.addedAt=Date.now(); ex.title=knownTitle || hostOf(ex.url); ex.mTry=0; touch(ex); added++; } continue; }
    const item = { id:"w"+Date.now()+Math.random().toString(36).slice(2,6), kind:"web", url, title: knownTitle || hostOf(url), thumb:null, folderId: addTargetFolder("web"), tags:[], opens:0, addedAt: Date.now(), deletedAt: null, u: nextU() };
    state.items.unshift(item); added++;
  }
  if(added){ await save(); changed(); flash(); }
  return added;
}
function addFolder(cat){
  cat = (cat === "web") ? "web" : "yt";
  const same = state.folders.filter(f=>f.cat===cat && !f.deleted).length;
  state.folders.push({ id:"f"+Date.now()+Math.random().toString(36).slice(2,5), name:msg("defaultFolderName", same+1), color: FOLDER_COLORS[state.folders.length % FOLDER_COLORS.length], cat, u: nextU() });
  save(); changed();
}
function deleteFolder(fid){
  const f = state.folders.find(x=>x.id===fid);
  if(f){ f.deleted = Date.now(); touch(f); }               // tombstone so the delete syncs (union merge won't resurrect)
  state.items.forEach(it=>{ if(it.folderId===fid){ it.folderId=null; touch(it); } });
  if(activeFolder===fid) activeFolder=null;
  save(); changed();
}
function moveToFolder(itemId, fid){
  const it = state.items.find(i=>i.id===itemId);
  if(it){ it.folderId = fid; touch(it); save(); changed(); toast(fid? msg("movedToFolder"):msg("removedFromFolder")); }
}
function addFavFolder(){
  if(!Array.isArray(state.favFolders)) state.favFolders = [];
  const n = state.favFolders.filter(f=>!f.deleted).length;
  state.favFolders.push({ id:"ff"+Date.now()+Math.random().toString(36).slice(2,5), name:msg("defaultFavoriteFolderName", n+1), color: FOLDER_COLORS[state.favFolders.length % FOLDER_COLORS.length], pos: state.favFolders.length, u: nextU() });
  save(); changed();
}
function deleteFavFolder(fid){
  const f = (state.favFolders||[]).find(x=>x.id===fid);
  if(f){ f.deleted = Date.now(); touch(f); }               // tombstone
  state.items.forEach(it=>{ if(it.favFolder===fid){ it.favFolder=null; touch(it); } });
  if(activeFolder===fid) activeFolder="__fav__";
  save(); changed();
}
function moveToFavFolder(itemId, favId){
  const it = state.items.find(i=>i.id===itemId);
  if(!it) return;
  it.fav = true; it.favFolder = favId || null; touch(it); save(); changed();
  toast(favId ? msg("movedToFavoriteFolder") : msg("movedToUnfiledFavorites"));
}

/* ---------- tags & note ---------- */
function allTags(){
  const s = new Set();
  state.items.forEach(it=>{ if(!it.deletedAt && !it.purged && Array.isArray(it.tags)) it.tags.forEach(t=>s.add(t)); });
  return [...s].sort((a,b)=>a.localeCompare(b,UI_LOCALE));
}
function addTagTo(itemId, tag){
  tag = (tag||"").trim().replace(/^[#＃]/,"").trim();
  if(!tag) return false;
  const it = state.items.find(i=>i.id===itemId); if(!it) return false;
  if(!Array.isArray(it.tags)) it.tags = [];
  if(it.tags.some(t=>t.toLowerCase()===tag.toLowerCase())) return false;   // 중복(대소문자 무시) 방지
  it.tags.push(tag); touch(it); save(); changed(); return true;
}
function removeTagFrom(itemId, tag){
  const it = state.items.find(i=>i.id===itemId); if(!it || !Array.isArray(it.tags)) return;
  const i = it.tags.indexOf(tag); if(i>=0){ it.tags.splice(i,1); touch(it); save(); changed(); }
}
function setNote(itemId, note){
  const it = state.items.find(i=>i.id===itemId); if(!it) return;
  const v = (note||"").trim();
  if((it.note||"") !== v){ it.note = v; touch(it); save(); changed(); }
}

/* ---------- trash ---------- */
const TRASH_MS = 7*24*60*60*1000;
const TOMB_MS = 30*24*60*60*1000;   // keep delete tombstones ~30d so the deletion syncs to every device
function activeItems(){ return state.items.filter(it=>!it.deletedAt && !it.purged); }
function trashedItems(){ return state.items.filter(it=>it.deletedAt && !it.purged); }
function daysLeft(it){ return Math.max(0, Math.ceil((it.deletedAt + TRASH_MS - Date.now()) / (24*60*60*1000))); }
function trashItem(itemId){ const it = state.items.find(i=>i.id===itemId); if(it){ it.deletedAt = Date.now(); touch(it); save(); changed(); toast(msg("trashedItem")); } }
function restoreItem(itemId){ const it = state.items.find(i=>i.id===itemId); if(it){ it.deletedAt = null; touch(it); save(); changed(); toast(msg("restored")); } }
// permanent delete = tombstone (keep a lightweight record so the delete propagates through the union-merge sync)
function tombstone(it){ it.purged = Date.now(); if(!it.deletedAt) it.deletedAt = Date.now(); it.title = ""; it.thumb = null; it.fav = false; it.favFolder = null; it.folderId = null; it.titleTried = false; it.mTry = 0; touch(it); }
function purgeItem(itemId){ const it = state.items.find(i=>i.id===itemId); if(it){ tombstone(it); save(); changed(); toast(msg("deletedForever")); } }
function emptyTrash(){ state.items.forEach(it=>{ if(it.deletedAt && !it.purged) tombstone(it); }); save(); changed(); toast(msg("trashEmptied")); }
function sweepTrash(){
  let dirty = false;
  state.items.forEach(it=>{ if(it.deletedAt && !it.purged && (Date.now()-it.deletedAt) >= TRASH_MS){ tombstone(it); dirty = true; } });
  const bi = state.items.length, bf = state.folders.length, bff = (state.favFolders||[]).length;
  state.items = state.items.filter(it=> !it.purged || (Date.now()-it.purged) < TOMB_MS);           // GC old item tombstones
  state.folders = state.folders.filter(f=> !f.deleted || (Date.now()-f.deleted) < TOMB_MS);         // GC old folder tombstones
  state.favFolders = (state.favFolders||[]).filter(f=> !f.deleted || (Date.now()-f.deleted) < TOMB_MS);
  if(dirty || state.items.length!==bi || state.folders.length!==bf || state.favFolders.length!==bff) save();
}

/* ============================================================
   백업 — 내보내기 / 검증 / 병합 / 스냅샷
   v1.23.4의 mergeImported()는 items·folders만 병합해서
   favFolders(이름·색·순서)와 catOrder를 통째로 잃었다.
   항목의 favFolder 참조만 남으면 normalize()가 "복구된 폴더"를
   새로 만들어버려 이름과 색이 영구 소실된다. → 아래에서 해결.
   ============================================================ */
const SCHEMA_VERSION = 2;   // 백업 JSON 최상단에만 붙인다 (항목별로는 붙이지 않음)

function backupPayload(){
  return {
    schemaVersion: SCHEMA_VERSION,
    app: "clip",
    appVersion: (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getManifest) ? chrome.runtime.getManifest().version : null,
    exportedAt: Date.now(),
    // 최상단 키 구성은 구버전과 동일 → 구버전 클립도 이 파일을 읽을 수 있다
    items: state.items,
    folders: state.folders,
    favFolders: state.favFolders || [],
    catOrder: state.catOrder || { seq:["yt","web"], u:0 }
  };
}
function exportData(){
  try{
    const blob = new Blob([JSON.stringify(backupPayload(), null, 2)], { type:"application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clip-backup-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
    toast(msg("backupExported", activeItems().length));
  }catch(e){ toast(msg("exportFailed")); }
}

/* ---------- 검증 ---------- */
function safeUrl(u){                                   // http/https만 허용 (javascript:, data: 등 차단)
  if(typeof u !== "string") return null;
  const s = u.trim();
  if(!/^https?:\/\//i.test(s)) return null;
  try{
    const url = new URL(s);
    return (url.protocol === "http:" || url.protocol === "https:") ? s : null;
  }catch(e){ return null; }
}
function numOr(v, d){ return (typeof v === "number" && isFinite(v)) ? v : d; }
function strOr(v, d){ return (typeof v === "string") ? v : d; }
function colorOr(v, d){ return (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v.trim())) ? v.trim() : d; }

function sanitizeItem(raw){
  if(!raw || typeof raw !== "object") return null;
  const id = strOr(raw.id, "").trim();
  if(!id) return null;
  const kind = (raw.kind === "web") ? "web" : "yt";
  let url;
  if(kind === "yt"){
    if(!/^[\w-]{6,24}$/.test(id)) return null;         // 유튜브 영상 ID 형식이 아니면 버린다
    url = safeUrl(raw.url) || watchUrl(id);
  } else {
    url = safeUrl(raw.url);
    if(!url) return null;                              // 웹 항목은 유효한 http(s) URL이 필수
  }
  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter(t=>typeof t === "string" && t.trim()).map(t=>t.trim()).slice(0, 40)
    : [];
  return {
    id, kind, url,
    title: strOr(raw.title, ""),
    thumb: safeUrl(raw.thumb),                          // og:image도 http(s)만
    folderId: strOr(raw.folderId, null) || null,
    favFolder: strOr(raw.favFolder, null) || null,
    fav: raw.fav === true,
    tags,
    note: strOr(raw.note, ""),
    opens: Math.max(0, numOr(raw.opens, 0)),
    lastOpen: numOr(raw.lastOpen, undefined),
    addedAt: numOr(raw.addedAt, Date.now()),
    deletedAt: numOr(raw.deletedAt, null),
    purged: numOr(raw.purged, null),
    titleEdited: raw.titleEdited === true,
    mTry: Math.max(0, numOr(raw.mTry, 0)),
    u: numOr(raw.u, numOr(raw.addedAt, 0))
  };
}
function sanitizeFolder(raw, isFav){
  if(!raw || typeof raw !== "object") return null;
  const id = strOr(raw.id, "").trim();
  if(!id) return null;
  const f = {
    id,
    name: strOr(raw.name, msg("folder")).slice(0, 120),
    color: colorOr(raw.color, null),
    pos: numOr(raw.pos, null),
    u: numOr(raw.u, 0)
  };
  if(numOr(raw.deleted, null) !== null) f.deleted = raw.deleted;
  if(!isFav) f.cat = (raw.cat === "web") ? "web" : "yt";
  return f;
}
function sanitizeCatOrder(raw){
  if(!raw || typeof raw !== "object" || !Array.isArray(raw.seq)) return null;
  const seq = raw.seq.filter(c => c === "yt" || c === "web");
  if(!seq.length) return null;
  ["yt","web"].forEach(c=>{ if(!seq.includes(c)) seq.push(c); });
  return { seq, u: numOr(raw.u, 0) };
}

/* 백업 객체를 검사해 안전한 형태로 바꾼다.
   잘못된 레코드는 전체 실패 대신 제외하고, 몇 개를 제외했는지 돌려준다. */
function validateBackup(obj){
  if(!obj || typeof obj !== "object" || Array.isArray(obj)){
    return { ok:false, reason:msg("backupNotObject") };
  }
  if(!Array.isArray(obj.items)){
    return { ok:false, reason:msg("backupNoItems") };
  }
  const sv = numOr(obj.schemaVersion, 1);
  if(sv > SCHEMA_VERSION){
    return { ok:false, reason:msg("backupTooNew", sv) };
  }
  const dropped = { items:0, folders:0, favFolders:0 };
  const items = [];
  obj.items.forEach(r=>{ const s = sanitizeItem(r); if(s) items.push(s); else dropped.items++; });

  const folders = [];
  (Array.isArray(obj.folders) ? obj.folders : []).forEach(r=>{
    const s = sanitizeFolder(r, false); if(s) folders.push(s); else dropped.folders++;
  });

  const favFolders = [];
  (Array.isArray(obj.favFolders) ? obj.favFolders : []).forEach(r=>{
    const s = sanitizeFolder(r, true); if(s) favFolders.push(s); else dropped.favFolders++;
  });

  return {
    ok: true, schemaVersion: sv, dropped,
    items, folders, favFolders,
    catOrder: sanitizeCatOrder(obj.catOrder),
    hadFavFolders: Array.isArray(obj.favFolders),      // 구버전 백업 판별용
    hadCatOrder: !!obj.catOrder
  };
}

/* ---------- 병합 ---------- */
function mergeImported(obj){
  const v = validateBackup(obj);
  if(!v.ok) return { ok:false, reason: v.reason };

  const rep = {
    ok:true, schemaVersion:v.schemaVersion, legacy: !v.hadFavFolders,
    itemsAdded:0, itemsDup:0, itemsDropped:v.dropped.items,
    foldersAdded:0, foldersUpdated:0, foldersDropped:v.dropped.folders,
    favFoldersAdded:0, favFoldersUpdated:0, favFoldersDropped:v.dropped.favFolders,
    favLinksKept:0, catOrderApplied:false, orphanFavFolders:0
  };

  // 1) 폴더를 먼저 넣는다 — 항목의 folderId/favFolder 참조가 살아 있어야 하므로 순서가 중요
  function mergeFolderList(list, target, addedKey, updatedKey, isFav){
    list.forEach(f=>{
      const ex = target.find(x=>x.id === f.id);
      if(!ex){ target.push(f); rep[addedKey]++; return; }
      if((f.u||0) > (ex.u||0)){                        // 더 최신 기록일 때만 이름·색·순서를 갱신
        ex.name = f.name;
        if(f.color) ex.color = f.color;
        if(f.pos !== null && f.pos !== undefined) ex.pos = f.pos;
        if(!isFav && f.cat) ex.cat = f.cat;
        if(f.deleted) ex.deleted = f.deleted;
        ex.u = f.u;
        rep[updatedKey]++;
      }
    });
  }
  if(!Array.isArray(state.folders)) state.folders = [];
  if(!Array.isArray(state.favFolders)) state.favFolders = [];
  mergeFolderList(v.folders, state.folders, "foldersAdded", "foldersUpdated", false);
  mergeFolderList(v.favFolders, state.favFolders, "favFoldersAdded", "favFoldersUpdated", true);   // ← v1.23.4에서 통째로 빠져 있던 부분

  // 2) 카테고리 순서 — 백업이 더 최신일 때만
  if(v.catOrder && (v.catOrder.u||0) > ((state.catOrder && state.catOrder.u)||0)){
    state.catOrder = v.catOrder; rep.catOrderApplied = true;
  }

  // 3) 항목 — 이미 있는 항목은 건드리지 않는다(현재 데이터 우선)
  const favIds = new Set(state.favFolders.map(f=>f.id));
  v.items.forEach(it=>{
    const dup = (it.kind === "web")
      ? state.items.some(x=>x.kind==="web" && normalizeUrl(x.url) === normalizeUrl(it.url))
      : state.items.some(x=>x.kind!=="web" && x.id === it.id);
    if(dup){ rep.itemsDup++; return; }
    if(it.favFolder){
      if(favIds.has(it.favFolder)) rep.favLinksKept++;
      else rep.orphanFavFolders++;                     // normalize()가 '복구된 폴더'로 살려낸다 (참조를 지우지 않음)
    }
    state.items.push(it);
    rep.itemsAdded++;
  });

  normalize(); save(); changed();
  return rep;
}
async function importFromFile(file){
  let obj;
  try{ obj = JSON.parse(await file.text()); }
  catch(e){ return { ok:false, reason:msg("backupUnreadable") }; }
  const before = JSON.parse(JSON.stringify(state));
  const result = mergeImported(obj);
  if(!result.ok) return result;
  await _saveChain;
  if(saveFailed()){
    state = before; changed();
    return { ok:false, reason:msg("importWriteFailed") };
  }
  return result;
}

/* ============================================================
   스냅샷 — 가져오기/드라이브 불러오기 '직전'에만 만든다.
   별도 키에 저장하므로 startStorageSync()의 onChanged(KEY) 감시에
   걸리지 않는다 → 스냅샷을 써도 화면이 다시 그려지지 않는다.
   ============================================================ */
const SNAP_KEY = "clip-snapshots-v1";
const SNAP_MAX = 3;
async function readSnapshots(){
  try{
    if(hasChromeStorage()){ const r = await chrome.storage.local.get(SNAP_KEY); return Array.isArray(r[SNAP_KEY]) ? r[SNAP_KEY] : []; }
    const raw = localStorage.getItem(SNAP_KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v : [];
  }catch(e){ return []; }
}
async function writeSnapshots(list){
  if(hasChromeStorage()){ await chrome.storage.local.set({ [SNAP_KEY]: list }); }
  else { localStorage.setItem(SNAP_KEY, JSON.stringify(list)); }
}
async function makeSnapshot(label){
  try{
    const snap = {
      at: Date.now(),
      label: label || msg("restorePoint"),
      counts: { items: activeItems().length, folders: state.folders.length, favFolders: (state.favFolders||[]).length },
      data: JSON.parse(JSON.stringify({ items:state.items, folders:state.folders, favFolders:state.favFolders||[], catOrder:state.catOrder }))
    };
    const list = [snap, ...(await readSnapshots())].slice(0, SNAP_MAX);
    await writeSnapshots(list);
    return snap.at;
  }catch(e){
    try{ console.error("[clip] snapshot failed:", e); }catch(_){}
    return null;
  }
}
/* 복원 지점을 먼저 만들고, 만들었을 때만 action을 실행한다.
   복원 지점 없이 덮어쓰면 되돌릴 수 없으므로 실패하면 멈춘다. */
async function withSnapshot(label, action){
  const snapAt = await makeSnapshot(label);
  if(!snapAt) return { ok:false, reason:msg("restorePointWriteFailed") };
  return { ok:true, snapAt, result: await action(snapAt) };
}
async function restoreSnapshot(at){
  const list = await readSnapshots();
  const snap = list.find(s=>s.at === at) || list[0];
  if(!snap || !snap.data) return false;
  if(!await makeSnapshot(msg("beforeRevert"))) return false; // 되돌리기 자체도 취소할 수 있게
  const before = state;
  state = {
    items: Array.isArray(snap.data.items) ? snap.data.items : [],
    folders: Array.isArray(snap.data.folders) ? snap.data.folders : [],
    favFolders: Array.isArray(snap.data.favFolders) ? snap.data.favFolders : [],
    catOrder: snap.data.catOrder
  };
  normalize();
  await save();
  if(saveFailed()){ state = before; changed(); return false; }
  changed();
  return true;
}

/* ---------- helpers ---------- */
function catLabel(cat){ return cat === "web" ? msg("webPage") : msg("youtube"); }
function catColor(cat){ return cat === "web" ? "var(--pro)" : "var(--accent)"; }
function escapeHtml(s){ return (s||"").replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
function timeAgo(ts){
  const d = Math.floor((Date.now()-ts)/1000);
  if(d<60) return msg("justNow"); if(d<3600) return msg("minutesAgo", Math.floor(d/60));
  if(d<86400) return msg("hoursAgo", Math.floor(d/3600)); return msg("daysAgo", Math.floor(d/86400));
}
let toastT;
function toast(msg){ const t = document.getElementById("toast"); if(!t) return; t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove("show"), 1800); }
function flash(){ const c = document.getElementById("capture"); if(!c) return; c.classList.add("flash"); setTimeout(()=>c.classList.remove("flash"), 350); }
function trashIcon(s){ s=s||15; return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>`; }
function pencilIcon(s){ s=s||14; return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M4 20h16"></path><path d="M14.5 4.5a2.12 2.12 0 0 1 3 3L8 17l-4 1 1-4 9.5-9.5z"></path></svg>`; }
function starIcon(s, filled){ s=s||15; const pts="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"; return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${filled?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="flex:none"><polygon points="${pts}"></polygon></svg>`; }
function toggleFav(id){ const it = state.items.find(i=>i.id===id); if(it){ it.fav = !it.fav; if(!it.fav) it.favFolder = null; touch(it); save(); changed(); } }
function playIcon(){ return `<svg width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r="23" fill="#fff"/><path d="M19 15l13 8-13 8z" fill="#E8503A"/></svg>`; }
function openIcon(){ return `<svg width="42" height="42" viewBox="0 0 46 46"><circle cx="23" cy="23" r="23" fill="#fff"/><path d="M19 27l8-8M21 19h6v6" fill="none" stroke="#191815" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`; }
function themeIcon(t){ return t==="dark" ? "☀" : "☾"; }
function getTheme(){ try{ return localStorage.getItem("clip-theme") || "light"; }catch(e){ return "light"; } }
function applyTheme(t){
  document.documentElement.setAttribute("data-theme", t === "dark" ? "dark" : "light");
  const btn = document.getElementById("themeToggle");
  if(btn) btn.textContent = themeIcon(t);
}
function toggleTheme(){ const next = (getTheme()==="dark") ? "light" : "dark"; try{ localStorage.setItem("clip-theme", next); }catch(e){} applyTheme(next); }
