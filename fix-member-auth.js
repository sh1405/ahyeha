(() => {
  const ADMIN_EMAIL = "foooz1448@gmail.com";

  const getSb = () =>
    window.supabaseClient ||
    window.sb ||
    Object.values(window).find(
      (v) => v && typeof v === "object" && typeof v.from === "function" && v.auth
    );

  const unlockAuthForm = () => {
    const scope = document.body;
    if (!scope) return;

    // فك أي تعطيل أو حجب عن حقول وأزرار الدخول للأعضاء
    scope
      .querySelectorAll(
        "form input, form button, [data-auth-modal] input, [data-auth-modal] button, dialog[open] input, dialog[open] button"
      )
      .forEach((el) => {
        if (el.dataset.ahForceDisabled === "1") return;
        el.disabled = false;
        el.removeAttribute("aria-disabled");
        el.style.pointerEvents = "auto";
        el.style.opacity = "";
      });
  };

  const findEmailAndCodeInputs = (root) => {
    const inputs = [...root.querySelectorAll("input")];
    const emailInput =
      inputs.find((i) => /email/i.test(i.type) || /بريد|email|mail/i.test(i.name + i.placeholder + i.id)) ||
      null;
    const codeInput =
      inputs.find(
        (i) =>
          i !== emailInput &&
          !/password/i.test(i.type) &&
          (/otp|code|token|key|مفتاح|رمز|تحقق/i.test(i.name + i.placeholder + i.id + (i.getAttribute("autocomplete") || "")) ||
            (i.maxLength >= 4 && i.maxLength <= 8))
      ) || null;
    const passInput = inputs.find((i) => /password/i.test(i.type)) || null;
    return { emailInput, codeInput, passInput };
  };

  const bindOtpAndMagicFallback = () => {
    if (window.__ahMemberAuthBound) return;
    window.__ahMemberAuthBound = true;

    document.addEventListener(
      "click",
      async (e) => {
        const btn = e.target?.closest?.("button, [role='button']");
        if (!btn) return;
        const label = (btn.textContent || "").trim();

        const container =
          btn.closest("form, [data-auth-modal], dialog[open], div, section") || document.body;
        const { emailInput, codeInput } = findEmailAndCodeInputs(container);
        const email = (emailInput?.value || "").trim();
        const code = (codeInput?.value || "").trim();

        const sb = getSb();
        if (!sb?.auth) return;

        // إرسال رمز التحقق / المفتاح للبريد
        if (/إرسال.*(رمز|كود|مفتاح|تحقق)|send.*(otp|code)|magic/i.test(label) && email) {
          if (btn.dataset.ahHandledOtp === "1") return;
          if (typeof sb.auth.signInWithOtp === "function") {
            const { error } = await sb.auth.signInWithOtp({
              email,
              options: { shouldCreateUser: true }
            });
            if (!error) {
              btn.dataset.ahStatus = "sent";
            }
          }
        }

        // تأكيد الرمز / المفتاح المدخل
        if (/تأكيد|تحقق.*(رمز|كود|مفتاح)|verify/i.test(label) && email && code) {
          if (typeof sb.auth.verifyOtp === "function") {
            await sb.auth.verifyOtp({
              email,
              token: code,
              type: "email"
            });
          }
        }
      },
      true
    );
  };

  const enforceAdminIsolation = async () => {
    const sb = getSb();
    let email = "";
    try {
      const res = await sb?.auth?.getUser?.();
      email = (res?.data?.user?.email || "").trim().toLowerCase();
    } catch (_) {}

    if (email !== ADMIN_EMAIL.toLowerCase()) {
      document
        .querySelectorAll("#ah-single-admin-panel, [data-ah-admin-panel='1']")
        .forEach((el) => el.remove());
    }
  };

  const run = () => {
    unlockAuthForm();
    bindOtpAndMagicFallback();
    enforceAdminIsolation();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }

  let timer = null;
  const obs = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      unlockAuthForm();
      enforceAdminIsolation();
    }, 200);
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
})();
