(function () {
  const cleanFooter = () => {
    const footer = document.querySelector("footer");
    if (!footer) return;
    footer.querySelectorAll('[data-admin-gate],[data-admin-portal],#admin-gate,#admin-portal,.admin-gate,.admin-portal,a[href*="admin"],button[id*="admin"],button[class*="admin"]').forEach((el) => el.remove());
    footer.querySelectorAll("a,button,div,span").forEach((el) => {
      const t = (el.textContent || "").trim();
      if (t.includes("بوابة الإدارة") || t.includes("لوحة الإدارة") || /admin\s*(gate|panel|portal)/i.test(t)) {
        (el.closest("a,button,li,[role='button']") || el).remove();
      }
    });
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", cleanFooter, { once: true });
  } else {
    cleanFooter();
  }
  new MutationObserver(cleanFooter).observe(document.documentElement, { childList: true, subtree: true });
})();

(() => {
  const killModal = () => {
    document.querySelectorAll("input").forEach((inp) => {
      if ((inp.value || "").includes("foooz1448@gmail.com") || (inp.value || "").trim() === "1405") {
        inp.value = "";
        inp.defaultValue = "";
        inp.removeAttribute("value");
      }
    });
    document.querySelectorAll("div, section, dialog").forEach((el) => {
      const t = el.textContent || "";
      if (t.includes("بوابة إدارية سرية") && t.includes("دخول الإدارة")) {
        el.remove();
      }
    });
  };
  killModal();
  new MutationObserver(killModal).observe(document.documentElement, { childList: true, subtree: true });
})();
