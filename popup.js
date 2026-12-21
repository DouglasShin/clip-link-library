/* The dashboard reads the library. Only the save button asks the worker to write. */
let currentTab;
let savedPageId = null;
let savingPage = false;

function pageBadge(video, faviconUrl, size){
  const badge = document.createElement("span");
  badge.className = "popup-favicon" + (video ? " popup-video" : "");
  badge.setAttribute("aria-hidden", "true");
  badge.innerHTML = icon(video ? "play" : "globe", {size: video ? 12 : size});
  // A tab can expose an embedded favicon. Remote URLs would make a new request.
  if(!video && /^data:image\//i.test(faviconUrl || "")){
    const img = new Image();
    img.alt = "";
    img.onload = ()=>badge.replaceChildren(img);
    img.src = faviconUrl;
  }
  return badge;
}

function renderCurrentPage(){
  const item = canSavePage(currentTab?.url) && findSavedPage(activeItems(), currentTab.url);
  savedPageId = item ? item.id : null;
  $("popupSave").hidden = Boolean(item);
  $("popupSave").disabled = savingPage || !canSavePage(currentTab?.url);
  $("popupSaved").hidden = !item;
}

function renderPopupList(){
  const query = $("popupSearch").value.trim().toLowerCase();
  const items = activeItems()
    .filter(it=>canSavePage(it.url) && matchesQuery(it, query))
    .sort((a,b)=>(b.addedAt || 0)-(a.addedAt || 0))
    .slice(0, 5);
  $("popupListLabel").textContent = query ? msg("searchResults") : msg("recentSaved");
  $("popupEmpty").hidden = items.length > 0;
  $("popupEmpty").textContent = query ? msg("searchEmpty") : msg("popupEmpty");
  $("popupList").replaceChildren(...items.map(it=>{
    const row = document.createElement("li");
    const link = document.createElement("a");
    link.href = it.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const label = document.createElement("span");
    label.className = "popup-page-text";
    const title = document.createElement("span");
    title.className = "popup-list-title";
    title.textContent = it.title || hostOf(it.url);
    const site = document.createElement("span");
    site.className = "popup-site";
    site.textContent = hostOf(it.url);
    label.append(title, site);
    link.append(pageBadge(it.kind === "yt", null, 14), label);
    row.append(link);
    return row;
  }));
}

function showShortcut(shortcut){
  if(!shortcut) return;
  const keys = $("popupKeys");
  for(const key of shortcut.split("+")){
    if(keys.children.length){
      const plus = document.createElement("span");
      plus.textContent = "+";
      keys.append(plus);
    }
    const cap = document.createElement("kbd");
    cap.textContent = key;
    keys.append(cap);
  }
  $("popupHint").hidden = false;
}

function openDashboardLibrary(route, params){
  const query = params ? "?" + new URLSearchParams(params) : "";
  return chrome.tabs.create({url:chrome.runtime.getURL("library.html#" + route + query)});
}

async function saveCurrentPage(){
  if(savingPage || !canSavePage(currentTab?.url) || savedPageId) return;
  const button = $("popupSave"), moveFocus = document.activeElement === button;
  savingPage = true;
  button.disabled = true;
  button.classList.add("is-saving");
  button.querySelector("svg").outerHTML = icon("loader-circle", {size:18});
  $("popupSaveLabel").textContent = msg("popupSaving");
  $("popupMessage").textContent = "";
  $("popupAnnouncement").textContent = msg("popupSaving");
  let id;
  try{
    ({id} = await chrome.runtime.sendMessage({type:"clip-save-tab", tabId:currentTab.id, url:currentTab.url}));
    if(id) await load();
  }catch(e){}
  savingPage = false;
  button.classList.remove("is-saving");
  button.querySelector("svg").outerHTML = icon("paperclip", {size:18});
  $("popupSaveLabel").textContent = msg("popupSave");
  renderCurrentPage();
  renderPopupList();
  $("popupAnnouncement").textContent = id ? msg("saved") : "";
  if(!id) $("popupMessage").textContent = msg("storageFailed");
  if(moveFocus && document.activeElement === document.body) (savedPageId ? $("popupEdit") : button).focus();
}

function showCurrentTab(tab){
  currentTab = tab;
  const site = hostOf(tab?.url || "");
  $("currentTitle").textContent = tab?.title || site || msg("popupCurrent");
  $("currentSite").textContent = site;
  const badge = pageBadge(Boolean(ytIdFromUrl(tab?.url)), tab?.favIconUrl, 18);
  badge.id = "currentIcon";
  $("currentIcon").replaceWith(badge);
  if(!canSavePage(tab?.url)) $("popupMessage").textContent = msg("cannotSavePage");
  renderCurrentPage();
}

localizePage();
hydrateIcons();
(async ()=>{
  const preview = new URLSearchParams(location.search).get("preview");
  if(window.parent !== window && ["light", "dark"].includes(preview)){
    document.documentElement.dataset.theme = preview;
    const hosts = ["example.com", "example.org", "example.net", "example.com", "youtube.com"];
    const labels = [msg("popupDemoBread"), msg("popupDemoTravel"), msg("popupDemoCss"), msg("popupDemoPoster"), msg("popupDemoVideo")];
    state.items = hosts.map((host,i)=>({
      kind:i === 4 ? "yt" : "web", title:labels[i], url:"https://" + host, addedAt:5-i
    }));
    showCurrentTab({url:"https://example.com/sourdough", title:msg("popupDemoTitle")});
    renderPopupList();
    showShortcut("Alt+C");
    return;
  }

  const media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", e=>document.documentElement.dataset.theme = e.matches ? "dark" : "light");
  if(CLIP_RELEASE.donateUrl){
    $("popupDonate").href = CLIP_RELEASE.donateUrl;
    $("popupDonate").hidden = false;
  }
  $("popupSave").onclick = saveCurrentPage;
  $("popupEdit").onclick = ()=>openDashboardLibrary("library", {edit:savedPageId});
  $("popupLibrary").onclick = ()=>openDashboardLibrary("library");
  $("popupSettings").onclick = ()=>openDashboardLibrary("settings");
  $("popupSearch").oninput = e=>{ if(!e.isComposing) renderPopupList(); };
  $("popupSearch").addEventListener("compositionend", renderPopupList);
  $("popupSearchForm").onsubmit = e=>{
    e.preventDefault();
    const query = $("popupSearch").value.trim();
    if(query) openDashboardLibrary("library", {q:query});
  };
  const [tabs] = await Promise.all([chrome.tabs.query({active:true,currentWindow:true}).catch(()=>[]), load()]);
  showCurrentTab(tabs[0]);
  renderPopupList();
  window.onStateChange = ()=>{
    if(!savingPage) renderCurrentPage();
    renderPopupList();
  };
  startStorageSync();
  try{
    const commands = await chrome.commands.getAll();
    showShortcut(commands.find(c=>c.name === "save-page")?.shortcut);
  }catch(e){}
})();
