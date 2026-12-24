(() => {
  const getSb = () =>
    window.supabaseClient ||
    window.sb ||
    Object.values(window).find(
      (v) => v && typeof v === "object" && typeof v.from === "function" && v.auth
    );

  const unlockMemberGate = () => {
    const roots = document.querySelectorAll(
      "form, [data-auth-modal], dialog[open], .modal.show, .auth-modal"
    );
    roots.forEach((root) => {
      root.style.pointerEvents = "auto";
      root.querySelectorAll("input, textarea, select, button, [role='button']").forEach((el) => {
        if (el.dataset.ahForceDisabled === "1") return;
        el.disabled = false;
        el.removeAttribute("disabled");
        el.removeAttribute("aria-disabled");
        el.style.pointerEvents = "auto";
        el.style.touchAction = "manipulation";
        el.style.opacity = "";
      });
    });
  };

  const findFields = (scope) => {
    const inputs = [...scope.querySelectorAll("input")];
    const emailEl =
      inputs.find(
        (i) =>
          /email/i.test(i.type) ||
          /email|mail|بريد/i.test(`${i.name} ${i.id} ${i.placeholder}`)
      ) || null;
    const passEl = inputs.find((i) => /password/i.test(i.type)) || null;
    const codeEl =
      inputs.find(
        (i) =>
          i !== emailEl &&
          i !== passEl &&
          /otp|code|token|key|رمز|كود|مفتاح|تحقق/i.test(
            `${i.name} ${i.id} ${i.placeholder} ${i.getAttribute("autocomplete") || ""}`
          )
      ) || null;
    return { emailEl, passEl, codeEl };
  };

  const bindMemberAuth = () => {
    if (window.__ahMemberGateBound) return;
    window.__ahMemberGateBound = true;

    document.addEventListener("focusin", (e) => {
      const el = e.target;
      if (!el || !/^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName)) return;
      el.disabled = false;
      el.removeAttribute("disabled");
      el.style.pointerEvents = "auto";
    }, true);

    document.addEventListener("click", async (e) => {
      const btn = e.target?.closest?.("button, [role='button']");
      if (!btn) return;
      const scope =
        btn.closest("form, [data-auth-modal], dialog[open], .auth-modal, div, section") ||
        document.body;
      const { emailEl, passEl, codeEl } = findFields(scope);
      const email = (emailEl?.value || "").trim();
      const password = passEl?.value || "";
      const code = (codeEl?.value || "").trim();
      const label = (btn.textContent || "").trim();
      const sb = getSb();
      if (!sb?.auth || !email) return;

      if (/إرسال.*(رمز|كود|مفتاح|تحقق)|send.*(otp|code)|magic/i.test(label) && !code) {
        if (typeof sb.auth.signInWithOtp === "function" && !btn.dataset.ahGateHandled) {
          btn.dataset.ahGateHandled = "1";
          await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
          setTimeout(() => delete btn.dataset.ahGateHandled, 1500);
        }
        return;
      }

      if (/تأكيد|تحقق|verify/i.test(label) && code) {
        if (typeof sb.auth.verifyOtp === "function") {
          await sb.auth.verifyOtp({ email, token: code, type: "email" });
        }
        return;
      }

      if (/دخول|تسجيل|login|sign in/i.test(label) && password && !btn.dataset.ahGateHandled) {
        const hasNativeHandler =
          btn.dataset.authBound === "1" || scope.dataset.authBound === "1";
        if (!hasNativeHandler && typeof sb.auth.signInWithPassword === "function") {
          btn.dataset.ahGateHandled = "1";
          await sb.auth.signInWithPassword({ email, password });
          setTimeout(() => delete btn.dataset.ahGateHandled, 1500);
        }
      }
    }, true);
  };

  unlockMemberGate();
  bindMemberAuth();

  let t = null;
  new MutationObserver(() => {
    clearTimeout(t);
    t = setTimeout(unlockMemberGate, 150);
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
