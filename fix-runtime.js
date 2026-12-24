(() => {
  const STYLE_ID = "ah-runtime-guard-style";
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
      [data-auth-modal], dialog[open], .modal.show, .auth-modal,
      [data-auth-modal] *, dialog[open] *, .modal.show *, .auth-modal * {
        pointer-events: auto !important;
      }
      input, textarea, select {
        pointer-events: auto !important;
        touch-action: manipulation;
      }
    `;
    document.head.appendChild(st);
  }

  // حماية حقول الإدخال من أي مسح خارجي أثناء التركيز أو الكتابة
  const protectActiveField = () => {
    const el = document.activeElement;
    if (!el || !/^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName)) return;
    if (el.dataset.ahGuarded) return;
    el.dataset.ahGuarded = "1";

    let lastGood = el.value;
    const onInput = () => { lastGood = el.value; };
    const onBlur = () => { lastGood = el.value; };
    el.addEventListener("input", onInput, true);
    el.addEventListener("change", onInput, true);
    el.addEventListener("blur", onBlur, true);

    const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    if (desc && desc.set && !el.__ahValPatched) {
      el.__ahValPatched = true;
      Object.defineProperty(el, "value", {
        get() { return desc.get.call(this); },
        set(v) {
          // تجاهل التفريغ المفاجئ أثناء التركيز إلا إذا كان المستخدم نفسه يمسح
          if (document.activeElement === this && v === "" && lastGood && lastGood.includes("@")) {
            return;
          }
          lastGood = v;
          return desc.set.call(this, v);
        },
        configurable: true
      });
    }
  };

  document.addEventListener("focusin", protectActiveField, true);
  document.addEventListener("pointerdown", (e) => {
    const target = e.target?.closest?.("input, textarea, button, [role='button']");
    if (target) {
      target.style.pointerEvents = "auto";
    }
  }, true);
})();
