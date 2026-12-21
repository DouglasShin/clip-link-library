const welcome = $("welcomeModal");
const welcomeSteps = $("welcomeSteps");
const welcomeNext = $("welcomeNext");
const welcomeBack = $("welcomeBack");
const welcomeSkip = $("welcomeSkip");
let welcomePage = 0;
let welcomeReturnFocus;

function welcomeCard(glyph, title, description){
  return `<div class="welcome-card"><span class="welcome-card-icon">${icon(glyph)}</span><div><b>${title}</b>${description}</div></div>`;
}

function buildWelcome(){
  const shortcuts = [
    ['<img src="icons/icon32.png" width="28" height="28" alt="">', htmlMsg("welcomeIcon"), htmlMsg("welcomeIconDesc")],
    ['<kbd>Alt</kbd><span>+</span><kbd>C</kbd>', htmlMsg("welcomeSave"), htmlMsg("welcomeSaveDesc")],
    ['<kbd>Alt</kbd><span>+</span><kbd>Z</kbd>', htmlMsg("welcomeUndo"), htmlMsg("welcomeUndoDesc")],
    ['<kbd>/</kbd>', htmlMsg("welcomeJump"), htmlMsg("welcomeJumpDesc")]
  ];
  const dashboard = [
    [htmlMsg("popupSave"), htmlMsg("welcomeDashboardSave")],
    [htmlMsg("welcomeSearch"), htmlMsg("welcomeDashboardSearch")],
    [htmlMsg("recentSaved"), htmlMsg("welcomeDashboardRecent")],
    [htmlMsg("menuOpenLibrary"), htmlMsg("welcomeDashboardLibrary")]
  ];
  const pages = [
    [htmlMsg("welcomeShortcutsTitle"), shortcuts.map(([keys,title,description])=>
      `<div class="welcome-shortcut"><div class="welcome-keys">${keys}</div><div><b>${title}</b><p>${description}</p></div></div>`).join("") +
      `<div class="welcome-note welcome-hint">${icon("keyboard")}<span>${htmlMsg("welcomeChangeShortcuts", "CODE").replace("CODE", "<code>chrome://extensions/shortcuts</code>")}</span></div>`],
    [htmlMsg("welcomeDashboardTitle"), `<div class="welcome-dashboard">
      <div class="welcome-preview" aria-hidden="true" inert><iframe id="welcomePreview" tabindex="-1" title="${htmlMsg("welcomeDashboardTitle")}"></iframe></div>
      <ol>${dashboard.map(([title,description],i)=>
        `<li><span aria-hidden="true">${i+1}</span><div><b>${title}</b><p>${description}</p></div></li>`).join("")}</ol>
    </div>`],
    [htmlMsg("welcomeOrganizeTitle"),
      welcomeCard("tags", htmlMsg("welcomeTags"), `<p>${htmlMsg("welcomeTagsDesc")}</p>`) +
      welcomeCard("search", htmlMsg("welcomeSearch"), `<p>${htmlMsg("welcomeSearchDesc")}</p>`) +
      welcomeCard("pencil", htmlMsg("welcomeNotes"), `<p>${htmlMsg("welcomeNotesDesc", msg("editItemDetails"))}</p>`) +
      welcomeCard("folder", htmlMsg("welcomeFolders"), `<p>${htmlMsg("welcomeFoldersDesc")}</p>`)],
    [htmlMsg("welcomeBackupTitle"), `<div class="welcome-note">${icon("hard-drive")}<div>${htmlMsg("welcomeLocalStorage", "EMPHASIS").replace("EMPHASIS", `<b>${htmlMsg("welcomeLocalOnly")}</b>`)}</div></div>` +
      welcomeCard("download", htmlMsg("export"), `<p>${htmlMsg("welcomeBackupPath", msg("settings"), msg("backup"), msg("export"))}</p><small>${htmlMsg("welcomeExportDesc")}</small>`) +
      welcomeCard("upload", htmlMsg("import"), `<p>${htmlMsg("welcomeBackupPath", msg("settings"), msg("backup"), msg("import"))}</p><small>${htmlMsg("welcomeImportDesc")}</small>`) +
      `<div class="welcome-note welcome-warning">${icon("triangle-alert")}<div>${htmlMsg("welcomeBackupWarning")}</div></div>`]
  ];
  welcomeSteps.innerHTML = pages.map(([title,body])=>
    `<section class="welcome-step" hidden><h4>${title}</h4>${body}</section>`).join("");
}

function renderWelcomePage(){
  Array.from(welcomeSteps.children).forEach((step,i)=>step.hidden = i !== welcomePage);
  $("welcomeDots").setAttribute("aria-label", msg("welcomePage", welcomePage + 1, 4));
  $("welcomeDots").querySelectorAll("span").forEach((dot,i)=>dot.classList.toggle("is-current", i === welcomePage));
  welcomeSkip.hidden = welcomePage === 3;
  welcomeBack.hidden = welcomePage === 0;
  welcomeNext.innerHTML = welcomePage === 3 ? htmlMsg("welcomeStart") : htmlMsg("welcomeNext") + icon("chevron-right");
}

function openWelcome(returnFocus = document.activeElement){
  welcomeReturnFocus = returnFocus;
  if(!welcomeSteps.children.length) buildWelcome();
  $("welcomePreview").src = "popup.html?preview=" + document.documentElement.dataset.theme;
  welcomePage = 0;
  renderWelcomePage();
  welcome.classList.add("is-open");
  $("app").inert = true;
  welcomeNext.focus();
}

function closeWelcome(){
  if(location.hash === "#welcome") history.replaceState(null, "", location.pathname + location.search);
  chrome.storage.local.set({[WELCOME_SEEN_KEY]:true}).catch(()=>toast(msg("storageFailed")));
  welcome.classList.remove("is-open");
  $("app").inert = false;
  welcomeReturnFocus?.focus();
}

function moveWelcomePage(direction){
  const next = welcomePage + direction;
  if(next < 0 || next > 3) return;
  const focused = document.activeElement;
  welcomePage = next;
  renderWelcomePage();
  if(focused.hidden) welcomeNext.focus();
}

$("welcomeClose").onclick = closeWelcome;
welcomeSkip.onclick = closeWelcome;
welcomeBack.onclick = ()=>moveWelcomePage(-1);
welcomeNext.onclick = ()=>welcomePage === 3 ? closeWelcome() : moveWelcomePage(1);
welcome.addEventListener("keydown", e=>{
  if(e.key === "Escape"){
    e.preventDefault();
    e.stopPropagation();
    closeWelcome();
  }else if(e.key === "ArrowLeft" || e.key === "ArrowRight"){
    e.preventDefault();
    moveWelcomePage(e.key === "ArrowLeft" ? -1 : 1);
  }else if(e.key === "Tab"){
    const buttons = [...welcome.querySelectorAll("button:not([hidden])")];
    const first = buttons[0], last = buttons.at(-1);
    if(e.shiftKey ? document.activeElement === first : document.activeElement === last){
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }
});
