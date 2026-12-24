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
