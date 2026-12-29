// Report fixed categories only. Never serialize an event, message, URL or stack.
(() => {
  "use strict";
  const admin = location.pathname === "/admin.html";
  const areas = new Set("dashboard newInvoice invoices clients settings caseList staffManagement documentStudio wallet officeTools invoicePreview".split(" "));
  const kinds = new Set(["TypeError","RangeError","ReferenceError","SyntaxError"]);
  const recent = new Map();
  let sender, pending = [], sent = 0;
  function report(kind) {
    const page = document.querySelector("section.page:not(.hidden):not([hidden])")?.id;
    const area = admin ? "admin" : areas.has(page) ? page : "office";
    const key = area + ":" + kind, now = Date.now();
    if (sent >= 12 || (recent.has(key) && now - recent.get(key) < 60000)) return;
    recent.set(key, now);
    sent++;
    const item = {p_area:area,p_kind:kind};
    if (sender) sender(item);
    else pending.push(item);
  }
  window.addEventListener("error", e => {
    if (e.target === window) report(kinds.has(e.error?.name) ? e.error.name : "Script");
    else if (e.target?.tagName === "SCRIPT") report("ScriptLoad");
    else if (e.target?.tagName === "LINK" && e.target.rel === "stylesheet") report("StyleLoad");
  }, true);
  window.addEventListener("unhandledrejection", () => report("Promise"));
  function connect(client) {
    if (!client || sender) return;
    sender = async item => {
      try {
        if (!(await client.auth.getSession()).data?.session) return;
        await client.rpc("aop_record_error", item);
      } catch { /* reporting must never interrupt the office or retry itself */ }
    };
    pending.forEach(sender);
    pending = [];
  }
  if (admin) window.connectAdminDiagnostics = connect;
  else document.addEventListener("DOMContentLoaded", () => connect(window.officeSupabase), {once:true});
})();