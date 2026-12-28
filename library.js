/* library.js — Clip v1.28.0. 즐겨찾기 선반·단일 폴더 레일·상단/하단 탭·저장 대화상자 (DESIGN.md v1.28).
   사용성 기준: UX_ANCHORS.md. 디자인 기준: DESIGN.md. 저장/백업은 기존 core.js와 background.js를 사용한다.
   펼쳐보기는 실제 링크의 표시 방식이며 별도의 데이터 사본을 만들지 않는다. */

/* ============================================================
   아이콘 — 이름 매핑 (실제 SVG는 icons.js)
   ============================================================ */
const IC = {
  clip:     () => icon("paperclip", { size:17 }),
  home:     () => icon("house"),
  grid:     () => icon("layout-grid"),
  clock:    () => icon("clock-3"),
  star:     (filled) => icon("star", { filled: !!filled }),
  trend:    () => icon("trending-up"),
  folder:   () => icon("folder"),
  video:    () => `<span class="clip-youtube">${icon("play", {filled:true})}</span>`,
  globe:    () => icon("globe-2"),
  trash:    () => icon("trash-2"),
  settings: () => icon("settings-2"),
  pencil:   () => icon("pencil"),
  tag:      () => icon("tags"),
  plus:     () => icon("plus"),
  search:   () => icon("search"),
  check:    () => icon("check"),
  chevron:  () => icon("chevron-down", { size:16 }),
  link:     () => icon("link-2"),
  play:     () => icon("circle-play"),
  open:     () => icon("external-link"),
  restore:  () => icon("rotate-ccw"),
  x:        () => icon("x"),
  more:     () => icon("ellipsis")
};
/* ============================================================
   상태
   ============================================================ */
let searchQuery = "";
const FREQ_MIN = 5;
function isFrequent(it){ return (it.opens||0) >= FREQ_MIN && !it.fav; }
function isUnread(it){ return it.opens === 0; }
let dragFolderCat = null;

let sortKey = "new", periodKey = "all", tagFilter = null;
let viewMode = "grid";
let selectMode = false;
const selected = new Set();
let kindFilter = "all";
let pickOffset = 0;
// UI preference only: keep storage/backup schema unchanged (see UX_ANCHORS.md).
const QUICK_PIN_KEY = "clip-quick-pins-v1";
const QUICK_PIN_LIMIT = 15;
const HOME_QUICK_COUNT_KEY = "clip-home-quick-count";
let quickPins = readQuickPins();
function readQuickPins(){
  try{
    const pins=JSON.parse(localStorage.getItem(QUICK_PIN_KEY));
    return Array.isArray(pins)?[...new Set(pins.filter(id=>typeof id==="string"))].slice(0,QUICK_PIN_LIMIT):[];
  }catch(e){return [];}
}
function homeQuickCount(){
  try{
    const count=Number(localStorage.getItem(HOME_QUICK_COUNT_KEY));
    if([5,10,15].includes(count))return count;
  }catch(e){}
  return 10;
}
function isQuickPinned(id){return quickPins.includes(id);}
function toggleQuickPin(id){
  const it=activeItems().find(x=>x.id===id && x.kind==="web");
  if(!it)return;
  const liveIds=new Set(activeItems().filter(x=>x.kind==="web").map(x=>x.id));
  const current=quickPins.filter(x=>liveIds.has(x));
  const pinned=current.includes(id);
  if(!pinned && current.length>=QUICK_PIN_LIMIT){toast(msg("pinLimit"));return;}
  const next=pinned?current.filter(x=>x!==id):[...current,id];
  try{localStorage.setItem(QUICK_PIN_KEY,JSON.stringify(next));}catch(e){toast(msg("pinSaveFailed"));return;}
  quickPins=next;renderHome();toast(pinned?msg("shortcutUnpinned"):msg("shortcutPinned"));
}
let view = "home";                 // 'home' | 'library'
try{ sortKey   = localStorage.getItem("clip-sort")   || "new";  }catch(e){}
try{ periodKey = localStorage.getItem("clip-period") || "all";  }catch(e){}
try{ viewMode  = localStorage.getItem("clip-view")   || "grid"; }catch(e){}

let homeViewMode=viewMode, libraryViewMode="grid";
try{libraryViewMode=localStorage.getItem("clip-library-view")==="list"?"list":"grid";}catch(e){}
function pinnedLibrarySidebar(){return view==="library" && window.matchMedia("(min-width: 761px)").matches;}
function collapseKey(){return view==="library"?"clip-library-collapsed-cats":"clip-collapsed-cats";}

/* ============================================================
   공용 팝오버 메뉴 (폴더 …, 카드 … )
   ============================================================ */
let _menuAnchor = null;
let _menuAnchorRect = null;
function closeMenu(){
  const m = $("popMenu");
  if(!m || m.hidden) return;
  m.hidden = true;
  m.innerHTML = "";
  if(_menuAnchor){ _menuAnchor.setAttribute("aria-expanded","false"); _menuAnchor = null; }
}
function openMenu(anchor, items){
  const m = $("popMenu");
  if(!m) return;
  if(_menuAnchor === anchor){ closeMenu(); return; }
  closeMenu();
  m.innerHTML = items.map((it,i)=>
    `<button type="button" role="menuitem" class="clip-menu-item${it.danger?" is-danger":""}" data-i="${i}">${it.icon||""}<span>${escapeHtml(it.label)}</span></button>`
  ).join("");
  m.hidden = false;
  m.querySelectorAll("[data-i]").forEach(b=> b.onclick = (e)=>{
    e.stopPropagation();
    const fn = items[Number(b.dataset.i)].onClick;
    closeMenu();
    if(fn) fn();
  });
  const r = anchor.getBoundingClientRect();
  const mw = m.offsetWidth, mh = m.offsetHeight;
  let left = Math.min(r.right - mw, window.innerWidth - mw - 8);
  let top = r.bottom + 4;
  if(top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
  m.style.left = Math.max(8, left) + "px";
  m.style.top = top + "px";
  _menuAnchor = anchor;
  _menuAnchorRect = anchor.getBoundingClientRect();
  anchor.setAttribute("aria-expanded","true");
  const first = m.querySelector(".clip-menu-item");
  if(first) first.focus({preventScroll:true});
}
document.addEventListener("pointerdown", e=>{
  if(!_menuAnchor) return;
  if(e.target.closest("#popMenu") || e.target.closest("[aria-haspopup]")) return;
  closeMenu();
}, true);
window.addEventListener("resize", closeMenu);
window.addEventListener("scroll", ()=>{
  if(!_menuAnchor || !_menuAnchorRect)return;
  const r=_menuAnchor.getBoundingClientRect();
  // A queued scroll event from bringing the trigger into view must not dismiss its new menu.
  if(Math.abs(r.top-_menuAnchorRect.top)>1 || Math.abs(r.left-_menuAnchorRect.left)>1)closeMenu();
}, true);

/* ============================================================
   기간 / 정렬
   ============================================================ */
function periodCutoff(){
  if(periodKey === "all") return 0;
  const now = new Date();
  if(periodKey === "today"){ return new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime(); }
  if(periodKey === "week"){ return Date.now() - 7*24*60*60*1000; }
  if(periodKey === "month"){ return new Date(now.getFullYear(),now.getMonth(),1).getTime(); }
  return 0;
}
function arrange(arr){
  const cut = periodCutoff();
  let out = cut ? arr.filter(it=> (it.addedAt||0) >= cut) : arr.slice();
  if(sortKey === "new") out.sort((a,b)=> (b.addedAt||0)-(a.addedAt||0));
  else if(sortKey === "old") out.sort((a,b)=> (a.addedAt||0)-(b.addedAt||0));
  else if(sortKey === "title") out.sort((a,b)=> (a.title||"").localeCompare(b.title||"",UI_LOCALE));
  else if(sortKey === "opens") out.sort((a,b)=> (b.opens||0)-(a.opens||0) || (b.lastOpen||0)-(a.lastOpen||0));
  return kindFilter === "all" ? out : out.filter(it=>it.kind===kindFilter);
}

/* ============================================================
   이동 (드래그 드롭 / 일괄)
   ============================================================ */
function dropItemsTo(ids, tgt, cat, multi){
  const finish = (msg)=>{ save(); changed(); toast(msg); if(multi) exitSelect(); };
  if(tgt === "__trash__"){
    let n=0; ids.forEach(id=>{ const it=state.items.find(i=>i.id===id); if(it && !it.deletedAt){ it.deletedAt=Date.now(); touch(it); n++; } });
    finish(msg("movedToTrashCount", n)); return;
  }
  if(cat === "__favcat__"){
    ids.forEach(id=>{ const it=state.items.find(i=>i.id===id); if(!it) return; it.fav=true; if(tgt==="__fav_unsorted__") it.favFolder=null; else if(tgt!=="__fav__") it.favFolder=tgt; touch(it); });
    finish(msg("favoritedCount", ids.length)); return;
  }
  const targetFid = (tgt === "__null__") ? null : tgt;
  let moved=0, skipped=0;
  ids.forEach(id=>{ const it=state.items.find(i=>i.id===id); if(!it) return; if(it.kind!==cat){ skipped++; return; } it.folderId=targetFid; touch(it); moved++; });
  if(moved) finish(msg("moveCountWithDetails", moved, skipped?msg("wrongTypeSkipped", skipped):""));
  else toast(msg("noMatchingFolderItems"));
}

window.onStateChange = render;
function render(){ renderSidebar(); renderTagBar(); renderCards(); renderHome(); updateEditionChrome(); }

/* ============================================================
   폴더 헬퍼
   ============================================================ */
function liveFolders(cat){ return state.folders.filter(f=> f.cat===cat && !f.deleted).sort((a,b)=> ((a.pos ?? 1e9)-(b.pos ?? 1e9)) || (a.id<b.id?-1:a.id>b.id?1:0)); }
function liveFavFolders(){ return (state.favFolders||[]).filter(f=> !f.deleted).sort((a,b)=> ((a.pos ?? 1e9)-(b.pos ?? 1e9)) || (a.id<b.id?-1:a.id>b.id?1:0)); }
function loadCollapsed(){ try{ return new Set(JSON.parse(localStorage.getItem(collapseKey())||"[]")); }catch(e){ return new Set(); } }
function isCollapsed(cat){ return loadCollapsed().has(cat); }
function toggleCollapse(cat){
  const s = loadCollapsed();
  if(s.has(cat)) s.delete(cat); else s.add(cat);
  try{ localStorage.setItem(collapseKey(), JSON.stringify([...s])); }catch(e){}
  renderSidebar();
}
function catIcon(cat){ return cat === "web" ? IC.globe() : IC.video(); }

function clearSearch(){
  searchQuery = "";
  const si = $("searchInput"); if(si) si.value = "";
  const sc = $("searchClear"); if(sc) sc.hidden = true;
}
function findFolder(fid){
  return state.folders.find(x=>x.id===fid && !x.deleted)
      || (state.favFolders||[]).find(x=>x.id===fid && !x.deleted)
      || null;
}
/* 사이드바 인라인 이름 수정 — Enter 저장 / Escape 취소 (DESIGN.md 7.3) */
function beginRename(node, fid){
  const f = findFolder(fid);
  const label = node.querySelector(".clip-nav-label");
  if(!f || !label || node.querySelector(".clip-rename")) return;
  const input = document.createElement("input");
  input.type = "text";
  input.className = "clip-rename";
  input.value = f.name;
  input.setAttribute("aria-label", msg("folderName"));
  label.hidden = true;
  label.insertAdjacentElement("afterend", input);
  node.setAttribute("draggable","false");
  let done = false;
  const finish = (commit)=>{
    if(done) return;
    done = true;
    const v = input.value.trim();
    input.remove();
    label.hidden = false;
    node.setAttribute("draggable","true");
    const cur = findFolder(fid);
    if(commit && cur && v && v !== cur.name){ cur.name = v; touch(cur); save(); renderSidebar(); }
  };
  input.addEventListener("keydown", e=>{
    e.stopPropagation();
    if(e.key === "Enter"){ e.preventDefault(); finish(true); }
    else if(e.key === "Escape"){ e.preventDefault(); finish(false); }
  });
  input.addEventListener("blur", ()=> finish(true));
  input.addEventListener("click", e=> e.stopPropagation());
  input.addEventListener("pointerdown", e=> e.stopPropagation());
  requestAnimationFrame(()=>{ input.focus(); input.select(); });
}
/* 삭제는 확인 모달을 거친다 (DESIGN.md 7.3) */
async function confirmDeleteFolder(fid){
  const f = findFolder(fid);
  if(!f) return;
  const isFav = (state.favFolders||[]).some(x=>x.id===fid);
  const n = isFav
    ? activeItems().filter(it=>it.favFolder===fid).length
    : activeItems().filter(it=>it.folderId===fid).length;
  const go = await confirmModal({
    title: msg("deleteFolderPrompt"),
    message: msg("deleteNamedFolder", f.name) +
      (n ? msg("deleteFolderKeepLinks", n) : msg("deleteEmptyFolder")),
    okLabel: msg("delete"),
    danger: true
  });
  if(!go) return;
  (isFav ? deleteFavFolder : deleteFolder)(fid);
  toast(msg("folderDeleted"));
}
function clearFolderDropMarks(){
  document.querySelectorAll(".clip-nav.insert-before,.clip-nav.insert-after,.clip-nav[data-state='drop-target']")
    .forEach(n=>{ n.classList.remove("insert-before","insert-after"); n.removeAttribute("data-state"); });
}
function reorderFolder(dragId, targetFid, after){
  const f = state.folders.find(x=>x.id===dragId);
  if(!f) return;
  const cat = f.cat;
  const list = state.folders.filter(x=> x.cat===cat && x.id!==dragId && !x.deleted)
    .sort((a,b)=> ((a.pos ?? 1e9)-(b.pos ?? 1e9)) || (a.id<b.id?-1:a.id>b.id?1:0));
  let idx = list.length;
  if(targetFid){ const i = list.findIndex(x=>x.id===targetFid); if(i>=0) idx = after ? i+1 : i; }
  list.splice(idx, 0, f);
  list.forEach((x,i)=>{ if(x.pos !== i){ x.pos = i; touch(x); } else { x.pos = i; } });
  save(); renderSidebar();
}
function reorderCats(dragCat, targetCat, after){
  let seq = orderedCats().filter(c=>c!==dragCat);
  let i = seq.indexOf(targetCat);
  if(i < 0) i = seq.length; else i = after ? i+1 : i;
  seq.splice(i, 0, dragCat);
  state.catOrder = { seq, u: nextU() };
  save(); render();
}
function reorderFavFolder(dragId, targetFid, after){
  const f = (state.favFolders||[]).find(x=>x.id===dragId);
  if(!f) return;
  const list = state.favFolders.filter(x=> x.id!==dragId && !x.deleted)
    .sort((a,b)=> ((a.pos ?? 1e9)-(b.pos ?? 1e9)) || (a.id<b.id?-1:a.id>b.id?1:0));
  let idx = list.length;
  if(targetFid){ const i = list.findIndex(x=>x.id===targetFid); if(i>=0) idx = after ? i+1 : i; }
  list.splice(idx, 0, f);
  list.forEach((x,i)=>{ if(x.pos !== i){ x.pos = i; touch(x); } else { x.pos = i; } });
  save(); renderSidebar();
}

/* ============================================================
   사이드바 (ISSUE-003 최종 규격)
     1) 상단 기본 탐색 : 홈 · 보관함 · 안 읽음 · 자주 가는 곳(조건부)
     2) 스크롤 폴더 영역: 즐겨찾기 / 유튜브 / 웹페이지 + 미분류·하위 폴더·새 폴더
     3) 하단 고정      : 휴지통 · 설정
   ============================================================ */
function navHtml(o){
  const cls = ["clip-nav"];
  if(o.active) cls.push("is-active");
  if(o.sub) cls.push("is-sub");
  if(o.extra) cls.push(o.extra);
  const drop = o.drop ? ` data-drop="1" data-cat="${o.cat||""}" data-target="${o.target||""}"` : "";
  return `<div class="${cls.join(" ")}" role="button" tabindex="0" data-fid="${o.fid ?? ""}"${o.route?` data-route="${o.route}"`:""}${drop}${o.active?` aria-current="page"`:""}>
    ${o.toggle ? `<button type="button" class="clip-nav-toggle" data-toggle="${o.toggle}" aria-label="${htmlMsg("toggleNamedFolder", o.label)}" aria-expanded="${o.expanded?"true":"false"}">${IC.chevron()}</button>` : ""}
    ${o.icon || ""}
    ${o.swatch !== undefined ? `<span class="clip-swatch${o.swatch?"":" is-empty"}"${o.swatch?` style="background:${o.swatch}"`:""}></span>` : ""}
    <span class="clip-nav-label">${escapeHtml(o.label)}</span>
    ${o.mark ? `<span class="clip-nav-mark">${escapeHtml(o.mark)}</span>` : ""}
    ${o.menu ? `<span class="clip-folder-actions">
        <button type="button" class="clip-folder-action" data-editfolder="${escapeHtml(o.fid)}" tabindex="-1" aria-label="${htmlMsg("renameNamedFolder", o.label)}" title="${htmlMsg("rename")}">${IC.pencil()}</button>
        <button type="button" class="clip-folder-action is-delete" data-delfolder="${escapeHtml(o.fid)}" tabindex="-1" aria-label="${htmlMsg("deleteNamed", o.label)}" title="${htmlMsg("delete")}">${IC.trash()}</button>
      </span>` : ""}
    ${o.count !== undefined ? `<span class="clip-count clip-num">${uiNumber.format(o.count)}</span>` : ""}
    ${o.menu ? `<button type="button" class="clip-nav-more-btn" data-foldermenu="${escapeHtml(o.fid)}" aria-haspopup="menu" aria-expanded="false" aria-label="${htmlMsg("namedMenu", o.label)}">${IC.more()}</button>` : ""}
  </div>`;
}

function renderSidebar(){
  const previousScroll=$("sideDrawer")?.scrollTop||0;
  const prevChip=document.querySelector(".clip-chipbar")?.scrollLeft||0;
  const el = $("sidebar");
  const act = activeItems();
  const trashN = trashedItems().length;
  const favs = act.filter(it=>it.fav);
  const freqN = act.filter(isFrequent).length;
  const unreadN = act.filter(isUnread).length;
  const on = fid => view==="library" && activeFolder===fid;
  const liveFav = liveFavFolders(), liveFavIds = new Set(liveFav.map(f=>f.id));

  // v1.28: 한 단계 레일 — 모아보기 / 즐겨찾기 폴더 / 폴더 / 휴지통. 카테고리 트리 대신 본문에서 웹·영상 분리.
  const smart =
    navHtml({ fid:"", label:msg("all"), swatch:"var(--clip-text)", count:act.length, active:view==="library" && activeFolder===null && !tagFilter, extra:"is-round" }) +
    navHtml({ fid:"__fav__", label:msg("favorites"), icon:IC.star(true), count:favs.length, active:on("__fav__"), drop:true, cat:"__favcat__", target:"__fav__", extra:"is-fav" }) +
    navHtml({ fid:"__unread__", label:msg("unread"), swatch:"var(--clip-orange)", count:unreadN, active:on("__unread__"), extra:"is-round" }) +
    (freqN ? navHtml({ fid:"__frequent__", label:msg("frequent"), icon:IC.trend(), count:freqN, active:on("__frequent__") }) : "");
  const favRows = liveFav.map(f=> navHtml({
      fid:f.id, label:f.name, swatch:f.color||"", count:favs.filter(it=>it.favFolder===f.id).length,
      menu:true, active:on(f.id), drop:true, cat:"__favcat__", target:f.id, extra:"is-round" })).join("") +
    navHtml({ fid:"__fav_unsorted__", label:msg("unfiled"), swatch:"", count:favs.filter(it=>!it.favFolder || !liveFavIds.has(it.favFolder)).length,
      active:on("__fav_unsorted__"), drop:true, cat:"__favcat__", target:"__fav_unsorted__", extra:"is-round" });
  // v1.28.1: 폴더 행마다 붙던 '웹/영상' 표지 대신 종류별 그룹으로 분리.
  const folderRowsOf = cat=>{
    const its = act.filter(it=>it.kind===cat), live = liveFolders(cat), ids = new Set(live.map(f=>f.id));
    return live.map(f=> navHtml({ fid:f.id, label:f.name, swatch:f.color||"", count:its.filter(it=>it.folderId===f.id).length,
        menu:true, active:on(f.id), drop:true, cat, target:f.id })).join("") +
      navHtml({ fid:`__${cat}_unsorted__`, label:msg("unfiled"), swatch:"", count:its.filter(it=>!it.folderId || !ids.has(it.folderId)).length,
        active:on(`__${cat}_unsorted__`), drop:true, cat, target:"__null__" });
  };
  const catGroupLabel = cat => cat==="web" ? msg("websiteFolders") : msg("videoFolders");
  const group = (label, body, add, key) => `<div class="clip-rail-group"${key?` data-group="${key}"`:""}><div class="clip-rail-label"><span>${label}</span>${add||""}</div>${body}</div>`;

  el.innerHTML = `
    <div class="clip-rail" id="sideDrawer" aria-label="${htmlMsg("libraryFolders")}">
      ${group(msg("smartFolders"), smart)}
      ${group(msg("favoriteFolders"), favRows, `<button type="button" class="clip-rail-add" data-addfav="1" aria-label="${htmlMsg("addFavoriteFolder")}" title="${htmlMsg("addFavoriteFolder")}">${IC.plus()}</button>`)}
      ${orderedCats().map(cat=> group(catGroupLabel(cat), folderRowsOf(cat), `<button type="button" class="clip-rail-add" data-addcat="${cat}" aria-label="${htmlMsg(cat==="web"?"addWebsiteFolder":"addVideoFolder")}" title="${htmlMsg(cat==="web"?"addWebsiteFolder":"addVideoFolder")}">${IC.plus()}</button>`, cat)).join("")}
      <div class="clip-rail-bottom">${navHtml({fid:"__trash__",label:msg("trash"),icon:IC.trash(),count:trashN,extra:"is-trash",active:on("__trash__"),drop:true,cat:"",target:"__trash__"})}<div class="clip-nav" role="button" tabindex="0" data-open-settings="1">${IC.settings()}<span class="clip-nav-label">${htmlMsg("settings")}</span></div></div>
    </div>
    <div class="clip-chipbar" role="navigation" aria-label="${htmlMsg("folderShortcuts")}"></div>`;

  // 모바일: 같은 목록을 가로 칩으로 — 한 번 눌러 이동
  const bar = el.querySelector(".clip-chipbar");
  let lastGroup = null;
  el.querySelectorAll(".clip-rail .clip-nav[data-fid]").forEach(node=>{
    const fid = node.dataset.fid;
    const g = node.closest(".clip-rail-group")?.dataset.group || null;
    if(g && g!==lastGroup){ const sep=document.createElement("span"); sep.className="clip-chip-sep"; sep.textContent=g==="web"?msg("web"):msg("videos"); bar.appendChild(sep); }
    lastGroup = g;
    const b = document.createElement("button");
    b.type = "button"; b.dataset.chip = fid;
    const lead = node.querySelector(".clip-swatch, .clip-icon");
    b.innerHTML = (lead ? lead.outerHTML : "") + `<span>${escapeHtml(node.querySelector(".clip-nav-label")?.textContent||"")}</span>` +
      (node.querySelector(".clip-nav-mark") ? `<small>${escapeHtml(node.querySelector(".clip-nav-mark").textContent)}</small>` : "") +
      (node.querySelector(".clip-count") ? `<small>${escapeHtml(node.querySelector(".clip-count").textContent)}</small>` : "");
    if(node.classList.contains("is-active")) b.setAttribute("aria-current","page");
    if(node.classList.contains("is-fav")) b.classList.add("is-fav");
    b.onclick = ()=> navigateLibrary(fid===""?null:fid);
    bar.appendChild(b);
  });
  const settingsChip = document.createElement("button");
  settingsChip.type = "button"; settingsChip.innerHTML = IC.settings()+`<span>${htmlMsg("settings")}</span>`; settingsChip.onclick = openSettings;
  bar.appendChild(settingsChip);
  bar.scrollLeft = prevChip;
  const activeChip = bar.querySelector('[aria-current="page"]');
  if(activeChip && (activeChip.offsetLeft < bar.scrollLeft || activeChip.offsetLeft + activeChip.offsetWidth > bar.scrollLeft + bar.clientWidth)) bar.scrollLeft = Math.max(0, activeChip.offsetLeft - 16);

  bindSidebar(el);
  $("sideDrawer").scrollTop=previousScroll;
}

function bindSidebar(el){
  el.querySelectorAll(".clip-nav").forEach(node=>{
    const fid = node.getAttribute("data-fid");
    const realFolder = state.folders.find(x=>x.id===fid && !x.deleted);
    const favFolder = (state.favFolders||[]).find(x=>x.id===fid && !x.deleted);
    const isCatHead = node.classList.contains("is-cat-head");

    const activate = (e)=>{
      if(e.target.closest(".clip-nav-toggle") || e.target.closest(".clip-nav-more-btn")) return;
      if(e.target.closest(".clip-folder-actions") || e.target.closest(".clip-rename")) return;
      if(node.dataset.drawer){ toggleDrawer(); return; }
      if(node.dataset.openSettings){ closeDrawer(); openSettings(); return; }
      if(node.dataset.route === "home"){ goHome(); return; }
      navigateLibrary(fid===""?null:fid);
      const next=Array.from($("sidebar").querySelectorAll("[data-fid]")).find(n=>n.dataset.fid===(fid||""));
      if(next && next.getClientRects().length)next.focus({preventScroll:true});
    };
    node.addEventListener("click", activate);
    node.addEventListener("keydown", e=>{ if(e.key==="Enter" || e.key===" "){ e.preventDefault(); activate(e); } });

    // chevron 은 접기/펼치기만 담당
    const tog = node.querySelector(".clip-nav-toggle");
    if(tog) tog.addEventListener("click", e=>{ e.stopPropagation(); closeMenu(); toggleCollapse(tog.dataset.toggle); });

    // 761px 이상 — 행 hover / focus-within 에서만 보이는 연필·휴지통
    const editBtn = node.querySelector("[data-editfolder]");
    const delBtn  = node.querySelector("[data-delfolder]");
    if(editBtn) editBtn.addEventListener("click", e=>{ e.stopPropagation(); closeMenu(); beginRename(node, fid); });
    if(delBtn)  delBtn.addEventListener("click", e=>{ e.stopPropagation(); closeMenu(); confirmDeleteFolder(fid); });

    // 760px 이하 — … 메뉴 유지
    const moreBtn = node.querySelector(".clip-nav-more-btn");
    if(moreBtn){
      moreBtn.addEventListener("click", e=>{
        e.stopPropagation();
        openMenu(moreBtn, [
          { label:msg("rename"), icon:IC.pencil(), onClick: ()=> beginRename(node, fid) },
          { label:msg("delete"), icon:IC.trash(), danger:true, onClick: ()=> confirmDeleteFolder(fid) }
        ]);
      });
    }

    if(realFolder || favFolder){
      node.setAttribute("draggable","true");
      node.addEventListener("dragstart", e=>{
        e.stopPropagation();
        dragFolderCat = realFolder ? realFolder.cat : "__favcat__";
        e.dataTransfer.setData("application/x-clip-folder", fid);
        e.dataTransfer.setData("text/plain", "clipfolder:"+fid);
        e.dataTransfer.effectAllowed = "move";
        node.setAttribute("data-state","dragging");
      });
      node.addEventListener("dragend", ()=>{ dragFolderCat = null; node.removeAttribute("data-state"); clearFolderDropMarks(); });
    }
    if(isCatHead){
      node.setAttribute("draggable","true");
      node.addEventListener("dragstart", e=>{
        e.stopPropagation();
        e.dataTransfer.setData("application/x-clip-cat", node.dataset.cat);
        e.dataTransfer.setData("text/plain", "clipcat:"+node.dataset.cat);
        e.dataTransfer.effectAllowed = "move";
        node.setAttribute("data-state","dragging");
      });
      node.addEventListener("dragend", ()=>{ node.removeAttribute("data-state"); clearFolderDropMarks(); });
    }

    if(node.dataset.drop){
      node.addEventListener("dragover", e=>{
        e.preventDefault();
        if(e.dataTransfer.types.includes("application/x-clip-cat")){
          if(isCatHead){
            const rect = node.getBoundingClientRect();
            const after = (e.clientY - rect.top) > rect.height/2;
            node.classList.remove("insert-before","insert-after");
            node.classList.add(after ? "insert-after" : "insert-before");
          }
          return;
        }
        if(e.dataTransfer.types.includes("application/x-clip-folder")){
          if(dragFolderCat && node.dataset.cat !== dragFolderCat){ e.dataTransfer.dropEffect = "none"; return; }
          if(realFolder || favFolder){
            const rect = node.getBoundingClientRect();
            const after = (e.clientY - rect.top) > rect.height/2;
            node.classList.remove("insert-before","insert-after");
            node.classList.add(after ? "insert-after" : "insert-before");
          } else if(node.dataset.cat){ node.setAttribute("data-state","drop-target"); }
          return;
        }
        node.setAttribute("data-state","drop-target");
      });
      node.addEventListener("dragleave", ()=>{ node.removeAttribute("data-state"); node.classList.remove("insert-before","insert-after"); });
      node.addEventListener("drop", e=>{
        e.preventDefault();
        const catId = e.dataTransfer.getData("application/x-clip-cat");
        node.classList.remove("insert-before","insert-after"); node.removeAttribute("data-state");
        if(catId){
          if(isCatHead && node.dataset.cat && node.dataset.cat !== catId){
            const rect = node.getBoundingClientRect();
            reorderCats(catId, node.dataset.cat, (e.clientY - rect.top) > rect.height/2);
          }
          return;
        }
        const folderId = e.dataTransfer.getData("application/x-clip-folder");
        if(folderId){
          const dragReg = state.folders.find(x=>x.id===folderId);
          const dragFav = (state.favFolders||[]).find(x=>x.id===folderId);
          const dragCat = dragReg ? dragReg.cat : (dragFav ? "__favcat__" : null);
          const targetCat = node.dataset.cat;
          if(folderId === fid || !dragCat || !targetCat || dragCat !== targetCat) return;
          let targetFid = null, after = false;
          if(realFolder || favFolder){
            const rect = node.getBoundingClientRect();
            after = (e.clientY - rect.top) > rect.height/2;
            targetFid = (realFolder || favFolder).id;
          }
          if(dragReg) reorderFolder(folderId, targetFid, after);
          else reorderFavFolder(folderId, targetFid, after);
          return;
        }
        const itemId = e.dataTransfer.getData("text/plain");
        if(!itemId || itemId.startsWith("clipfolder:") || itemId.startsWith("clipcat:")) return;
        if(!state.items.find(i=>i.id===itemId)) return;
        const multi = selectMode && selected.size>0;
        dropItemsTo(multi ? [...selected] : [itemId], node.dataset.target, node.dataset.cat, multi);
      });
    }

  });
  el.querySelectorAll("[data-addcat]").forEach(b=> b.onclick=(e)=>{ e.stopPropagation(); addFolder(b.dataset.addcat); });
  el.querySelectorAll("[data-addfav]").forEach(b=> b.onclick=(e)=>{ e.stopPropagation(); addFavFolder(); });
  el.querySelectorAll("[data-drawer-close]").forEach(b=> b.onclick=(e)=>{ e.stopPropagation(); closeDrawer(); });
}

/* 모바일 드로어 */
function drawerOpen(){ const d = $("sideDrawer"); return !!(d && d.classList.contains("is-open")); }
function toggleDrawer(){ drawerOpen() ? closeDrawer() : showDrawer(); }
function showDrawer(){
  const d=$("sideDrawer"); if(d) d.classList.add("is-open");
  const t=$("folderToggle"); if(t) t.setAttribute("aria-expanded","true");
}
function closeDrawer(){
  if(pinnedLibrarySidebar()){showDrawer();return;}
  const d=$("sideDrawer"); if(d) d.classList.remove("is-open");
  const t=$("folderToggle"); if(t) t.setAttribute("aria-expanded","false");
}
window.matchMedia("(min-width: 761px)").addEventListener("change",()=>{if(view==="library")renderSidebar();else renderFavShelf();});
$("drawerBackdrop").addEventListener("click", closeDrawer);
document.addEventListener("keydown", e=>{
  if(e.key !== "Escape") return;
  if(_menuAnchor){ closeMenu(); return; }
  if(!$("capture").hidden){ hideCapture(); return; }
  if($("settingsModal").classList.contains("is-open") && !$("confirmModal").classList.contains("is-open")){ closeSettings(); return; }
  if(selectMode && !document.querySelector(".clip-modal-backdrop.is-open")){ exitSelect(); return; }
  if(drawerOpen()) closeDrawer();
});

/* ============================================================
   태그 필터 바
   ============================================================ */
let tagBarExpanded = false;
const TAG_BAR_TOP = 6;
function getTagClicks(){ try{ return JSON.parse(localStorage.getItem("clip-tagclicks")||"{}") || {}; }catch(e){ return {}; } }
function bumpTagClick(tag){ try{ const m=getTagClicks(); m[tag]=(m[tag]||0)+1; localStorage.setItem("clip-tagclicks", JSON.stringify(m)); }catch(e){} }
function renderTagBar(){
  const bar = $("tagBar"); if(!bar) return;
  const tags = view==="library"?[...new Set(scopedItems().flatMap(it=>Array.isArray(it.tags)?it.tags:[]))]:allTags();
  if(!tags.length){ bar.hidden = true; tagBarExpanded = false; return; }
  bar.hidden = false;
  const clicks = getTagClicks();
  const ranked = tags.slice().sort((a,b)=> (clicks[b]||0)-(clicks[a]||0) || a.localeCompare(b,UI_LOCALE));
  const shown = tagBarExpanded ? ranked : ranked.slice(0, TAG_BAR_TOP);
  bar.innerHTML =
    `<button type="button" class="clip-filter${tagFilter?"":" is-active"}" data-tag="" aria-pressed="${tagFilter?"false":"true"}"><span>${htmlMsg("all")}</span></button>` +
    shown.map(t=>`<button type="button" class="clip-filter${tagFilter===t?" is-active":""}" data-tag="${escapeHtml(t)}" aria-pressed="${tagFilter===t}" title="${escapeHtml(t)}"><span>#${escapeHtml(t)}</span></button>`).join("") +
    (ranked.length > TAG_BAR_TOP ? `<button type="button" class="clip-filter-more" id="tagMore">${tagBarExpanded?msg("collapse"):msg("moreTags", ranked.length-TAG_BAR_TOP)}</button>` : "");
  bar.querySelectorAll("[data-tag]").forEach(b=> b.onclick=()=>{
    const t = b.dataset.tag;
    setTagFilter(!t ? null : (tagFilter===t ? null : t));
  });
  const more = $("tagMore");
  if(more) more.onclick = ()=>{ tagBarExpanded = !tagBarExpanded; renderTagBar(); };
}

/* ============================================================
   카드
   ============================================================ */
function itemUrl(it){ return it.kind==="yt" ? watchUrl(it.id) : it.url; }
function itemDomain(it){ return it.kind==="yt" ? "youtube.com" : hostOf(it.url); }
function kindLabel(it){ return it.kind==="web" ? msg("webPage") : "YouTube"; }

function thumbHtml(it){
  const domain = itemDomain(it);
  const url = itemUrl(it);
  let imgTag = "", stateAttr = "none";
  if(it.kind === "yt"){
    imgTag = `<img class="clip-thumb-img" data-vid="${escapeHtml(it.id)}" data-step="0" src="https://i.ytimg.com/vi/${encodeURIComponent(it.id)}/hqdefault.jpg" alt="" loading="lazy" decoding="async">`;
    stateAttr = "ok";
  } else if(it.thumb){
    imgTag = `<img class="clip-thumb-img" src="${escapeHtml(it.thumb)}" alt="" loading="lazy" decoding="async">`;
    stateAttr = "ok";
  }
  const tone = Array.from(domain).reduce((sum,c)=>sum+c.charCodeAt(0),0)%4;
  const initials = domain.replace(/^www\./, "").split(".")[0].slice(0,2).toUpperCase() || "CL";
  return `<div class="clip-card-thumb" data-thumb="${stateAttr}" data-kind="${it.kind}" data-tone="${tone}">
      ${imgTag}
      <div class="clip-thumb-fallback">
        <img class="clip-favi" src="${favicon(domain)}" alt="" loading="lazy" decoding="async">
        <span class="clip-fallback-icon" hidden>${it.kind==="yt"?IC.video():IC.link()}</span>
        <span class="clip-fallback-initial" aria-hidden="true">${escapeHtml(initials)}</span>
        <span class="clip-fallback-domain">${escapeHtml(domain.length>26 ? domain.slice(0,24)+"…" : domain)}</span>
      </div>
      <a class="clip-open" href="${escapeHtml(url)}" target="_blank" rel="noopener" aria-label="${htmlMsg("openNamed", it.title||domain)}">${it.kind==="yt"?IC.play():IC.open()}</a>
      ${(selectMode || view==="library") ? `<button type="button" class="clip-sel" data-sel="${escapeHtml(it.id)}" aria-label="${htmlMsg("select")}" aria-pressed="${selected.has(it.id)}">${selected.has(it.id)?IC.check():""}</button>` : ""}
    </div>`;
}

function tagsHtml(it, max){
  const tags = Array.isArray(it.tags) ? it.tags : [];
  const shown = tags.slice(0, max);
  const rest = tags.length - shown.length;
  return shown.map(t=>`<button type="button" class="clip-tag${tagFilter===t?" is-active":""}" data-tag="${escapeHtml(t)}" title="${escapeHtml(t)}"><span>#${escapeHtml(t)}</span></button>`).join("")
    + (rest>0 ? `<span class="clip-tag-overflow">+${rest}</span>` : "");
}

/* 카드 조작부 (ISSUE-008)
   데스크톱: 편집 24x24 + 삭제 24x24
   760px 이하: … 하나로 합침 (메뉴 행 44px 이상) */
function cardActions(id){
  const it = state.items.find(x=>x.id===id);
  return `<span class="clip-card-actions">
    <button type="button" class="clip-fav is-favorite" data-fav="${escapeHtml(id)}" aria-pressed="${!!(it&&it.fav)}" aria-label="${htmlMsg(it&&it.fav?"removeFavorite":"addFavorite")}">${IC.star(!!(it&&it.fav))}</button>
    <span class="clip-action-pair">
      <button type="button" class="clip-action-edit" data-info="${escapeHtml(id)}" aria-label="${htmlMsg("editItemDetails")}" title="${htmlMsg("edit")}">${IC.pencil()}</button>
      <button type="button" class="clip-action-del" data-trash="${escapeHtml(id)}" aria-label="${htmlMsg("moveToTrash")}" title="${htmlMsg("moveToTrash")}">${IC.trash()}</button>
    </span>
    <button type="button" class="clip-action-menu" data-cardmenu="${escapeHtml(id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${htmlMsg("itemMenu")}">${IC.more()}</button>
  </span>`;
}
function trashActions(id){
  return `<span class="clip-card-actions">
    <span class="clip-action-pair">
      <button type="button" class="clip-action-edit" data-restore="${escapeHtml(id)}" aria-label="${htmlMsg("restore")}" title="${htmlMsg("restore")}">${IC.restore()}</button>
      <button type="button" class="clip-action-del" data-purge="${escapeHtml(id)}" aria-label="${htmlMsg("deleteForever")}" title="${htmlMsg("deleteForever")}">${IC.trash()}</button>
    </span>
    <button type="button" class="clip-action-menu" data-trashmenu="${escapeHtml(id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${htmlMsg("itemMenu")}">${IC.more()}</button>
  </span>`;
}

function itemFolderPath(it){
  const favScope=activeFolder==="__fav__"||activeFolder==="__fav_unsorted__"||liveFavFolders().some(f=>f.id===activeFolder);
  if(favScope && it.fav)return msg("favoritePath")+(liveFavFolders().find(f=>f.id===it.favFolder)?.name||msg("unfiled"));
  return catLabel(it.kind)+" / "+(liveFolders(it.kind).find(f=>f.id===it.folderId)?.name||msg("unfiled"));
}
function cardHtml(it){
  const isSel = selected.has(it.id);
  const canDrag = !selectMode || isSel;
  const maxTags = viewMode === "list" ? 3 : 2;
  return `<article class="clip-card${isSel?" is-selected":""}" data-id="${escapeHtml(it.id)}" draggable="${canDrag}" tabindex="0">
    ${thumbHtml(it)}
    <div class="clip-card-body">
      <div class="clip-card-source">${it.kind==="yt"?IC.video():IC.globe()}<span>${escapeHtml(itemDomain(it))}</span>${isUnread(it)?`<span class="clip-unread-label">${htmlMsg("unread")}</span>`:""}</div>
      <a class="clip-card-title clip-title-link" href="${escapeHtml(itemUrl(it))}" target="_blank" rel="noopener" title="${escapeHtml(it.title||"")}">${escapeHtml(it.title||itemDomain(it))}</a>
      <p class="clip-note" title="${escapeHtml(it.note||"")}">${escapeHtml(it.note||"")}</p>
      <div class="clip-card-tags"${(!it.tags||!it.tags.length)?` data-state="empty"`:""}>${tagsHtml(it, maxTags)}</div>
      <div class="clip-card-meta">
        <span class="clip-kind">${it.kind==="yt"?IC.video():IC.globe()}${kindLabel(it)}</span>
        ${view==="library"?`<span class="clip-card-location" title="${escapeHtml(itemFolderPath(it))}">${escapeHtml(itemFolderPath(it))}</span>`:""}
        <span class="clip-ago">${it.addedAt ? timeAgo(it.addedAt) : ""}</span>
        ${cardActions(it.id)}
      </div>
    </div>
  </article>`;
}

function cardHtmlTrash(it){
  return `<article class="clip-card" data-id="${escapeHtml(it.id)}">
    <div class="clip-card-thumb" data-thumb="none">
      <div class="clip-thumb-fallback">
        <span class="clip-fallback-icon">${IC.trash()}</span>
        <span>${escapeHtml(itemDomain(it))}</span>
      </div>
    </div>
    <div class="clip-card-body">
      <p class="clip-card-title" title="${escapeHtml(it.title||"")}">${escapeHtml(it.title||"")}</p>
      <p class="clip-note">${htmlMsg("trashDaysLeft", daysLeft(it))}</p>
      <div class="clip-card-tags" data-state="empty"></div>
      <div class="clip-card-meta">
        <span class="clip-kind">${kindLabel(it)}</span>
        <span class="clip-ago">${htmlMsg("deleted")}</span>
        ${trashActions(it.id)}
      </div>
    </div>
  </article>`;
}

function gridHtml(items, renderer){
  return `<div class="clip-card-grid${viewMode==="list"?" is-list":""}">${items.map(renderer||cardHtml).join("")}</div>`;
}
function emptyHtml(title, msg, reason){
  return `<div class="clip-empty" data-state="empty"${reason?` data-empty-reason="${reason}"`:""}><b>${escapeHtml(title)}</b>${escapeHtml(msg||"")}</div>`;
}

// UX_ANCHORS: type separation is the default, including inside favorite folders.
function typeSectionsHtml(items, home=false){
  return (home?["web","yt"]:orderedCats()).map(cat=>{
    const pool=items.filter(it=>it.kind===cat);if(!pool.length)return "";
    const title=cat==="web"?msg("websites"):msg("savedYouTubeVideos");
    return `<section class="clip-type-section" data-item-kind="${cat}" aria-label="${title}"><div class="clip-section-head">${catIcon(cat)}<h3>${title}</h3><span class="clip-count clip-num">${uiNumber.format(pool.length)}</span>${home?`<button type="button" class="clip-type-more" data-type-more="${cat}">${htmlMsg("viewAll")}</button>`:""}</div>${gridHtml(pool)}</section>`;
  }).join("");
}
function groupHtml(gid, gcat, name, color, dashed, items){
  return `<section class="clip-group" data-gfid="${escapeHtml(gid)}" data-gcat="${escapeHtml(gcat)}">
    <div class="clip-group-head">
      <span class="clip-swatch${dashed?" is-empty":""}"${dashed?"":` style="background:${color||"var(--clip-text-muted)"}"`}></span>
      <h4>${escapeHtml(name)}</h4>
      <span class="clip-count clip-num">${uiNumber.format(items.length)}</span>
    </div>
    ${gcat==="__favcat__"?typeSectionsHtml(items):gridHtml(items)}
  </section>`;
}
function categoryGroups(cat, pool){
  const its = pool.filter(it=>it.kind===cat);
  const live = liveFolders(cat);
  const liveIds = new Set(live.map(f=>f.id));
  let html = "";
  const uns = its.filter(it=>!it.folderId || !liveIds.has(it.folderId));
  if(uns.length) html += groupHtml(`__${cat}_unsorted__`, cat, msg("unfiled"), null, true, uns);
  live.forEach(f=>{
    const fi = its.filter(it=>it.folderId===f.id);
    if(fi.length) html += groupHtml(f.id, cat, f.name, f.color, false, fi);
  });
  return html;
}
function catSectionsHtml(pool){
  let html = "";
  orderedCats().forEach(cat=>{
    const its = pool.filter(it=>it.kind===cat);
    if(!its.length) return;
    html += `<div class="clip-section">
      <div class="clip-section-head">${catIcon(cat)}${catLabel(cat)}<span class="clip-count clip-num">${uiNumber.format(its.length)}</span></div>
      ${categoryGroups(cat, pool)}</div>`;
  });
  return html;
}
function favSectionsHtml(pool){
  const favs = pool.filter(it=>it.fav);
  const live = liveFavFolders();
  const liveIds = new Set(live.map(f=>f.id));
  let html = "";
  const uns = favs.filter(it=>!it.favFolder || !liveIds.has(it.favFolder));
  if(uns.length) html += groupHtml("__fav_unsorted__", "__favcat__", msg("unfiled"), null, true, uns);
  live.forEach(f=>{
    const fi = favs.filter(it=>it.favFolder===f.id);
    if(fi.length) html += groupHtml(f.id, "__favcat__", f.name, f.color, false, fi);
  });
  return html;
}

/* ============================================================
   보관함 렌더
   ============================================================ */
function scopedItems(){
  if(view!=="library" || activeFolder===null)return activeItems();
  if(activeFolder==="__trash__")return trashedItems();
  const pool=activeItems();
  if(activeFolder==="__fav__")return pool.filter(it=>it.fav);
  if(activeFolder==="__fav_unsorted__")return pool.filter(it=>it.fav&&!liveFavFolders().some(f=>f.id===it.favFolder));
  if(liveFavFolders().some(f=>f.id===activeFolder))return pool.filter(it=>it.fav&&it.favFolder===activeFolder);
  if(activeFolder==="__unread__")return pool.filter(isUnread);
  if(activeFolder==="__frequent__")return pool.filter(isFrequent).sort((a,b)=>(b.opens||0)-(a.opens||0)||(b.lastOpen||0)-(a.lastOpen||0)).slice(0,40);
  if(activeFolder==="__web__"||activeFolder==="__yt__")return pool.filter(it=>it.kind===(activeFolder==="__web__"?"web":"yt"));
  if(activeFolder==="__web_unsorted__"||activeFolder==="__yt_unsorted__"){const cat=activeFolder==="__web_unsorted__"?"web":"yt";return pool.filter(it=>it.kind===cat&&!liveFolders(cat).some(f=>f.id===it.folderId));}
  return pool.filter(it=>it.folderId===activeFolder);
}
function scopeLabel(){
  const labels={__fav__:msg("favorites"),__fav_unsorted__:msg("unfiledFavoritePath"),__web__:msg("websites"),__yt__:msg("youtubeVideos"),__web_unsorted__:msg("unfiledWebsitePath"),__yt_unsorted__:msg("unfiledVideoPath"),__unread__:msg("unread"),__frequent__:msg("frequent"),__trash__:msg("trash")};
  if(!activeFolder)return msg("all");if(labels[activeFolder])return labels[activeFolder];
  const fav=liveFavFolders().find(f=>f.id===activeFolder);if(fav)return msg("favoritePath")+fav.name;
  const f=findFolder(activeFolder);return f?catLabel(f.cat)+" / "+f.name:msg("all");
}
function setHeader(title, count, sub){
  $("libraryBreadcrumb").textContent=msg("libraryPath")+scopeLabel();
  $("searchInput").placeholder=view==="library"?msg("searchInScope", scopeLabel()):msg("search");
  $("searchInput").setAttribute("aria-label",$("searchInput").placeholder);
  $("libraryTitle").textContent = title;
  const lc = $("libraryCount"); if(lc) lc.textContent = count ? msg("itemCount", count) : "";
  $("listTitle").textContent = title;
  $("listCount").textContent = count ? msg("itemCount", count) : "";
  $("librarySub").textContent = sub || msg("libraryDescription");
}

function renderTrash(el){
  const items = trashedItems().filter(it=>matchesQuery(it,searchQuery.trim().toLowerCase())&&(!tagFilter||(it.tags||[]).includes(tagFilter))).filter(it=>kindFilter==="all" || it.kind===kindFilter).sort((a,b)=>b.deletedAt-a.deletedAt);
  setHeader(msg("trash"), items.length, msg("trashRetention"));
  if(!items.length){
    el.innerHTML = emptyHtml(msg("trashEmpty"),msg("trashEmptyHint"),"folder");
    return;
  }
  el.innerHTML = `<div class="clip-hint"><span>${htmlMsg("trashRetention")}</span><button type="button" class="clip-secondary is-danger" id="emptyTrashBtn">${htmlMsg("emptyTrash")}</button></div>`
    + gridHtml(items, cardHtmlTrash);
  el.querySelectorAll("[data-restore]").forEach(b=> b.onclick=()=>restoreItem(b.dataset.restore));
  el.querySelectorAll("[data-purge]").forEach(b=> b.onclick=()=>purgeItem(b.dataset.purge));
  el.querySelectorAll("[data-trashmenu]").forEach(b=> b.onclick=(e)=>{
    e.stopPropagation();
    const id = b.dataset.trashmenu;
    openMenu(b, [
      { label:msg("restore"), icon:IC.restore(), onClick: ()=> restoreItem(id) },
      { label:msg("deleteForever"), icon:IC.trash(), danger:true, onClick: ()=> purgeItem(id) }
    ]);
  });
  $("emptyTrashBtn").onclick = emptyTrash;
  bindThumbs(el);
}

function renderCards(){
  viewMode=view==="library"?libraryViewMode:homeViewMode;updateViewSeg();
  const el = $("cards");
  updateSelectBar();
  updateEditionChrome();
  $("editionEnd").hidden = true;
  const q = searchQuery.trim().toLowerCase();
  if(view==="library" && activeFolder==="__trash__"){renderTrash(el);bindCardEvents(el);return;}
  if(view === "home" && !q && !tagFilter){
    // v1.28: 홈의 웹/영상 목록은 즐겨찾기 선반(renderFavShelf)으로 옮기고 여기에는 최근 저장 5개만 둔다.
    const pool=activeItems().slice().sort((a,b)=>(b.addedAt||0)-(a.addedAt||0));
    setHeader(msg("recent"),pool.length,"");
    el.innerHTML=`<div class="clip-recent"><div class="clip-recent-head"><h2>${htmlMsg("recent")}</h2><button type="button" class="clip-type-more" id="recentAll">${htmlMsg("recentLibrary")}</button></div>${pool.length?pool.slice(0,5).map(recentRowHtml).join(""):emptyHtml(msg("recentEmpty"),msg("recentEmptyHint"),"folder")}</div>`;
    $("recentAll").onclick=()=>navigateLibrary(null);
    bindThumbs(el);
    el.querySelectorAll("[data-recent]").forEach(a=>a.addEventListener("click",()=>{const it=state.items.find(x=>x.id===a.dataset.recent);if(it){it.opens=(it.opens||0)+1;it.lastOpen=Date.now();touch(it);save();}}));
    return;
  }
  if(q){
    const matched = arrange(scopedItems().filter(it=>matchesQuery(it, q)&&(!tagFilter||(it.tags||[]).includes(tagFilter))));
    setHeader(msg("searchResults"), matched.length, msg("searchResultsFor", q));
    el.innerHTML = matched.length ? typeSectionsHtml(matched)
      : `<div class="clip-empty" data-state="empty" data-empty-reason="search"><b>${htmlMsg("searchEmpty")}</b>${htmlMsg("searchEmptyHint")}<div><button type="button" class="clip-secondary" id="clearSearchBtn">${htmlMsg("clearQuery")}</button></div></div>`;
    const cs = $("clearSearchBtn"); if(cs) cs.onclick = ()=>{ clearSearch(); renderCards(); };
    bindCardEvents(el);
    return;
  }

  if(tagFilter){
    const items = arrange(scopedItems().filter(it=> Array.isArray(it.tags) && it.tags.includes(tagFilter)));
    setHeader(`#${tagFilter}`, items.length, msg("filteredByTag"));
    el.innerHTML = items.length ? typeSectionsHtml(items) : emptyHtml(msg("tagEmpty"),"","folder");
    bindCardEvents(el);
    return;
  }

  if(activeFolder === "__trash__"){ renderTrash(el); bindCardEvents(el); return; }

  let title = msg("library"), count = 0, html = "", sub = "";
  if(activeFolder === null){
    const pool = arrange(activeItems());
    count = pool.length;
    html = pool.length ? typeSectionsHtml(pool) : emptyHtml(msg("libraryEmpty"),msg("libraryEmptyHint"),"folder");
  } else if(activeFolder === "__frequent__"){
    title = msg("frequent");
    sub = msg("frequentDescription", FREQ_MIN);
    const items = activeItems().filter(isFrequent).filter(it=>kindFilter==="all" || it.kind===kindFilter).sort((a,b)=> (b.opens||0)-(a.opens||0) || (b.lastOpen||0)-(a.lastOpen||0)).slice(0, 40);
    count = items.length;
    html = items.length ? typeSectionsHtml(items) : emptyHtml(msg("frequentEmpty"),msg("frequentEmptyHint", FREQ_MIN),"folder");
  } else if(activeFolder === "__unread__"){
    title = msg("unread");
    sub = msg("unreadDescription");
    const items = arrange(activeItems().filter(isUnread));
    count = items.length;
    html = items.length ? typeSectionsHtml(items) : emptyHtml(msg("unreadEmpty"),msg("unreadEmptyHint"),"folder");
  } else if(activeFolder === "__fav__"){
    title = msg("favorites");
    sub = msg("favoritesDescription");
    const pool = arrange(activeItems());
    const favs = pool.filter(it=>it.fav);
    count = favs.length;
    html = favs.length ? favSectionsHtml(pool) : emptyHtml(msg("favoritesEmpty"),msg("favoritesEmptyHint"),"folder");
  } else if(activeFolder === "__fav_unsorted__"){
    title = msg("unfiledFavoriteHeading");
    const items = arrange(activeItems().filter(it=>it.fav && !it.favFolder));
    count = items.length;
    html = items.length ? typeSectionsHtml(items) : emptyHtml(msg("folderEmpty"),msg("favoriteFolderEmptyHint"),"folder");
  } else if((state.favFolders||[]).some(f=>f.id===activeFolder && !f.deleted)){
    const f = state.favFolders.find(x=>x.id===activeFolder && !x.deleted);
    title = msg("favoriteHeading") + f.name;
    const items = arrange(activeItems().filter(it=>it.fav && it.favFolder===activeFolder));
    count = items.length;
    html = items.length ? typeSectionsHtml(items) : emptyHtml(msg("folderEmpty"),msg("folderEmptyHint"),"folder");
  } else if(activeFolder === "__yt__" || activeFolder === "__web__"){
    const cat = activeFolder === "__yt__" ? "yt" : "web";
    title = catLabel(cat);
    const pool = arrange(activeItems());
    count = pool.filter(it=>it.kind===cat).length;
    html = count ? gridHtml(pool.filter(it=>it.kind===cat)) : emptyHtml(msg("folderEmpty"),"","folder");
  } else if(activeFolder === "__yt_unsorted__" || activeFolder === "__web_unsorted__"){
    const cat = activeFolder.indexOf("yt") >= 0 ? "yt" : "web";
    title = catLabel(cat) + msg("unfiledHeadingSuffix");
    const items = arrange(activeItems().filter(it=>it.kind===cat && !it.folderId));
    count = items.length;
    html = items.length ? gridHtml(items) : emptyHtml(msg("folderEmpty"),"","folder");
  } else {
    const f = state.folders.find(x=>x.id===activeFolder && !x.deleted);
    title = f ? f.name : msg("folder");
    const items = arrange(activeItems().filter(it=>it.folderId===activeFolder));
    count = items.length;
    html = items.length ? gridHtml(items) : emptyHtml(msg("folderEmpty"),msg("folderEmptyHint"),"folder");
  }

  setHeader(title, count, sub);
  el.innerHTML = html;
  bindCardEvents(el);
}

/* ---------- 썸네일 ----------
   이미 실패한 이미지는 error 이벤트가 다시 오지 않으므로 바인딩 시점에도 한 번 검사한다. */
function failed(img){ return img.complete && img.naturalWidth === 0; }
function markThumbError(img){
  const t = img.closest("[data-thumb]");
  if(t) t.setAttribute("data-thumb","error");
}
function bindThumbs(el){
  el.querySelectorAll("img.clip-thumb-img[data-vid]").forEach(img=>{
    const onErr = ()=>{
      const steps = ["mqdefault","0"];
      let i = parseInt(img.dataset.step || "0", 10);
      if(i < steps.length){ img.dataset.step = i+1; img.src = `https://i.ytimg.com/vi/${encodeURIComponent(img.dataset.vid)}/${steps[i]}.jpg`; }
      else markThumbError(img);
    };
    img.addEventListener("error", onErr);
    if(failed(img)) onErr();
  });
  el.querySelectorAll("img.clip-thumb-img:not([data-vid])").forEach(img=>{
    const onErr = ()=> markThumbError(img);
    img.addEventListener("error", onErr);
    if(failed(img)) onErr();
  });
  el.querySelectorAll("img.clip-favi").forEach(img=>{
    const onErr = ()=>{
      img.hidden = true;
      const ico = img.parentElement && img.parentElement.querySelector(".clip-fallback-icon");
      if(ico) ico.hidden = false;
    };
    img.addEventListener("error", onErr);
    if(failed(img)) onErr();
  });
}

function bindCardEvents(el){
  el.querySelectorAll("[data-type-more]").forEach(b=>b.onclick=()=>{clearSearch();tagFilter=null;kindFilter="all";periodKey="all";$("periodSel").value="all";$("sortSel").value=sortKey;goLibrary(b.dataset.typeMore==="web"?"__web__":"__yt__");});
  bindThumbs(el);
  el.querySelectorAll("[data-trash]").forEach(b=> b.onclick=(e)=>{ e.stopPropagation(); trashItem(b.dataset.trash); });
  el.querySelectorAll("[data-fav]").forEach(b=> b.onclick=(e)=>{
    e.stopPropagation(); const id=b.dataset.fav; toggleFav(id);
    const next=document.querySelector('[data-fav="'+CSS.escape(id)+'"]');
    if(next) next.focus(); else $("searchInput").focus();
  });
  el.querySelectorAll("[data-info]").forEach(b=> b.onclick=(e)=>{ e.stopPropagation(); openItemEditor(b.dataset.info); });
  el.querySelectorAll("[data-cardmenu]").forEach(b=> b.onclick=(e)=>{
    e.stopPropagation();
    const id = b.dataset.cardmenu;
    const it=state.items.find(x=>x.id===id);
    openMenu(b, [
      ...(it && it.kind==="web"?[{label:isQuickPinned(id)?msg("unpinShortcut"):msg("pinShortcut"),icon:IC.clip(),onClick:()=>toggleQuickPin(id)}]:[]),
      { label:msg("editItemDetails"), icon:IC.pencil(), onClick: ()=> openItemEditor(id) },
      { label:msg("moveToTrash"), icon:IC.trash(), danger:true, onClick: ()=> trashItem(id) }
    ]);
  });
  el.querySelectorAll("[data-tag]").forEach(b=> b.onclick=(e)=>{ e.stopPropagation(); e.preventDefault(); const t=b.dataset.tag; setTagFilter(tagFilter===t? null : t); });
  el.querySelectorAll("[data-sel]").forEach(b=> b.onclick=(e)=>{ e.stopPropagation(); e.preventDefault(); toggleSelect(b.dataset.sel); });

  if(selectMode){
    el.querySelectorAll(".clip-card").forEach(card=>{
      card.addEventListener("click", e=>{
        if(e.target.closest(".clip-card-actions") || e.target.closest("[data-tag]") || e.target.closest("[data-sel]")) return;
        e.preventDefault(); toggleSelect(card.dataset.id);
      });
    });
  }

  el.querySelectorAll("[data-title]").forEach(t=>{
    t.addEventListener("keydown", e=>{
      if(e.key === "Enter"){ e.preventDefault(); t.blur(); }
      else if(e.key === "Escape"){ e.preventDefault(); const it=state.items.find(i=>i.id===t.dataset.title); if(it) t.textContent=it.title; t.blur(); }
    });
    t.addEventListener("blur", ()=>{
      t.removeAttribute("contenteditable");
      const it=state.items.find(i=>i.id===t.dataset.title);
      if(!it) return;
      const v=t.textContent.trim();
      if(v && v!==it.title){ it.title=v; it.titleEdited=true; touch(it); save(); } else { t.textContent=it.title; }
    });
  });

  el.querySelectorAll(".clip-card[draggable='true']").forEach(card=>{
    card.addEventListener("dragstart", e=>{ e.dataTransfer.setData("text/plain", card.dataset.id); card.setAttribute("data-state","dragging"); });
    card.addEventListener("dragend", ()=> card.removeAttribute("data-state"));
  });

  el.querySelectorAll(".clip-open, .clip-title-link").forEach(a=>{
    a.addEventListener("click", (e)=>{
      if(selectMode){ e.preventDefault(); return; }
      const card=a.closest(".clip-card");
      const it=card && state.items.find(x=>x.id===card.dataset.id);
      if(it){ it.opens=(it.opens||0)+1; it.lastOpen=Date.now(); touch(it); save(); }
    });
  });

  el.querySelectorAll(".clip-group[data-gfid]").forEach(g=>{
    g.addEventListener("dragover", e=>{ e.preventDefault(); g.setAttribute("data-state","drop-target"); });
    g.addEventListener("dragleave", e=>{ if(!g.contains(e.relatedTarget)) g.removeAttribute("data-state"); });
    g.addEventListener("drop", e=>{
      e.preventDefault(); g.removeAttribute("data-state");
      const id = e.dataTransfer.getData("text/plain");
      if(!id || id.startsWith("clipfolder:") || id.startsWith("clipcat:")) return;
      if(!state.items.find(i=>i.id===id)) return;
      const multi = selectMode && selected.size>0;
      const ids = multi ? [...selected] : [id];
      const gfid = g.dataset.gfid;
      const finish = (msg)=>{ save(); changed(); toast(msg); if(multi) exitSelect(); };
      if(g.dataset.gcat === "__favcat__"){
        ids.forEach(x=>{ const it=state.items.find(i=>i.id===x); if(it){ it.fav=true; it.favFolder = gfid==="__fav_unsorted__"?null:gfid; touch(it); } });
        finish(msg("favoritedCount", ids.length));
        return;
      }
      const targetFid = gfid.endsWith("_unsorted__") ? null : gfid;
      let moved=0, skipped=0;
      ids.forEach(x=>{ const it=state.items.find(i=>i.id===x); if(!it) return; if(it.kind!==g.dataset.gcat){ skipped++; return; } it.folderId=targetFid; touch(it); moved++; });
      if(moved) finish(msg("moveCountWithDetails", moved, skipped?msg("wrongTypeSkipped", skipped):""));
      else toast(msg("noMatchingCategoryItems"));
    });
  });
}

/* ============================================================
   홈
   ============================================================ */
function goHome(){
  view="home"; activeFolder=null; tagFilter=null; kindFilter="all";
  selectMode=false; selected.clear(); clearSearch(); closeDrawer();
  $("app").dataset.view="home"; history.replaceState(null,"","#home"); render();
}
function navigateLibrary(fid){
  tagFilter=null;kindFilter="all";selectMode=false;selected.clear();clearSearch();
  goLibrary(fid);closeDrawer();window.scrollTo({top:0,behavior:"instant"});
}
function goLibrary(fid){
  view="library";
  activeFolder=fid===undefined?activeFolder:fid;
  $("app").dataset.view="library"; history.replaceState(null,"","#library"); render();
}

function quickCardHtml(it){
  const domain=itemDomain(it),pinned=isQuickPinned(it.id);
  const youtube=/(^|\.)youtube\.com$/.test(domain);
  return `<div class="clip-launcher-tile"><a class="clip-launcher-link" href="${escapeHtml(itemUrl(it))}" target="_blank" rel="noopener" data-open="${escapeHtml(it.id)}"><span class="clip-launcher-favicon">${youtube?IC.video():`<img class="clip-favi" src="${favicon(domain)}" alt="" decoding="async"><span class="clip-fallback-icon" hidden>${IC.globe()}</span>`}</span><span class="clip-launcher-body"><strong>${escapeHtml(it.title||domain)}</strong><small>${pinned?msg("pinnedPrefix"):""}${escapeHtml(domain)}</small></span></a><button type="button" class="clip-launcher-pin" data-quick-pin="${escapeHtml(it.id)}" aria-pressed="${pinned}" aria-label="${htmlMsg("namedPin", it.title||domain, pinned?msg("unpin"):msg("pin"))}">${IC.clip()}</button></div>`;
}
function quickItems(){
  const pool=activeItems().filter(it=>it.kind==="web");
  const byId=new Map(pool.map(it=>[it.id,it]));
  const pins=quickPins.map(id=>byId.get(id)).filter(Boolean);
  const rest=pool.filter(it=>!isQuickPinned(it.id)).sort((a,b)=>(b.opens||0)-(a.opens||0)||Number(!!b.fav)-Number(!!a.fav)||(b.lastOpen||0)-(a.lastOpen||0)||a.id.localeCompare(b.id));
  return [...pins,...rest].slice(0,homeQuickCount());
}

function recentRowHtml(it){
  const d=itemDomain(it), img=it.kind==="yt"?`https://i.ytimg.com/vi/${encodeURIComponent(it.id)}/mqdefault.jpg`:(it.thumb||"");
  return `<a class="clip-recent-row" href="${escapeHtml(itemUrl(it))}" target="_blank" rel="noopener" data-recent="${escapeHtml(it.id)}">
    <span class="clip-recent-thumb" data-kind="${it.kind}" data-thumb="${img?"ok":"none"}"><span class="clip-recent-initial" aria-hidden="true">${escapeHtml((d.replace(/^www\./,"")[0]||"C").toUpperCase())}</span>${img?`<img class="clip-thumb-img" src="${escapeHtml(img)}" alt="" loading="lazy" decoding="async">`:""}</span>
    <span class="clip-recent-body"><strong>${escapeHtml(it.title||d)}</strong><small>${it.kind==="yt"?msg("videos"):msg("websites")} · ${escapeHtml(d)}</small></span>
    <span class="clip-recent-ago clip-num">${it.addedAt?timeAgo(it.addedAt):""}</span></a>`;
}

/* 즐겨찾기 선반 — 홈에서 바로 즐겨찾기 폴더를 전환한다. 화면 설정은 링크 백업과 무관. */
let favChip="all";
try{favChip=localStorage.getItem("clip-home-fav-chip")||"all";}catch(e){}
function favChipTarget(){return favChip==="all"?"__fav__":favChip==="__none__"?"__fav_unsorted__":favChip;}
function renderFavShelf(){
  const box=$("favRows"), chips=$("favChips"); if(!box||!chips) return;
  const favs=activeItems().filter(it=>it.fav), live=liveFavFolders(), ids=new Set(live.map(f=>f.id));
  if(favChip!=="all" && favChip!=="__none__" && !ids.has(favChip)) favChip="all";
  const inChip=(it,id)=>id==="all"||(id==="__none__"?(!it.favFolder||!ids.has(it.favFolder)):it.favFolder===id);
  const defs=[{id:"all",name:msg("all"),color:"var(--clip-color-favorite)"},...live.map(f=>({id:f.id,name:f.name,color:f.color||""})),{id:"__none__",name:msg("unfiled"),color:""}];
  chips.innerHTML=defs.map(c=>{
    const n=favs.filter(it=>inChip(it,c.id)).length;
    if(c.id==="__none__" && !n && favChip!=="__none__") return "";
    return `<button type="button" role="tab" class="clip-fav-chip" data-chip="${escapeHtml(c.id)}" aria-selected="${favChip===c.id}"><span class="clip-swatch${c.color?"":" is-empty"}"${c.color?` style="background:${c.color}"`:""}></span>${escapeHtml(c.name)}<span class="clip-num">${uiNumber.format(n)}</span></button>`;
  }).join("");
  chips.querySelectorAll("[data-chip]").forEach(b=>b.onclick=()=>{
    favChip=b.dataset.chip; try{localStorage.setItem("clip-home-fav-chip",favChip);}catch(e){}
    renderFavShelf(); const next=chips.querySelector('[data-chip="'+CSS.escape(favChip)+'"]'); if(next) next.focus();
  });
  if(!favs.length){ box.innerHTML=emptyHtml(msg("favoritesEmpty"),msg("favoritesShelfEmptyHint"),"folder"); return; }
  const pool=favs.filter(it=>inChip(it,favChip)).sort((a,b)=>(b.opens||0)-(a.opens||0)||(b.lastOpen||0)-(a.lastOpen||0)||(b.addedAt||0)-(a.addedAt||0));
  const lim=window.matchMedia("(max-width: 760px)").matches?4:5;
  box.innerHTML=["web","yt"].map(k=>{
    const l=pool.filter(it=>it.kind===k), label=k==="web"?msg("websites"):msg("videos");
    return `<section class="clip-fav-row" data-item-kind="${k}" aria-label="${htmlMsg("favoriteType", label)}"><div class="clip-fav-row-head">${k==="yt"?IC.video():IC.globe()}<h3>${label}</h3><span class="clip-num">${uiNumber.format(l.length)}</span>${l.length>lim?`<button type="button" class="clip-type-more" data-fav-more="${k}">${htmlMsg("seeAllCount", l.length)}</button>`:""}</div>${l.length?`<div class="clip-card-grid">${l.slice(0,lim).map(cardHtml).join("")}</div>`:`<p class="clip-fav-empty">${htmlMsg(k==="web"?"favoriteWebsitesEmpty":"favoriteVideosEmpty")}</p>`}</section>`;
  }).join("");
  bindCardEvents(box);
  box.querySelectorAll("[data-fav-more]").forEach(b=>b.onclick=()=>{const k=b.dataset.favMore;navigateLibrary(favChipTarget());kindFilter=k;renderCards();});
}
let pinEdit=false;
function renderPinTray(){
  const tray=$("pinTray"), btn=$("manageQuick"); if(!tray||!btn) return;
  tray.hidden=!pinEdit; btn.textContent=pinEdit?msg("done"):msg("editPins"); btn.setAttribute("aria-pressed",String(pinEdit));
  if(!pinEdit){ tray.innerHTML=""; return; }
  const cands=activeItems().filter(it=>it.kind==="web"&&!isQuickPinned(it.id)).sort((a,b)=>(b.opens||0)-(a.opens||0)||(b.lastOpen||0)-(a.lastOpen||0)).slice(0,12);
  tray.innerHTML=`<span>${htmlMsg("pinSlots", quickPins.length)}</span>`+(cands.length?cands.map(it=>`<button type="button" data-tray-pin="${escapeHtml(it.id)}" title="${escapeHtml(itemDomain(it))}">+ ${escapeHtml((it.title||itemDomain(it)).slice(0,22))}</button>`).join(""):`<small>${htmlMsg("noSitesToPin")}</small>`);
  tray.querySelectorAll("[data-tray-pin]").forEach(b=>b.onclick=()=>toggleQuickPin(b.dataset.trayPin));
}

function rediscoverItems(){
  return activeItems().filter(isUnread).sort((a,b)=>(a.addedAt||0)-(b.addedAt||0)||a.id.localeCompare(b.id)).slice(0,3);
}
function renderHome(){
  const pool=rediscoverItems(); const pick=pool.length?pool[pickOffset%pool.length]:null;
  $("pickIndex").textContent=pick?uiNumber.format(pickOffset%pool.length+1).padStart(2,"0")+" / "+uiNumber.format(pool.length).padStart(2,"0"):"";
  $("pickTitle").textContent=pick?(pick.title||itemDomain(pick)):msg("rediscoverEmptyTitle");
  $("pickNote").textContent=pick?(pick.note||msg("rediscoverDefaultNote")):msg("rediscoverEmptyHint");
  $("pickOpen").disabled=!pick; $("pickNext").disabled=pool.length<2;
  const quick=quickItems();
  const el=$("quickList");
  el.innerHTML=quick.length?quick.map(quickCardHtml).join(""):emptyHtml(msg("shortcutsEmpty"),msg("shortcutsEmptyHint"));
  bindThumbs(el);
  el.querySelectorAll("[data-quick-pin]").forEach(b=>b.onclick=()=>{const id=b.dataset.quickPin;toggleQuickPin(id);const next=el.querySelector('[data-quick-pin="'+CSS.escape(id)+'"]');(next||$("manageQuick")).focus();});
  el.querySelectorAll("[data-open]").forEach(a=>a.onclick=()=>{
    const it=state.items.find(x=>x.id===a.dataset.open);
    if(it){it.opens=(it.opens||0)+1;it.lastOpen=Date.now();touch(it);save();}
  });
  renderPinTray();
  if(view==="home") renderFavShelf();
}
function isFavScope(){return view==="library"&&(activeFolder==="__fav__"||activeFolder==="__fav_unsorted__"||liveFavFolders().some(f=>f.id===activeFolder));}
function updateEditionChrome(){
  $("footerTrashCount").textContent=uiNumber.format(trashedItems().length);
  $("quickSection").hidden=view!=="home";
  const favScope=isFavScope();
  document.querySelectorAll("[data-tab]").forEach(b=>{const t=b.dataset.tab,on=t==="home"?view==="home":t==="fav"?favScope:(view==="library"&&!favScope);b.classList.toggle("is-active",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  const act=activeItems();$("tabFavCount").textContent=uiNumber.format(act.filter(i=>i.fav).length);$("tabLibCount").textContent=uiNumber.format(act.length);
  if(view==="library"){const sc=scopedItems();const c={all:sc.length,web:sc.filter(i=>i.kind==="web").length,yt:sc.filter(i=>i.kind==="yt").length};document.querySelectorAll("[data-kind-count]").forEach(x=>x.textContent=c[x.dataset.kindCount]);}
  document.body.classList.toggle("clip-selecting",selectMode);
  document.querySelectorAll("[data-kind-filter]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.kindFilter===kindFilter));
}
function showCapture(){
  $("capture").hidden=false; $("captureScrim").hidden=false; $("captureToggle").setAttribute("aria-expanded","true");
  setTimeout(()=>$("urlInput").focus(),20);
}
function hideCapture(){
  if($("capture").hidden) return;
  $("capture").hidden=true; $("captureScrim").hidden=true; $("captureToggle").setAttribute("aria-expanded","false");
}
$("captureClose").onclick=hideCapture;
$("captureScrim").onclick=hideCapture;
$("bottomSave").onclick=showCapture;
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{const t=b.dataset.tab;if(t==="home"){goHome();window.scrollTo({top:0,behavior:"instant"});}else navigateLibrary(t==="fav"?"__fav__":null);}));
$("favAll").onclick=()=>navigateLibrary(favChipTarget());
$("brandHome").onclick=goHome;
$("manageQuick").onclick=()=>{pinEdit=!pinEdit;renderPinTray();};
$("captureToggle").onclick=showCapture;
$("quickTheme").onclick=()=>applyThemeChoice(resolveTheme(themeChoice())==="dark"?"light":"dark");
$("pickNext").onclick=()=>{pickOffset++;renderHome();};
$("pickOpen").onclick=()=>{const pool=rediscoverItems();if(pool.length){openItem(pool[pickOffset%pool.length]);render();}};
$("seeAll").onclick=()=>goLibrary(null);
$("footerFrequent").onclick=()=>{clearSearch();tagFilter=null;kindFilter="all";goLibrary("__frequent__");};
$("footerTrash").onclick=()=>{clearSearch();tagFilter=null;kindFilter="all";goLibrary("__trash__");};
$("footerSettings").onclick=openSettings;
$("quickSettings").onclick=()=>{
  openSettings();
  settingsFromHeader = true;
  $("setClose").focus();
};
document.querySelectorAll("[data-kind-filter]").forEach(b=>b.onclick=()=>{kindFilter=b.dataset.kindFilter;renderCards();});
document.addEventListener("keydown",e=>{
  if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.querySelector(".clip-modal-backdrop.is-open")&&!e.target.closest("input,textarea,select,[contenteditable]")){
    e.preventDefault();$("searchInput").focus();
  }
});

/* ============================================================
   캡처 박스
   ============================================================ */
function addFromInput(){
  const i = $("urlInput");
  const text = i.value;
  addFromText(text).then(n=>{
    if(n){ toast(n>1?msg("savedCount", n):msg("saved")); hideCapture(); }
    else {
      const ex = findExistingByText(text);
      if(ex){ toast(msg("alreadySaved")); highlightItem(ex.id); }
      else toast(msg("noLinkFound"));
    }
  });
  i.value = "";
}
$("addBtn").addEventListener("click", addFromInput);
$("urlInput").addEventListener("keydown", e=>{ if(e.key==="Enter") addFromInput(); });
$("clipBtn").addEventListener("click", async ()=>{
  try{
    const txt = await navigator.clipboard.readText();
    if(txt){ const n = await addFromText(txt); toast(n? (n>1?msg("savedCount", n):msg("saved")) : msg("noLinkFound")); if(n) hideCapture(); }
    else toast(msg("clipboardEmpty"));
  }catch(e){ toast(msg("clipboardBlocked")); }
});
function saveCurrentTab(){
  try{
    if(typeof chrome === "undefined" || !chrome.tabs){ showCapture(); return; }
    chrome.tabs.query({ active:true, lastFocusedWindow:true }, (tabs)=>{
      const t = tabs && tabs[0];
      if(!t || !t.url || !/^https?:/i.test(t.url)){ showCapture(); toast(msg("cannotSavePage")); return; }
      addFromText(t.url, t.title).then(n=>{ toast(n ? msg("saved") : msg("alreadySaved")); hideCapture(); });
    });
  }catch(e){ showCapture(); }
}
$("homeSaveBtn").addEventListener("click", showCapture);
$("libSaveBtn").addEventListener("click", saveCurrentTab);

window.addEventListener("paste", e=>{
  const ae = document.activeElement;
  const inEditable = !!(ae && ae.getAttribute && ae.getAttribute("contenteditable") === "true");
  if(inEditable){
    e.preventDefault();
    const plain = (((e.clipboardData||window.clipboardData).getData("text/plain")) || "").replace(/\s+/g," ").trim();
    document.execCommand("insertText", false, plain);
    return;
  }
  if(ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) return;
  const txt = ((e.clipboardData||window.clipboardData).getData("text") || "");
  if(looksLikeLink(txt)){
    e.preventDefault();
    goLibrary();
    addFromText(txt).then(n=>{ if(n) toast(n>1?msg("savedCount", n):msg("saved")); });
  }
});

/* ============================================================
   검색
   ============================================================ */
function openItem(it){
  if(!it) return;
  it.opens=(it.opens||0)+1; it.lastOpen=Date.now(); touch(it); save();
  window.open(itemUrl(it), "_blank", "noopener");
}
let kbdIndex = -1;
function kbdCards(){ return Array.from(document.querySelectorAll("#cards .clip-card")); }
function kbdHighlight(){
  const cards = kbdCards();
  cards.forEach((c,i)=> c.classList.toggle("is-kbd", i===kbdIndex));
  if(kbdIndex>=0 && cards[kbdIndex]) cards[kbdIndex].scrollIntoView({block:"nearest"});
}
function highlightItem(id){
  view = "library"; activeFolder = null; tagFilter = null; clearSearch();
  $("app").dataset.view = "library";
  render();
  requestAnimationFrame(()=>{
    const card = document.querySelector('#cards .clip-card[data-id="'+CSS.escape(id)+'"]');
    if(card){ card.scrollIntoView({block:"center"}); card.classList.add("is-flash"); setTimeout(()=>card.classList.remove("is-flash"), 1600); }
  });
}
function findExistingByText(text){
  const url = toUrl((text||"").trim()); if(!url) return null;
  const id = extractId(url);
  if(id) return activeItems().find(it=> it.kind==="yt" && it.id===id) || null;
  const norm = normalizeUrl(url);
  return activeItems().find(it=> it.kind==="web" && normalizeUrl(it.url)===norm) || null;
}

const searchInput = $("searchInput");
let searchTimer=null, composingSearch=false;
function flushSearch(){
  clearTimeout(searchTimer); searchQuery=searchInput.value;
  $("searchClear").hidden=!searchQuery.trim();kbdIndex=-1;
  if(view==="home" && searchQuery.trim()){ view="library"; activeFolder=null; tagFilter=null; kindFilter="all"; $("app").dataset.view="library"; history.replaceState(null,"","#library"); render(); return; }
  renderCards();
}
searchInput.addEventListener("compositionstart",()=>{composingSearch=true;clearTimeout(searchTimer);});
searchInput.addEventListener("compositionend",()=>{composingSearch=false;flushSearch();});
searchInput.addEventListener("input",()=>{if(composingSearch)return;clearTimeout(searchTimer);searchTimer=setTimeout(flushSearch,100);});
searchInput.addEventListener("keydown", e=>{
  if(e.isComposing || composingSearch || e.keyCode===229) return;
  if(e.key==="Enter" || e.key==="ArrowDown" || e.key==="ArrowUp"){ if(searchQuery!==searchInput.value) flushSearch(); }
  if(e.key === "Escape"){ clearSearch(); renderCards(); return; }
  const cards = kbdCards();
  if(!cards.length) return;
  if(e.key === "ArrowDown"){ e.preventDefault(); kbdIndex = Math.min(cards.length-1, kbdIndex+1); kbdHighlight(); }
  else if(e.key === "ArrowUp"){ e.preventDefault(); kbdIndex = Math.max(0, kbdIndex-1); kbdHighlight(); }
  else if(e.key === "Enter"){
    const pick = kbdIndex>=0 ? cards[kbdIndex] : cards[0];
    if(pick){ e.preventDefault(); openItem(state.items.find(x=>x.id===pick.dataset.id)); }
  }
});
$("searchClear").addEventListener("click", ()=>{ clearSearch(); renderCards(); searchInput.focus(); });

/* ============================================================
   모달 공통 (백업/확인)
   ============================================================ */
function modalChoice({ title, message, buttons, cancelLabel }){
  return new Promise((resolve)=>{
    const ov = $("confirmModal");
    const actions = $("confirmActions");
    $("confirmTitle").textContent = title || "";
    $("confirmMsg").textContent = message || "";
    actions.innerHTML = "";
    const cleanup = ()=>{ ov.classList.remove("is-open"); ov.onclick = null; document.removeEventListener("keydown", onKey); };
    const pick = (val)=>{ cleanup(); resolve(val); };
    (buttons||[]).forEach(b=>{
      const el = document.createElement("button");
      el.type = "button";
      el.className = b.primary ? "clip-add" : ("clip-secondary" + (b.danger ? " is-danger" : ""));
      el.textContent = b.label;
      el.onclick = ()=> pick(b.value);
      actions.appendChild(el);
    });
    const cancel = document.createElement("button");
    cancel.type = "button"; cancel.className = "clip-secondary"; cancel.textContent = cancelLabel || msg("cancel");
    cancel.onclick = ()=> pick(null);
    actions.appendChild(cancel);
    ov.classList.add("is-open");
    ov.onclick = (e)=>{ if(e.target === ov) pick(null); };
    const onKey = (e)=>{ if(e.key === "Escape") pick(null); };
    document.addEventListener("keydown", onKey);
    cancel.focus();
  });
}
async function confirmModal({ title, message, okLabel = msg("ok"), danger = false }){
  const v = await modalChoice({ title, message, buttons:[{ label: okLabel, value: true, danger, primary: !danger }] });
  return v === true;
}

async function doExport(){
  const pick = await modalChoice({
    title: msg("export"),
    message: msg("exportDescription"),
    buttons: [
      { label: msg("exportFile"), value: "file", primary: true }
    ]
  });
  if(pick === "file") exportData();
}
async function doImport(){
  const pick = await modalChoice({
    title: msg("import"),
    message: msg("importDescription"),
    buttons: [
      { label: msg("importFile"), value: "file", primary: true }
    ]
  });
  if(pick === "file") $("importFile").click();
}
function importReportText(r){
  const L = [];
  L.push(msg("importLinksResult", r.itemsAdded, r.itemsDup));
  if(r.itemsDropped) L.push(msg("importInvalidItems", r.itemsDropped));
  L.push(msg("importFoldersResult", r.foldersAdded, r.foldersUpdated, r.foldersDropped?msg("importSkipped", r.foldersDropped):""));
  L.push(msg("importFavoriteFoldersResult", r.favFoldersAdded, r.favFoldersUpdated, r.favFoldersDropped?msg("importSkipped", r.favFoldersDropped):""));
  if(r.favLinksKept) L.push(msg("importFavoritesKept", r.favLinksKept));
  if(r.orphanFavFolders) L.push(msg("importOrphanFavorites", r.orphanFavFolders));
  if(r.catOrderApplied) L.push(msg("importCategoryOrder"));
  if(r.legacy) L.push(msg("importLegacyBackup"));
  L.push(msg("importCurrentTotals", activeItems().length, state.folders.filter(f=>!f.deleted).length, (state.favFolders||[]).filter(f=>!f.deleted).length));
  return L.join("\n");
}
async function showImportReport(r, snapAt){
  const pick = await modalChoice({
    title: msg("importComplete"),
    message: importReportText(r),
    buttons: snapAt ? [{ label: msg("undoImport"), value: "undo", danger: true }] : [],
    cancelLabel: msg("close")
  });
  if(pick === "undo"){
    const ok = await restoreSnapshot(snapAt);
    render();
    toast(ok ? msg("importUndone") : msg("restoreFailed"));
  }
}
$("importFile").addEventListener("change", async (e)=>{
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if(!file) return;
  const g = await withSnapshot(msg("beforeFileImport"), ()=>importFromFile(file));
  if(!g.ok){
    await confirmModal({ title:msg("importStopped"), message: g.reason + msg("libraryUnchangedSuffix"), okLabel:msg("ok") });
    return;
  }
  const snapAt = g.snapAt, r = g.result;
  if(!r || !r.ok){
    await confirmModal({ title:msg("importFailed"), message:(r && r.reason) || msg("invalidBackupUnchanged"), okLabel:msg("ok") });
    return;
  }
  render();
  await showImportReport(r, snapAt);
});

/* ============================================================
   정렬 / 기간 / 보기 / 태그 / 선택
   ============================================================ */
function setTagFilter(t){
  if(t) bumpTagClick(t);
  tagFilter = t || null;
  activeFolder = null;
  clearSearch();
  goLibrary(null);
}

const _sortSel = $("sortSel");
const _periodSel = $("periodSel");
// v1.28: 기간 필터는 정렬 메뉴의 ‘이번 주 저장만’으로 합쳤다. 이전에 저장된 기간 값은 ‘이번 주’로 맞춘다.
if(periodKey!=="all") periodKey="week";
if(_sortSel){ _sortSel.value = periodKey==="week" ? "week" : sortKey; _sortSel.addEventListener("change", ()=>{ const v=_sortSel.value; if(v==="week"){ sortKey="new"; periodKey="week"; } else { sortKey=v; periodKey="all"; } try{ localStorage.setItem("clip-sort",sortKey); localStorage.setItem("clip-period",periodKey); }catch(e){} if(_periodSel) _periodSel.value=periodKey; renderCards(); }); }
if(_periodSel){ _periodSel.value = periodKey; _periodSel.addEventListener("change", ()=>{ periodKey=_periodSel.value; try{ localStorage.setItem("clip-period",periodKey); }catch(e){} renderCards(); }); }

function updateViewSeg(){
  document.querySelectorAll("#viewSeg [data-layout]").forEach(b=>{
    const on = b.dataset.layout===viewMode;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-pressed", on);
  });
}
document.querySelectorAll("#viewSeg [data-layout]").forEach(b=> b.onclick=()=>{
  viewMode=b.dataset.layout;
  if(view==="library")libraryViewMode=viewMode;else homeViewMode=viewMode;
  try{ localStorage.setItem(view==="library"?"clip-library-view":"clip-view",viewMode); }catch(e){}
  updateViewSeg(); renderCards();
});
updateViewSeg();

function updateSelectBar(){
  const bar = $("selectBar");
  const btn = $("selectToggle");
  if(!bar) return;
  bar.hidden = !selectMode;
  if(btn){ btn.classList.toggle("is-active", selectMode); btn.setAttribute("aria-pressed", selectMode); }
  const c = $("selCount");
  if(c) c.textContent = msg("selectedCount", selected.size);
}
function toggleSelect(id){
  if(selected.has(id)) selected.delete(id); else selected.add(id);
  selectMode = selected.size > 0;   // v1.28: 썸네일 동그라미로 바로 선택, 비우면 자동 해제
  renderCards();
}
function exitSelect(){ selectMode=false; selected.clear(); renderCards(); }
$("selectToggle").addEventListener("click", ()=>{ selectMode = !selectMode; selected.clear(); renderCards(); });
$("selCancel").addEventListener("click", exitSelect);
$("selTrash").addEventListener("click", async ()=>{
  if(!selected.size) return;
  const go = await confirmModal({ title:msg("deleteSelected"), message:msg("deleteSelectedPrompt", selected.size), okLabel:msg("delete"), danger:true });
  if(!go) return;
  const now = Date.now(), n = selected.size;
  selected.forEach(id=>{ const it=state.items.find(i=>i.id===id); if(it && !it.deletedAt){ it.deletedAt=now; touch(it); } });
  save(); toast(msg("movedToTrashCount", n)); exitSelect(); renderSidebar();
});
$("selFav").addEventListener("click", ()=>{
  if(!selected.size) return;
  const n = selected.size;
  selected.forEach(id=>{ const it=state.items.find(i=>i.id===id); if(it && !it.fav){ it.fav=true; touch(it); } });
  save(); toast(msg("addedToFavoritesCount", n)); exitSelect(); renderSidebar();
});
$("selMove").addEventListener("click", async ()=>{
  if(!selected.size) return;
  const ids = [...selected];
  const kinds = new Set(ids.map(id=>{ const it=state.items.find(i=>i.id===id); return it?it.kind:null; }));
  if(kinds.size > 1){ toast(msg("moveSameKindOnly")); return; }
  const cat = [...kinds][0];
  const folders = liveFolders(cat);
  if(!folders.length){ toast(msg("noFoldersToMoveTo")); return; }
  const buttons = folders.map(f=>({ label:f.name, value:f.id })).concat([{ label:msg("moveToUnfiled"), value:"__null__" }, { label:msg("clearSelection"), value:"__exit__" }]);
  const pick = await modalChoice({ title:msg("moveToFolder"), message:msg("moveSelectedPrompt", ids.length), buttons });
  if(pick === null) return;
  if(pick === "__exit__"){ exitSelect(); return; }
  ids.forEach(id=>{ const it=state.items.find(i=>i.id===id); if(it){ it.folderId = pick==="__null__"?null:pick; touch(it); } });
  save(); toast(msg("movedCount", ids.length)); exitSelect(); renderSidebar();
});

/* ============================================================
   항목 편집 모달
   ============================================================ */
let _editId = null;
function renderTagEditor(it){
  const box = $("imTags");
  box.innerHTML = (it.tags||[]).map(t=>`<span class="clip-tag"><span>#${escapeHtml(t)}</span><button type="button" data-rm="${escapeHtml(t)}" aria-label="${htmlMsg("removeTag")}">${IC.x()}</button></span>`).join("");
  box.querySelectorAll("[data-rm]").forEach(b=> b.onclick=()=>{
    removeTagFrom(_editId, b.dataset.rm);
    const cur=state.items.find(i=>i.id===_editId); if(cur) renderTagEditor(cur);
    refreshTagOptions();
  });
}
function refreshTagOptions(){
  const dl = $("tagOptions");
  if(dl) dl.innerHTML = allTags().map(t=>`<option value="${escapeHtml(t)}">`).join("");
}
function openItemEditor(id){
  const it = state.items.find(i=>i.id===id); if(!it) return;
  _editId = id;
  $("imTitle").value = it.title || "";
  $("imNote").value = it.note || "";
  $("imTagInput").value = "";
  refreshTagOptions();
  renderTagEditor(it);
  $("itemModal").classList.add("is-open");
  setTimeout(()=>$("imTitle").focus(), 30);
}
function commitTagInput(){
  const inp = $("imTagInput");
  const v = inp.value.trim();
  if(v){ addTagTo(_editId, v); inp.value=""; const cur=state.items.find(i=>i.id===_editId); if(cur) renderTagEditor(cur); refreshTagOptions(); }
}
$("imTagInput").addEventListener("keydown", e=>{
  if(e.key==="Enter" || e.key===","){ e.preventDefault(); commitTagInput(); }
});
$("imSave").addEventListener("click", ()=>{
  const it = state.items.find(i=>i.id===_editId);
  if(it){
    commitTagInput();
    const nt = $("imTitle").value.trim();
    if(nt && nt !== it.title){ it.title = nt; it.titleEdited = true; touch(it); }
    setNote(_editId, $("imNote").value);
    save();
  }
  $("itemModal").classList.remove("is-open");
  toast(msg("saved")); render();
});
$("imCancel").addEventListener("click", ()=>{ $("itemModal").classList.remove("is-open"); });
$("itemModal").addEventListener("click", e=>{ if(e.target.id==="itemModal") e.currentTarget.classList.remove("is-open"); });

/* ============================================================
   설정 모달
   ============================================================ */
function themeChoice(){ try{ return localStorage.getItem("clip-theme") || "system"; }catch(e){ return "system"; } }
function resolveTheme(c){
  if(c === "dark" || c === "light") return c;
  return (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
}
function applyThemeChoice(c){
  try{ localStorage.setItem("clip-theme", c); }catch(e){}
  document.documentElement.setAttribute("data-theme", resolveTheme(c));
  renderThemeSeg();
}
function renderThemeSeg(){
  const c = themeChoice();
  document.querySelectorAll("#themeSeg [data-theme-choice]").forEach(b=> b.classList.toggle("is-active", b.dataset.themeChoice===c));
}
document.querySelectorAll("#themeSeg [data-theme-choice]").forEach(b=> b.onclick=()=> applyThemeChoice(b.dataset.themeChoice));
$("homeQuickCount").onchange=e=>{
  try{localStorage.setItem(HOME_QUICK_COUNT_KEY,e.target.value);}catch(err){}
  e.target.value=homeQuickCount();
  renderHome();
};
if(window.matchMedia){
  try{
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", ()=>{
      if(themeChoice() === "system") document.documentElement.setAttribute("data-theme", resolveTheme("system"));
    });
  }catch(e){}
}

function renderStats(){
  const its = activeItems();
  const yt = its.filter(it=>it.kind==="yt").length;
  const web = its.filter(it=>it.kind==="web").length;
  const total = its.length;
  const weekAgo = Date.now() - 7*24*60*60*1000;
  const week = its.filter(it=>(it.addedAt||0) >= weekAgo).length;
  const unread = its.filter(isUnread).length;
  const ytPct = total ? Math.round(yt/(yt+web||1)*100) : 0;
  const counts = {};
  its.forEach(it=> (it.tags||[]).forEach(t=>{ counts[t]=(counts[t]||0)+1; }));
  const top = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const maxTag = top.length ? top[0][1] : 1;
  $("setStats").innerHTML = `
    <div class="clip-stat-cards">
      <div class="clip-stat-card"><div class="lab">${htmlMsg("totalClips")}</div><div class="val">${uiNumber.format(total)}</div></div>
      <div class="clip-stat-card"><div class="lab">${htmlMsg("savedThisWeek")}</div><div class="val">${uiNumber.format(week)}</div></div>
      <div class="clip-stat-card"><div class="lab">${htmlMsg("unread")}</div><div class="val is-accent">${uiNumber.format(unread)}</div></div>
    </div>
    <div>
      <div class="clip-stat-note">${htmlMsg("categoryDistribution")}</div>
      <div class="clip-stat-bar"><div style="width:${ytPct}%;background:var(--clip-primary)"></div><div style="flex:1;background:var(--clip-secondary)"></div></div>
      <div class="clip-stat-legend"><span><span class="sw" style="background:var(--clip-primary)"></span>${htmlMsg("youtubeCount", yt)}</span><span><span class="sw" style="background:var(--clip-secondary)"></span>${htmlMsg("webCount", web)}</span></div>
    </div>
    ${top.length ? `<div><div class="clip-stat-note">${htmlMsg("frequentTags")}</div>${top.map(([n,c])=>`<div class="clip-stat-tag"><span class="nm">#${escapeHtml(n)}</span><span class="tb"><div style="width:${Math.round(c/maxTag*100)}%"></div></span><span class="cn clip-num">${uiNumber.format(c)}</span></div>`).join("")}</div>` : `<div class="clip-stat-note">${htmlMsg("noTags")}</div>`}
  `;
}
async function renderSnapshots(){
  const el = $("setSnapshots");
  if(!el) return;
  const list = await readSnapshots();
  if(!list.length){
    el.innerHTML = `<div class="clip-snap-empty">${htmlMsg("noRestorePoints")}</div>`;
    return;
  }
  el.innerHTML = list.map(s=>{
    const c = s.counts || {};
    return `<div class="clip-snap">
      <div class="clip-snap-info">
        <div class="clip-snap-label">${escapeHtml(s.label || msg("restorePoint"))}</div>
        <div class="clip-snap-meta">${htmlMsg("restorePointMeta", new Date(s.at).toLocaleString(UI_LOCALE), c.items ?? "?", c.folders ?? "?", c.favFolders ?? "?")}</div>
      </div>
      <button type="button" class="clip-secondary" data-snap="${s.at}">${htmlMsg("revert")}</button>
    </div>`;
  }).join("");
  el.querySelectorAll("[data-snap]").forEach(b=> b.onclick = async ()=>{
    const at = Number(b.dataset.snap);
    const s = list.find(x=>x.at === at);
    const c = (s && s.counts) || {};
    const go = await confirmModal({
      title: msg("revertPrompt"),
      message: msg("revertDetails", (s && s.label) || msg("restorePoint"), new Date(at).toLocaleString(UI_LOCALE), c.items ?? "?", c.folders ?? "?", c.favFolders ?? "?", activeItems().length, state.folders.filter(f=>!f.deleted).length, (state.favFolders||[]).filter(f=>!f.deleted).length),
      okLabel: msg("revert"),
      danger: true
    });
    if(!go) return;
    const ok = await restoreSnapshot(at);
    render();
    await renderSnapshots();
    toast(ok ? msg("reverted") : msg("restoreFailed"));
  });
}
let settingsFromHeader = false;
function openSettings(){
  settingsFromHeader = false;
  renderThemeSeg();
  $("homeQuickCount").value=homeQuickCount();
  renderStats();
  renderSnapshots();
  $("settingsModal").classList.add("is-open");
}
function closeSettings(){
  $("settingsModal").classList.remove("is-open");
  if(settingsFromHeader) $("quickSettings").focus();
  settingsFromHeader = false;
}
$("setClose").addEventListener("click", closeSettings);
$("settingsModal").addEventListener("click", e=>{ if(e.target.id==="settingsModal") closeSettings(); });
$("setExport").addEventListener("click", ()=>{ closeSettings(); doExport(); });
$("setImport").addEventListener("click", ()=>{ closeSettings(); doImport(); });
$("setReplay").addEventListener("click", ()=>{ closeSettings(); openWelcome($("footerSettings")); });

/* ============================================================
   부팅
   ============================================================ */
localizePage();
hydrateIcons(document);
if(CLIP_RELEASE.donateUrl){
  for(const link of [$("settingsDonate"), $("footerDonate")]){
    link.href = CLIP_RELEASE.donateUrl;
    link.hidden = false;
  }
}
document.documentElement.setAttribute("data-theme", resolveTheme(themeChoice()));

(function(){                                   // 드래그 중 화면 가장자리 자동 스크롤
  const EDGE = 96, MAX = 20;
  let dragging = false, vy = 0, raf = null;
  function step(){ if(vy) window.scrollBy(0, vy); raf = dragging ? requestAnimationFrame(step) : null; }
  function startLoop(){ if(!raf) raf = requestAnimationFrame(step); }
  function stop(){ dragging = false; vy = 0; if(raf){ cancelAnimationFrame(raf); raf = null; } }
  document.addEventListener("dragstart", ()=>{ dragging = true; vy = 0; startLoop(); });
  document.addEventListener("dragend", stop);
  document.addEventListener("drop", stop);
  document.addEventListener("dragover", e=>{
    if(!dragging) return;
    const y = e.clientY, h = window.innerHeight;
    if(y < EDGE) vy = -Math.ceil(MAX * (EDGE - y) / EDGE);
    else if(y > h - EDGE) vy = Math.ceil(MAX * (y - (h - EDGE)) / EDGE);
    else vy = 0;
  });
})();

(async ()=>{
  try{ await load(); }catch(e){}
  try{ sweepTrash(); }catch(e){}

  const [route, ...params] = location.hash.slice(1).split("?");
  const entry = new URLSearchParams(params.join("?"));
  view = (route === "add" || route === "library") ? "library" : "home";
  activeFolder = null;
  $("app").dataset.view = view;
  if(route === "library" && entry.has("q")){
    searchQuery = searchInput.value = entry.get("q");
    $("searchClear").hidden = !searchQuery.trim();
  }

  render();
  try{ startStorageSync(); }catch(e){}

  if(route === "add") showCapture();
  else if(route === "settings"){
    openSettings();
    $("setClose").focus();
  }else if(route === "welcome"){
    const seen = await chrome.storage.local.get(WELCOME_SEEN_KEY).catch(()=>({}));
    if(!seen[WELCOME_SEEN_KEY]) openWelcome($("brandHome"));
    else history.replaceState(null,"",location.pathname + location.search);
  }else if(view === "library"){
    if(activeItems().some(it=>it.id === entry.get("edit"))) openItemEditor(entry.get("edit"));
    else searchInput.focus();
  }
})();

window.addEventListener("storage",e=>{
  if(e.key===QUICK_PIN_KEY)quickPins=readQuickPins();
  else if(e.key===HOME_QUICK_COUNT_KEY)$("homeQuickCount").value=homeQuickCount();
  else return;
  renderHome();
});
