// When these pages are shown as tabs inside a demo viewer (another page that frames them), a link
// meant for another window can't open one: ask the viewer to switch tabs instead. Opened directly,
// as on the clerk's Mac, links work as usual and this does nothing.
if (window.parent !== window) {
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[target]");
    if (!a) return;
    e.preventDefault();
    window.parent.postMessage({ kfGo: a.getAttribute("target"), href: a.getAttribute("href") }, "*");
  });
}
