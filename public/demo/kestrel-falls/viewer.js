// Links between the three pages open in the same tab, so the browser's Back button returns to the
// page before. When the pages are shown as tabs inside a demo viewer (another page that frames
// them), a link to another of the pages asks the viewer to switch to that tab instead. Opened
// directly, this does nothing.
if (window.parent !== window) {
  const here = location.pathname.split("/").pop();
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]");
    const href = a && a.getAttribute("href");
    const m = href && /^(portal|parcels|code)\.html/.exec(href);
    if (!m || m[0] === here) return;
    e.preventDefault();
    window.parent.postMessage({ kfGo: m[1], href }, "*");
  });
}
