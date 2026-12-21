/* Shared by the toolbar dashboard, library and service worker. */
const WELCOME_SEEN_KEY = "clip-welcome-seen";
function hostOf(u){ try{ return new URL(u).hostname.replace(/^www\./,""); }catch(e){ return u; } }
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
/* #해시와 끝 / 만 무시하고 ?쿼리는 유지한다 */
function normalizeUrl(u){ try{ const url = new URL(u); url.hash = ""; return url.toString().replace(/\/$/,""); }catch(e){ return u; } }


function canSavePage(url){ return /^https?:\/\//.test(url || ""); }
function findSavedPage(items, url){
  const id = ytIdFromUrl(url);
  if(id) return items.find(it=>(it.kind === "yt" || !it.kind) && it.id === id);
  const normalized = normalizeUrl(url);
  return items.find(it=>it.kind === "web" && normalizeUrl(it.url) === normalized);
}
