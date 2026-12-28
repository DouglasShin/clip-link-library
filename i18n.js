// Shared by the library page and MV3 service worker.
const BROWSER_LOCALE = chrome.i18n.getUILanguage();
const UI_LANGUAGE = /^zh-(?:TW|Hant)(?:-|$)/i.test(BROWSER_LOCALE) ? "zh-TW"
  : /^zh-(?:CN|Hans)(?:-|$)/i.test(BROWSER_LOCALE) ? "zh-CN"
  : /^ja(?:-|$)/i.test(BROWSER_LOCALE) ? "ja"
  : /^ko(?:-|$)/i.test(BROWSER_LOCALE) ? "ko" : "en";
const UI_LOCALE = UI_LANGUAGE === "ko" ? "ko-KR"
  : /^en(?:-|$)/i.test(BROWSER_LOCALE) ? BROWSER_LOCALE : UI_LANGUAGE;
const uiNumber = new Intl.NumberFormat(UI_LOCALE, { useGrouping: UI_LANGUAGE !== "ko" });

function msg(key, ...values){
  return chrome.i18n.getMessage(key, values.map(v=>typeof v === "number" ? uiNumber.format(v) : String(v)));
}

function htmlMsg(key, ...values){
  return escapeHtml(msg(key, ...values));
}

function localizePage(){
  document.documentElement.lang = UI_LANGUAGE;
  const translate = text => text.replace(/__MSG_(\w+)__/g, (_, key)=>msg(key));
  const nodes = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while(nodes.nextNode()){
    const node = nodes.currentNode;
    if(node.data.includes("__MSG_")) node.data = translate(node.data);
  }
  for(const el of document.querySelectorAll("[aria-label], [placeholder], [title]")){
    for(const attribute of ["aria-label", "placeholder", "title"]){
      const value = el.getAttribute(attribute);
      if(value?.includes("__MSG_")) el.setAttribute(attribute, translate(value));
    }
  }
  const version = "v" + chrome.runtime.getManifest().version;
  document.querySelectorAll(".clip-version, #aboutVersion").forEach(el=>el.textContent=version);
  document.body.hidden = false;
}
