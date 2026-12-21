/* background.js — service worker: fills in missing titles/metadata in the background so it
   completes even after the popup closes. Local release: no cloud sync or Drive backup.
   MV3-safe: work runs inside event handlers; a 1-minute alarm backfills anything missed. */

const KEY = "clip-yt-saver-v1";
const MAX_META_TRY = 6;

function normState(s){
  if(!s || typeof s !== "object") s = {};
  if(!Array.isArray(s.items)) s.items = [];
  if(!Array.isArray(s.folders)) s.folders = [];
  if(!Array.isArray(s.favFolders)) s.favFolders = [];
  return s;
}
/* 우리가 쓴 값의 메아리를 무시하기 위한 최근 쓰기 목록 (항목 단위로 자주 쓰므로 Set) */
const localEchoes = new Set();
function rememberEcho(s){
  localEchoes.add(s);
  if(localEchoes.size > 40) localEchoes.delete(localEchoes.values().next().value);
}
function isEcho(s){ if(localEchoes.has(s)){ localEchoes.delete(s); return true; } return false; }

async function getLocal(){ const r = await chrome.storage.local.get(KEY); return normState(r[KEY] || {items:[],folders:[]}); }
async function setLocal(state){
  const s = JSON.stringify(state);
  rememberEcho(s);
  await chrome.storage.local.set({ [KEY]: state });
}

/* ---------- 직렬 쓰기 큐 ----------
   v1.23.4는 enrich()가 전체 상태를 읽고 → 항목 수만큼 순차 fetch(수십 초) → 전체 상태를 저장했다.
   그 사이 보관함에서 태그·메모·폴더를 고치면 서비스워커가 옛 상태로 통째로 덮어써서 편집이 사라졌다.
   이제는 fetch가 끝난 '직후'에 최신 상태를 다시 읽어 해당 항목의 필드만 고친다.
   읽기~쓰기 사이 간격이 네트워크 시간이 아니라 마이크로초 단위가 된다. */
let writeChain = Promise.resolve();
let writeFailNotified = false;
function queueWrite(mutate){
  writeChain = writeChain.then(async ()=>{
    const cur = await getLocal();
    if(!mutate(cur)) return;                 // 바뀐 게 없으면 쓰지 않는다
    await setLocal(cur);
    writeFailNotified = false;
  }).catch(err=>{
    console.error("[clip bg] 저장 실패:", err);
    if(!writeFailNotified){                  // 서비스워커에는 UI가 없으니 배지로 알린다
      writeFailNotified = true;
      flashBadge("!", "#C0392B", 6000);
    }
  });
  return writeChain;
}

/* ---------- metadata fetch ---------- */
function hostOf(u){ try{ return new URL(u).hostname.replace(/^www\./,""); }catch(e){ return u; } }
function decodeEntities(s){
  return (s||"")
    .replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&apos;/g,"'").replace(/&nbsp;/g," ")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCharCode(parseInt(n,16))).trim();
}
function metaContent(html, key){
  const k = key.replace(/[:]/g,"\\$&");
  const pats = [
    new RegExp("<meta[^>]+(?:property|name)\\s*=\\s*[\"']"+k+"[\"'][^>]+content\\s*=\\s*[\"']([^\"']*)","i"),
    new RegExp("<meta[^>]+content\\s*=\\s*[\"']([^\"']*)[\"'][^>]+(?:property|name)\\s*=\\s*[\"']"+k+"[\"']","i")
  ];
  for(const p of pats){ const m = html.match(p); if(m) return decodeEntities(m[1]); }
  return null;
}
async function fetchHtml(url){
  if(!/^https?:\/\//.test(url)) return null;
  const r = await fetch(url, { credentials:"omit", redirect:"follow" });
  if(!r.ok) return null;
  const buf = await r.arrayBuffer();
  let html = new TextDecoder("utf-8").decode(buf);
  const cs = (html.slice(0,4000).match(/charset\s*=\s*["']?\s*([\w-]+)/i)||[])[1];
  if(cs && /euc-?kr|ks_c_5601|cp949/i.test(cs)){ try{ html = new TextDecoder("euc-kr").decode(buf); }catch(e){} }
  return { html, url: r.url || url };
}
async function fetchYtTitle(id){
  const watch = "https://www.youtube.com/watch?v=" + id;
  try{
    const r = await fetch("https://www.youtube.com/oembed?url=" + encodeURIComponent(watch) + "&format=json", { credentials:"omit", redirect:"follow" });
    if(r.ok){ const j = await r.json(); if(j && j.title) return j.title; }
  }catch(e){}
  try{
    const page = await fetchHtml(watch);
    const html = page && page.html;
    if(html){
      const og = metaContent(html, "og:title");
      if(og) return og.replace(/\s*-\s*YouTube\s*$/,"");
      const t = (html.match(/<title>([^<]*)<\/title>/i)||[])[1];
      if(t) return decodeEntities(t).replace(/\s*-\s*YouTube\s*$/,"");
    }
  }catch(e){}
  return null;
}
/* og:image의 상대 주소(/a.png, //cdn/a.png, a.png)를 페이지 주소 기준 절대 주소로 바꾼다. http(s)가 아니면 버린다. */
function absUrl(src, base){
  try{ const u = new URL(src, base); return (u.protocol === "http:" || u.protocol === "https:") ? u.href : null; }catch(e){ return null; }
}
async function fetchWebMeta(url){
  try{
    const page = await fetchHtml(url);
    const html = page && page.html;
    if(html){
      const title = metaContent(html,"og:title") || (html.match(/<title>([^<]*)<\/title>/i)||[])[1];
      const raw = metaContent(html,"og:image") || metaContent(html,"twitter:image");
      const image = raw ? absUrl(raw, page.url) : null;
      if(title || image) return { title: title ? decodeEntities(title) : null, image: image || null };
    }
  }catch(e){}
  return null;
}

function ytNeedsTitle(it){
  return !it.titleEdited && (!it.title || it.title === "영상 불러오는 중…" || it.title === ("유튜브 영상 · " + it.id));
}
function webNeedsTitle(it){ return !it.titleEdited && (!it.title || it.title === hostOf(it.url)); }
function needsEnrich(it){
  if(!it || it.deletedAt || it.purged) return false;
  if((it.mTry||0) >= MAX_META_TRY) return false;
  if(it.kind === "yt") return ytNeedsTitle(it);
  if(it.kind === "web") return webNeedsTitle(it) || !it.thumb;
  return false;
}

let enriching = false;
const ENRICH_BATCH = 12;      // 한 번에 처리할 최대 개수. 나머지는 1분 알람이 이어서 처리한다.

async function enrich(){
  if(enriching) return;
  enriching = true;
  try{
    const snapshot = await getLocal();
    // 대상의 '식별자만' 뽑는다. 전체 상태를 들고 네트워크를 기다리지 않는다.
    const targets = snapshot.items
      .filter(needsEnrich)
      .map(it=>({ id: it.id, kind: it.kind, url: it.url }));

    let attempted = 0;
    for(const t of targets){
      if(attempted++ >= ENRICH_BATCH) break;
      let title = null, image = null;
      try{
        if(t.kind === "yt"){
          title = await fetchYtTitle(t.id);
        } else {
          const m = await fetchWebMeta(t.url);
          if(m){ title = m.title || null; image = m.image || null; }
        }
      }catch(e){ /* 네트워크 실패는 아래에서 mTry 증가로 처리 */ }

      // fetch가 끝난 지금 최신 상태를 다시 읽어, 이 항목의 제목/썸네일/재시도 횟수만 손댄다.
      await queueWrite(cur=>{
        const it = cur.items.find(x=>x.id === t.id);
        if(!it || it.deletedAt || it.purged) return false;      // 그 사이 삭제됐으면 되살리지 않는다
        let got = false;
        if(it.kind === "yt"){
          if(title && ytNeedsTitle(it)){ it.title = title; got = true; }
        } else {
          if(title && webNeedsTitle(it)){ it.title = title; got = true; }   // 사용자가 고친 제목은 절대 덮지 않는다
          if(image && !it.thumb){ it.thumb = image; got = true; }
        }
        if(got) it.u = Date.now();
        else it.mTry = (it.mTry||0) + 1;
        return true;
      });
    }
  }catch(e){
    console.error("[clip bg] enrich 실패:", e);
  } finally { enriching = false; }
}

/* ---------- one-click save (toolbar icon) ---------- */
function ytIdFromUrl(u){
  try{
    const url = new URL(u);
    const h = url.hostname.replace(/^www\./,"");
    if(h === "youtube.com" || h === "m.youtube.com" || h === "music.youtube.com"){
      if(url.pathname === "/watch") return url.searchParams.get("v");
      const m = url.pathname.match(/^\/(shorts|embed|live)\/([\w-]{11})/); if(m) return m[2];
    }
    if(h === "youtu.be"){ const id = url.pathname.slice(1).split("/")[0]; if(id && id.length>=11) return id.slice(0,11); }
  }catch(e){}
  return null;
}
/* 보관함 화면(core.js normalizeUrl)과 같은 규칙: #해시와 끝 / 만 무시하고 ?쿼리는 유지한다 */
function normUrl(u){ try{ const url = new URL(u); url.hash = ""; return url.toString().replace(/\/$/,""); }catch(e){ return u; } }

const ICON_UNDO_MS = 5000;    // 아이콘 재클릭으로 취소 가능한 창
const KEY_UNDO_MS = 60000;    // Alt+Z(취소 전용 키)로 취소 가능한 창
let badgeTimer = null;
/* 방금 저장 취소 정보 { at, id, url, prev }  prev = item snapshot before the save (null if newly created)
   서비스워커는 유휴 약 30초 뒤 꺼지므로 메모리 대신 chrome.storage.session에 둔다 (브라우저를 닫으면 사라짐, 백업 대상 아님) */
const UNDO_KEY = "clip-last-undo";
async function getUndo(){ try{ const r = await chrome.storage.session.get(UNDO_KEY); return r[UNDO_KEY] || null; }catch(e){ return null; } }
async function setUndo(u){ try{ if(u) await chrome.storage.session.set({ [UNDO_KEY]: u }); else await chrome.storage.session.remove(UNDO_KEY); }catch(e){} }
function flashBadge(text, color, ms){
  ms = ms || 2200;
  try{
    chrome.action.setBadgeText({ text });
    chrome.action.setBadgeBackgroundColor({ color });
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(()=>{ try{ chrome.action.setBadgeText({ text:"" }); }catch(e){} }, ms);
  }catch(e){}
}
function sameUrlPair(a, b){
  const ya = ytIdFromUrl(a), yb = ytIdFromUrl(b);
  if(ya || yb) return ya === yb;
  return normUrl(a||"") === normUrl(b||"");
}

/* 저장도 enrich와 같은 직렬 큐를 통과시킨다 → 서로 덮어쓰지 않는다 */
async function saveTab(tab){
  if(!tab || !tab.url || !/^https?:\/\//.test(tab.url)){ flashBadge("×", "#C0392B"); return; }  // not a savable page
  const now = Date.now();
  const ytId = ytIdFromUrl(tab.url);
  let result = "added", prev = null, savedId = null, wrote = false;

  await queueWrite(local=>{
    if(ytId){
      const ex = local.items.find(it=> it.kind==="yt" && it.id===ytId);
      if(ex){
        savedId = ex.id;
        if(ex.deletedAt || ex.purged){ prev = JSON.parse(JSON.stringify(ex)); ex.deletedAt=null; ex.purged=null; ex.addedAt=now; ex.title=(tab.title||"").trim() || ("유튜브 영상 · " + ytId); ex.titleTried=false; ex.mTry=0; ex.u=now; result="revived"; }
        else { result="dup"; return false; }                   // 이미 있으면 쓰지 않는다
      } else {
        savedId = ytId;
        const title = (tab.title && tab.title.trim()) ? tab.title.trim() : "유튜브 영상 · " + ytId;
        local.items.unshift({ id:ytId, kind:"yt", url:"https://www.youtube.com/watch?v="+ytId, title, folderId:null, tags:[], opens:0, addedAt:now, deletedAt:null, u:now });
      }
    } else {
      const norm = normUrl(tab.url);
      const ex = local.items.find(it=> it.kind==="web" && normUrl(it.url)===norm);
      if(ex){
        savedId = ex.id;
        if(ex.deletedAt || ex.purged){ prev = JSON.parse(JSON.stringify(ex)); ex.deletedAt=null; ex.purged=null; ex.addedAt=now; ex.mTry=0; ex.u=now; result="revived"; }
        else { result="dup"; return false; }
      } else {
        savedId = "w"+now+Math.random().toString(36).slice(2,6);
        const title = (tab.title && tab.title.trim()) ? tab.title.trim() : hostOf(tab.url);
        local.items.unshift({ id:savedId, kind:"web", url:tab.url, title, thumb:null, folderId:null, tags:[], opens:0, addedAt:now, deletedAt:null, u:now });
      }
    }
    wrote = true;
    return true;
  });

  if(result === "dup"){ await setUndo(null); flashBadge("=", "#8A8A8A"); }          // already saved
  else if(wrote){ await setUndo({ at: now, id: savedId, url: tab.url, prev }); flashBadge("✓", "#0F9E75", ICON_UNDO_MS); enrich(); }   // saved → undo window open
}
async function undoLast(windowMs){
  const u = await getUndo();
  if(!u || (Date.now() - u.at) > windowMs) return;
  await setUndo(null);
  await queueWrite(local=>{
    const idx = local.items.findIndex(it=> it.id === u.id);
    if(idx < 0) return false;
    if(u.prev) local.items[idx] = u.prev;   // revive → restore prior state
    else local.items.splice(idx, 1);        // fresh add → remove
    return true;
  });
  flashBadge("↩", "#5B4BC7");
}
chrome.action.onClicked.addListener(async (tab)=>{
  const url = tab && tab.url;
  const lastUndo = await getUndo();
  if(lastUndo && (Date.now()-lastUndo.at) <= ICON_UNDO_MS && url && sameUrlPair(url, lastUndo.url)) undoLast(ICON_UNDO_MS);   // re-click same page → undo
  else saveTab(tab);
});
chrome.commands.onCommand.addListener(async (cmd)=>{
  if(cmd === "save-page"){ try{ const [t] = await chrome.tabs.query({ active:true, currentWindow:true }); if(t) saveTab(t); }catch(e){} }
  else if(cmd === "undo-save"){ undoLast(KEY_UNDO_MS); }
});

/* ---------- right-click (action icon) menu ---------- */
function openLibrary(hash){ chrome.tabs.create({ url: chrome.runtime.getURL("library.html") + (hash||"") }); }
function buildMenus(){
  try{
    chrome.contextMenus.removeAll(()=>{
      chrome.contextMenus.create({ id:"clip-open",  title:"보관함 열기",       contexts:["action"] });
      chrome.contextMenus.create({ id:"clip-input", title:"주소 직접 입력…",   contexts:["action"] });
    });
  }catch(e){}
}
chrome.contextMenus.onClicked.addListener((info)=>{
  if(info.menuItemId === "clip-open") openLibrary("");
  else if(info.menuItemId === "clip-input") openLibrary("#add");
});

/* ---------- triggers (metadata only) ---------- */
chrome.storage.onChanged.addListener((changes, area)=>{
  if(area === "local" && changes[KEY]){
    const v = changes[KEY].newValue; if(!v) return;
    try{ if(isEcho(JSON.stringify(v))) return; }catch(e){}   // 우리가 쓴 값의 메아리 → 무시
    enrich();
  }
});
chrome.runtime.onStartup.addListener(()=> enrich());
chrome.runtime.onInstalled.addListener(()=>{ buildMenus(); enrich(); });
chrome.runtime.onStartup.addListener(()=> buildMenus());
chrome.alarms.create("clip-enrich", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(a=>{ if(a.name === "clip-enrich") enrich(); });
