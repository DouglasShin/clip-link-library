try{
  var c = document.documentElement.dataset.themeSource === "system" ? "system"
    : localStorage.getItem("clip-theme") || "system";
  var t = (c === "dark" || c === "light") ? c
    : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", t);
}catch(e){}
