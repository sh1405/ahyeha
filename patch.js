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

(() => {
  const ADMIN_EMAIL = "foooz1448@gmail.com";
  const SINGLE_PANEL_ID = "ah-single-admin-panel";
  const MEMBER_BOX_ID = "ah-member-inbox-patch";
  const STYLE_ID = "ah-single-admin-style";
  const PUBLIC_FEED_ID = "ah-live-approved-feed";

  const COUNTRY_COORDS = {
    "السعودية": [23.8859, 45.0792],
    "مصر": [26.8206, 30.8025],
    "الإمارات": [23.4241, 53.8478],
    "الكويت": [29.3117, 47.4818],
    "قطر": [25.3548, 51.1839],
    "البحرين": [26.0667, 50.5577],
    "عمان": [21.4735, 55.9754],
    "الأردن": [30.5852, 36.2384],
    "المغرب": [31.7917, -7.0926],
    "الجزائر": [28.0339, 1.6596],
    "تونس": [33.8869, 9.5375],
    "تركيا": [38.9637, 35.2433],
    "إندونيسيا": [-0.7893, 113.9213],
    "ماليزيا": [4.2105, 101.9758]
  };

  const esc = (s = "") =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const getSb = () => {
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb) return window.sb;
    for (const k of Object.keys(window)) {
      const v = window[k];
      if (v && typeof v === "object" && typeof v.from === "function" && v.auth) return v;
    }
    return null;
  };

  const isUserTypingInAuth = () => {
    const active = document.activeElement;
    if (!active) return false;
    const tag = (active.tagName || "").toLowerCase();
    if (tag !== "input" && tag !== "textarea") return false;
    const container = active.closest("div,section,dialog,form");
    const txt = container?.textContent || "";
    return txt.includes("البريد الإلكتروني") || txt.includes("كلمة المرور") || txt.includes("حساب أحيها");
  };

  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
      #${SINGLE_PANEL_ID},#${MEMBER_BOX_ID}{margin-top:12px;padding:12px;border:1px solid #cbd5e1;border-radius:14px;background:#f8fafc;direction:rtl;text-align:right;font-size:12px;pointer-events:auto}
      .ah-nav{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
      .ah-nav button{padding:6px 10px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:12px}
      .ah-nav button.active{background:#0f766e;color:#fff;border-color:#0f766e}
      .ah-card{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:9px;margin-top:8px}
      .ah-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
      .ah-btn{padding:6px 10px;border:0;border-radius:8px;color:#fff;cursor:pointer;font-size:12px}
      .ah-ok{background:#15803d}.ah-no{background:#b91c1c}.ah-ed{background:#1d4ed8}.ah-rs{background:#0f766e}
      .ah-in,.ah-ta{width:100%;margin-top:6px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;box-sizing:border-box}
      .ah-delbox{margin-top:8px;padding:8px;border:1px dashed #dc2626;border-radius:9px;background:#fef2f2}
      #${PUBLIC_FEED_ID}{margin:12px auto;max-width:1100px;padding:12px;border:1px solid #cbd5e1;border-radius:14px;background:#f8fafc;direction:rtl;text-align:right;font-size:12px}
      .ah-pub-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;margin-top:8px}
      .ah-pub-badge{display:inline-block;padding:2px 7px;border-radius:999px;background:#ecfdf5;color:#0f766e;font-size:11px;margin-bottom:4px}
      .ah-highlight-sync{outline:2px solid #0f766e!important;outline-offset:3px;transition:outline-offset .25s ease}
      [data-auth-modal],dialog[open],.modal.show,.auth-modal{pointer-events:auto!important}
      [data-auth-modal] input,dialog[open] input,.modal.show input,.auth-modal input{pointer-events:auto!important;position:relative;z-index:2}
    `;
    document.head.appendChild(st);
  }

  const cleanupDuplicatesAndReset = () => {
    document.querySelectorAll("input").forEach((inp) => {
      if (document.activeElement === inp) return;
      const v = (inp.value || "").trim();
      if (v === "1405" && inp.defaultValue === "1405") {
        inp.value = "";
        inp.defaultValue = "";
        inp.removeAttribute("value");
      }
    });

    document.querySelectorAll("div,section,dialog").forEach((el) => {
      if (el.contains(document.activeElement)) return;
      const t = el.textContent || "";
      if (t.includes("بوابة إدارية سرية") && t.includes("دخول الإدارة")) el.remove();
    });

    document
      .querySelectorAll(
        "#ahyeaha-admin-panel,#ah-sunan-workflow-panel,#ah-admin-reply-box,#ah-member-msg-box,#ah-member-sunan-status,#ah-full-admin-controls,#ah-reset-counters"
      )
      .forEach((el) => el.remove());

    document.querySelectorAll("div,section").forEach((el) => {
      if (el.contains(document.activeElement)) return;
      const t = (el.textContent || "").trim();
      if ((t.startsWith("تصفير العدادات") || t.includes("تصفير العدادات: لن يتم")) && el.offsetHeight < 220) {
        el.remove();
      }
    });

    [...document.querySelectorAll(`#${SINGLE_PANEL_ID}`)].slice(1).forEach((p) => p.remove());
    [...document.querySelectorAll(`#${MEMBER_BOX_ID}`)].slice(1).forEach((b) => b.remove());
    [...document.querySelectorAll(`#${PUBLIC_FEED_ID}`)].slice(1).forEach((f) => f.remove());
  };

  const safeSelect = async (sb, table) => {
    if (!sb) return [];
    let r = await sb.from(table).select("*").order("created_at", { ascending: false });
    if (r.error) r = await sb.from(table).select("*");
    return r.error ? [] : r.data || [];
  };

  const getCurrentUserEmail = async (sb) => {
    try {
      const r = await sb?.auth?.getUser?.();
      const em = r?.data?.user?.email || "";
      if (em) return em.trim().toLowerCase();
    } catch (_) {}
    return "";
  };

  const notifyMember = async (sb, email, message, reply, status) => {
    if (!sb || !email) return;
    await sb.from("member_messages").insert([{ user_email: email, message, admin_reply: reply, status }]);
  };

  const resolveCoords = (chain) => {
    if (typeof chain.lat === "number" && typeof chain.lng === "number") return [chain.lat, chain.lng];
    const country = (chain.country || "").trim();
    for (const [k, coords] of Object.entries(COUNTRY_COORDS)) {
      if (country.includes(k)) return coords;
    }
    return null;
  };

  const findSectionByKeywords = (keywords) => {
    const els = [...document.querySelectorAll("section,div,article")].filter((el) => {
      if (el.id === SINGLE_PANEL_ID || el.id === MEMBER_BOX_ID || el.id === PUBLIC_FEED_ID) return false;
      const h = el.offsetHeight || 0;
      if (h < 120 || h > window.innerHeight * 2.5) return false;
      const head = (el.querySelector("h1,h2,h3,h4")?.textContent || el.textContent || "").slice(0, 140);
      return keywords.some((kw) => head.includes(kw));
    });
    els.sort((a, b) => (a.offsetHeight || 0) - (b.offsetHeight || 0));
    return els[0] || null;
  };

  const injectIntoNativeSections = (sunan, chains, focusItem) => {
    const libraryEl = findSectionByKeywords(["مكتبة السنن", "السنن"]);
    const chainsEl = findSectionByKeywords(["السلاسل", "سلاسل السنن"]);
    const mapEl = findSectionByKeywords(["خريطة العالم", "الخريطة"]);

    const syncHook = window.AhyeahaPublicSync || window.__AHYEAHA_SYNC__;
    if (typeof syncHook === "function") {
      try { syncHook({ sunan, chains, focusItem }); } catch (_) {}
    }

    const pins = chains
      .map((c) => {
        const coords = resolveCoords(c);
        return {
          id: c.id,
          title: c.title || c.name || "سلسلة",
          country: c.country || "",
          count: Number(c.count ?? 0),
          lat: coords ? coords[0] : null,
          lng: coords ? coords[1] : null
        };
      })
      .filter((p) => p.lat !== null || p.country);

    window.__AHYEAHA_MAP_PINS__ = pins;

    if (window.ahyeahaMap && typeof window.ahyeahaMap.setPins === "function") {
      try { window.ahyeahaMap.setPins(pins); } catch (_) {}
    }
    if (focusItem && mapEl && typeof window.L === "object") {
      const coords = resolveCoords(focusItem);
      if (coords && window.__ahLeafletMap && typeof window.__ahLeafletMap.setView === "function") {
        try { window.__ahLeafletMap.setView(coords, 4); } catch (_) {}
      }
    }

    if (focusItem) {
      [libraryEl, chainsEl, mapEl].filter(Boolean).forEach((el) => {
        el.classList.add("ah-highlight-sync");
        setTimeout(() => el.classList.remove("ah-highlight-sync"), 2200);
      });
    }
    return { libraryEl, chainsEl, mapEl, pins };
  };

  const interactWithSunnah = async (sb, item, action) => {
    const email = await getCurrentUserEmail(sb);
    const nextCount = Number(item.count ?? 1) + 1;

    if (action === "revive" || action === "join") {
      if (sb && item.id && !String(item.id).startsWith("local-")) {
        await sb.from("chains").update({ count: nextCount }).eq("id", item.id);
      }
      item.count = nextCount;
      if (sb && email) {
        await sb.from("member_messages").insert([
          {
            user_email: email,
            message: `${action === "revive" ? "إحياء سنة" : "انضمام لسلسلة"}: ${item.title || ""}`,
            status: "member_interaction"
          }
        ]);
      }
      return `تم تسجيل تفاعلك (العداد: ${nextCount}).`;
    }

    if (action === "share") {
      const url = `${location.origin}${location.pathname}?sunnah=${encodeURIComponent(item.id || item.title || "")}`;
      try { await navigator.clipboard?.writeText(url); } catch (_) {}
      return "تم نسخ رابط السنة للمشاركة.";
    }
    return "";
  };

  const renderPublicFeed = (sb, sunan, chains, focusItem) => {
    const { libraryEl, chainsEl, mapEl, pins } = injectIntoNativeSections(sunan, chains, focusItem);
    const anchor = libraryEl || chainsEl || document.querySelector("main") || document.body;
    if (!anchor) return;

    let feed = document.getElementById(PUBLIC_FEED_ID);
    if (!feed) {
      feed = document.createElement("section");
      feed.id = PUBLIC_FEED_ID;
      anchor.insertAdjacentElement("afterend", feed);
    }

    const approvedList = (chains.length ? chains : sunan).slice(0, 12);
    const countriesSummary = [...new Set(pins.map((p) => p.country).filter(Boolean))].join("، ") || "عالمي";

    feed.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <div>
          <span class="ah-pub-badge">معتمد ومنشور تلقائياً</span>
          <strong>مكتبة السنن المعتمدة والسلاسل وخريطة العالم</strong>
          <div style="color:#475569;margin-top:2px">الدول/النقاط على الخريطة: ${esc(countriesSummary)} (${pins.length})</div>
        </div>
        <div class="ah-row" style="margin-top:0">
          ${libraryEl ? `<button type="button" class="ah-btn ah-rs" data-go="lib">مكتبة السنن</button>` : ""}
          ${chainsEl ? `<button type="button" class="ah-btn ah-ed" data-go="chains">حقل السلاسل</button>` : ""}
          ${mapEl ? `<button type="button" class="ah-btn ah-ok" data-go="map">خريطة العالم</button>` : ""}
        </div>
      </div>
      <div class="ah-pub-grid">
        ${
          approvedList.length
            ? approvedList
                .map(
                  (item, idx) => `
                <div class="ah-card" data-idx="${idx}">
                  <div><strong>${esc(item.title || item.name || "سنة محيية")}</strong></div>
                  <div style="color:#475569">${esc(item.country || "عام")} — العداد: <span class="ah-cnt">${esc(item.count ?? 1)}</span></div>
                  ${item.details ? `<div style="margin-top:4px">${esc(item.details)}</div>` : ""}
                  <div class="ah-row">
                    <button type="button" class="ah-btn ah-ok" data-int="revive">أحييتها</button>
                    <button type="button" class="ah-btn ah-ed" data-int="join">انضمام للسلسلة</button>
                    <button type="button" class="ah-btn ah-rs" data-int="share">مشاركة</button>
                  </div>
                  <div class="ah-int-st" style="margin-top:5px;color:#0f766e"></div>
                </div>
              `
                )
                .join("")
            : `<div class="ah-card">لا توجد سنن معتمدة منشورة بعد.</div>`
        }
      </div>
    `;

    feed.querySelector('[data-go="lib"]')?.addEventListener("click", () => libraryEl?.scrollIntoView({ behavior: "smooth", block: "start" }));
    feed.querySelector('[data-go="chains"]')?.addEventListener("click", () => chainsEl?.scrollIntoView({ behavior: "smooth", block: "start" }));
    feed.querySelector('[data-go="map"]')?.addEventListener("click", () => mapEl?.scrollIntoView({ behavior: "smooth", block: "start" }));

    feed.querySelectorAll(".ah-card[data-idx]").forEach((card) => {
      const idx = Number(card.getAttribute("data-idx"));
      const item = approvedList[idx];
      const stEl = card.querySelector(".ah-int-st");
      const cntEl = card.querySelector(".ah-cnt");
      card.querySelectorAll("[data-int]").forEach((btn) => {
        btn.onclick = async () => {
          const act = btn.getAttribute("data-int");
          const msg = await interactWithSunnah(sb, item, act);
          if (cntEl) cntEl.textContent = String(item.count ?? 1);
          if (stEl) stEl.textContent = msg;
        };
      });
    });

    if (focusItem) {
      const target = libraryEl || chainsEl || feed;
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const syncWorldMapAndLists = async (sb, focusItem = null) => {
    const [sunan, chains] = sb
      ? await Promise.all([safeSelect(sb, "sunan"), safeSelect(sb, "chains")])
      : [window.__AHYEAHA_APPROVED_SUNAN__ || [], window.__AHYEAHA_CHAINS__ || []];

    const mergedSunan = focusItem ? [focusItem, ...sunan.filter((x) => x.id !== focusItem.id)] : sunan;
    const mergedChains = focusItem ? [focusItem, ...chains.filter((x) => x.id !== focusItem.id)] : chains;

    window.__AHYEAHA_APPROVED_SUNAN__ = mergedSunan;
    window.__AHYEAHA_CHAINS__ = mergedChains;

    renderPublicFeed(sb, mergedSunan, mergedChains, focusItem);

    window.dispatchEvent(
      new CustomEvent("ahyeaha:revived-sunnah", {
        detail: {
          sunan: mergedSunan,
          chains: mergedChains,
          pins: window.__AHYEAHA_MAP_PINS__ || [],
          focusItem: focusItem || null
        }
      })
    );
  };

  const publishApproved = async (sb, row, note) => {
    const title = row?.title || row?.name || "سنة محيية";
    const details = row?.details || row?.description || "";
    const country = row?.country || row?.region || "";
    const email = row?.user_email || row?.author_email || "";
    const coords = resolveCoords(row || {});

    const publishedRecord = {
      id: row?.id || `local-${Date.now()}`,
      title,
      details,
      country,
      owner_email: email,
      status: "active",
      count: 1,
      lat: coords ? coords[0] : null,
      lng: coords ? coords[1] : null
    };

    if (sb) {
      const insSunan = await sb.from("sunan").insert([
        { title, details, country, status: "approved", author_email: email, source_pending_id: row?.id }
      ]);
      if (insSunan.error) return { ok: false, msg: "تعذر النشر في جدول sunan (تحققي من الأعمدة وRLS)." };

      const insChain = await sb.from("chains").insert([{ title, country, owner_email: email, status: "active", count: 1 }]);
      if (insChain.error) await sb.from("chains").insert([{ title, status: "active", count: 1 }]);

      await sb.from("pending_sunan").update({ status: "approved", admin_note: note, published_to_sunan: true }).eq("id", row.id);
      await notifyMember(sb, email, `اعتماد إحياء سنة: ${title}`, note, "approved");
    }

    await syncWorldMapAndLists(sb, publishedRecord);
    return { ok: true, msg: "تم الاعتماد والنشر والانتقال لمكتبة السنن والسلاسل وخريطة العالم." };
  };

  const hookPendingSubmission = (sb) => {
    if (window.__ahPendingHooked) return;
    window.__ahPendingHooked = true;

    document.addEventListener(
      "submit",
      async (e) => {
        const form = e.target;
        if (!(form instanceof HTMLFormElement)) return;
        const text = form.innerText || form.textContent || "";
        if (!text.includes("إحياء") && !text.includes("سنة") && !text.includes("اعتماد")) return;

        const email = await getCurrentUserEmail(sb);
        const titleInput = form.querySelector('input[name*="title"],input[placeholder*="عنوان"],input[placeholder*="سنة"],input[type="text"]');
        const countryInput = form.querySelector('input[name*="country"],input[placeholder*="دولة"],input[placeholder*="بلد"]');
        const detailsInput = form.querySelector("textarea");

        const title = (titleInput?.value || "").trim();
        if (!title || !sb) return;

        await sb.from("pending_sunan").insert([
          {
            title,
            country: (countryInput?.value || "").trim(),
            details: (detailsInput?.value || "").trim(),
            user_email: email || "member@unknown",
            status: "pending",
            deleted_at: null
          }
        ]);
      },
      true
    );
  };

  const findAccountModal = () => {
    const candidates = [...document.querySelectorAll("div,section,dialog")].filter((el) => {
      const t = el.textContent || "";
      return t.includes("حساب أحيها") && el.offsetHeight > 220;
    });
    candidates.sort((a, b) => a.offsetHeight - b.offsetHeight);
    return candidates[0] || null;
  };

  const renderAdminContent = async (panel, sb, tab) => {
    const body = panel.querySelector("#ah-panel-body");

    if (tab === "created") {
      const rows = (await safeSelect(sb, "chains")).filter(
        (c) => (c.owner_email || c.user_email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase()
      );
      body.innerHTML = rows.length
        ? rows.map((c) => `<div class="ah-card"><strong>${esc(c.title || c.name || "سلسلة")}</strong><div>العداد: ${esc(c.count ?? 0)}</div></div>`).join("")
        : `<div class="ah-card">لا توجد سلاسل منشأة بحسابك حالياً.</div>`;
      return;
    }

    if (tab === "joined") {
      const rows = (await safeSelect(sb, "chains")).filter(
        (c) => (c.owner_email || c.user_email || "").toLowerCase() !== ADMIN_EMAIL.toLowerCase()
      );
      body.innerHTML = rows.length
        ? rows
            .map(
              (c) =>
                `<div class="ah-card"><strong>${esc(c.title || c.name || "سلسلة")}</strong>${c.country ? ` — ${esc(c.country)}` : ""}<div>العداد: ${esc(c.count ?? 0)}</div></div>`
            )
            .join("")
        : `<div class="ah-card">لا توجد سلاسل مشارك بها حالياً.</div>`;
      return;
    }

    if (tab === "requests") {
      const rows = (await safeSelect(sb, "pending_sunan")).filter((r) => !r.deleted_at);
      const list = rows.length
        ? rows
        : [
            {
              id: "preview-1",
              title: "طلب إحياء سنة (معاينة)",
              country: "السعودية",
              user_email: "member@example.com",
              admin_note: "",
              __preview: true
            }
          ];

      body.innerHTML = list
        .map(
          (r) => `
          <div class="ah-card" data-id="${esc(r.id)}">
            <div><strong>${esc(r.title || r.name || "طلب إحياء سنة")}</strong>${r.country ? ` — ${esc(r.country)}` : ""}</div>
            <div>المرسل: ${esc(r.user_email || r.author_email || "عضو")}</div>
            <textarea class="ah-ta ah-note" rows="2" placeholder="اكتبي طلب التعديل أو سبب الرفض للعضو...">${esc(r.admin_note || "")}</textarea>
            <div class="ah-row">
              <button type="button" class="ah-btn ah-ok" data-act="approve">اعتماد</button>
              <button type="button" class="ah-btn ah-no" data-act="reject">رفض</button>
              <button type="button" class="ah-btn ah-ed" data-act="edit">طلب تعديل</button>
            </div>
            <div class="ah-delbox">
              <div>للحذف اكتبِ <strong>احذف</strong>:</div>
              <input class="ah-in ah-del-word" type="text" placeholder="احذف" />
              <button type="button" class="ah-btn ah-no" data-act="del" style="margin-top:6px">حذف</button>
            </div>
            <div class="ah-st" style="margin-top:6px;color:#0f766e">${r.__preview ? "بطاقة معاينة (لا توجد طلبات معلقة في pending_sunan)." : ""}</div>
          </div>
        `
        )
        .join("");

      body.querySelectorAll(".ah-card").forEach((card) => {
        const id = card.getAttribute("data-id");
        const row = list.find((x) => String(x.id) === String(id));
        const email = row?.user_email || row?.author_email || "";
        const title = row?.title || row?.name || "طلب إحياء سنة";
        const noteEl = card.querySelector(".ah-note");
        const stEl = card.querySelector(".ah-st");

        const guardPreview = () => {
          if (!row?.__preview) return false;
          stEl.textContent = "هذا طلب معاينة فقط ولن يغيّر قاعدة البيانات.";
          return true;
        };

        card.querySelector('[data-act="approve"]').onclick = async () => {
          if (guardPreview()) return;
          const note = noteEl.value.trim() || "تم اعتماد إحياء السنة ونشرها.";
          const res = await publishApproved(sb, row, note);
          stEl.textContent = res.msg;
          if (res.ok) renderAdminContent(panel, sb, tab);
        };
        card.querySelector('[data-act="reject"]').onclick = async () => {
          if (guardPreview() || !sb) return;
          const note = noteEl.value.trim() || "مرفوض من الإدارة.";
          await sb.from("pending_sunan").update({ status: "rejected", admin_note: note }).eq("id", id);
          await notifyMember(sb, email, `رفض: ${title}`, note, "rejected");
          stEl.textContent = "تم الرفض وإبلاغ العضو.";
          renderAdminContent(panel, sb, tab);
        };
        card.querySelector('[data-act="edit"]').onclick = async () => {
          if (guardPreview() || !sb) return;
          const note = noteEl.value.trim();
          if (!note) {
            stEl.textContent = "اكتبي طلب التعديل أولاً.";
            return;
          }
          await sb.from("pending_sunan").update({ status: "needs_edit", admin_note: note }).eq("id", id);
          await notifyMember(sb, email, `طلب تعديل: ${title}`, note, "needs_edit");
          stEl.textContent = "تم إرسال طلب التعديل للعضو.";
        };
        card.querySelector('[data-act="del"]').onclick = async () => {
          if (guardPreview() || !sb) return;
          if ((card.querySelector(".ah-del-word").value || "").trim() !== "احذف") {
            stEl.textContent = "يجب كتابة (احذف) للتأكيد.";
            return;
          }
          await sb.from("pending_sunan").update({ deleted_at: new Date().toISOString(), status: "deleted" }).eq("id", id);
          renderAdminContent(panel, sb, tab);
        };
      });
      return;
    }

    if (tab === "trash") {
      const trashed = (await safeSelect(sb, "pending_sunan")).filter((r) => r.deleted_at || r.status === "deleted");
      body.innerHTML = trashed.length
        ? trashed
            .map(
              (r) => `
            <div class="ah-card" data-id="${esc(r.id)}">
              <strong>${esc(r.title || r.name || "عنصر محذوف")}</strong>
              <div class="ah-row"><button type="button" class="ah-btn ah-rs ah-restore">استعادة المحذوفات</button></div>
            </div>
          `
            )
            .join("")
        : `<div class="ah-card">لا توجد عناصر محذوفة.</div>`;
      body.querySelectorAll(".ah-restore").forEach((btn) => {
        btn.onclick = async () => {
          if (!sb) return;
          const id = btn.closest(".ah-card").getAttribute("data-id");
          await sb.from("pending_sunan").update({ deleted_at: null, status: "pending" }).eq("id", id);
          renderAdminContent(panel, sb, tab);
        };
      });
      return;
    }

    const msgs = await safeSelect(sb, "member_messages");
    body.innerHTML =
      `
      <div class="ah-card">
        <strong>مراسلة عضو</strong>
        <input class="ah-in" id="ah-to-email" type="email" placeholder="بريد العضو" />
        <textarea class="ah-ta" id="ah-to-msg" rows="2" placeholder="اكتبي رسالتك للعضو..."></textarea>
        <button type="button" class="ah-btn ah-ed" id="ah-send-msg" style="margin-top:6px">إرسال</button>
        <div id="ah-msg-st" style="margin-top:5px;color:#0f766e"></div>
      </div>
    ` +
      (msgs.length
        ? msgs
            .map(
              (m) => `
          <div class="ah-card" data-mid="${esc(m.id)}">
            <div><strong>${esc(m.user_email || "عضو")}:</strong> ${esc(m.message || "")}</div>
            <input class="ah-in ah-rpl" type="text" value="${esc(m.admin_reply || "")}" placeholder="رد الإدارة..." />
            <button type="button" class="ah-btn ah-ok ah-save-rpl" style="margin-top:6px">إرسال الرد</button>
          </div>
        `
            )
            .join("")
        : `<div class="ah-card">لا توجد رسائل واردة.</div>`);

    body.querySelector("#ah-send-msg").onclick = async () => {
      if (!sb) return;
      const to = body.querySelector("#ah-to-email").value.trim();
      const txt = body.querySelector("#ah-to-msg").value.trim();
      if (!to || !txt) return;
      await notifyMember(sb, to, "رسالة من الإدارة", txt, "admin_message");
      body.querySelector("#ah-msg-st").textContent = "تم الإرسال.";
      body.querySelector("#ah-to-msg").value = "";
      renderAdminContent(panel, sb, tab);
    };
    body.querySelectorAll(".ah-save-rpl").forEach((btn) => {
      btn.onclick = async () => {
        if (!sb) return;
        const card = btn.closest(".ah-card");
        const mid = card.getAttribute("data-mid");
        const reply = card.querySelector(".ah-rpl").value.trim();
        await sb.from("member_messages").update({ admin_reply: reply, status: "replied" }).eq("id", mid);
        renderAdminContent(panel, sb, tab);
      };
    });
  };

  const mountMemberInbox = async (modal, sb, email) => {
    if (!sb || modal.querySelector(`#${MEMBER_BOX_ID}`)) return;
    const box = document.createElement("div");
    box.id = MEMBER_BOX_ID;
    box.innerHTML = `
      <div style="font-weight:700;margin-bottom:8px">مراسلة الإدارة وطلبات التعديل</div>
      <textarea id="ah-m-msg" rows="2" placeholder="اكتبي رسالتك للإدارة أو ردك على طلب التعديل..." class="ah-ta"></textarea>
      <button type="button" id="ah-m-send" class="ah-btn ah-rs" style="margin-top:6px">إرسال للإدارة</button>
      <div id="ah-m-status" style="margin-top:6px;color:#0f766e"></div>
      <div id="ah-m-thread" style="margin-top:8px"></div>
    `;
    modal.appendChild(box);

    const loadThread = async () => {
      const threadEl = box.querySelector("#ah-m-thread");
      const { data, error } = await sb
        .from("member_messages")
        .select("*")
        .eq("user_email", email)
        .order("created_at", { ascending: false });

      if (error || !data?.length) {
        threadEl.innerHTML = `<div class="ah-card">لا توجد رسائل أو طلبات تعديل بعد.</div>`;
        return;
      }

      threadEl.innerHTML = data
        .map(
          (m) => `
          <div class="ah-card">
            <div><strong>رسالتك:</strong> ${esc(m.message || "")}</div>
            ${m.admin_reply ? `<div style="margin-top:4px;color:#0f766e"><strong>رد الإدارة / طلب التعديل:</strong> ${esc(m.admin_reply)}</div>` : ""}
          </div>
        `
        )
        .join("");
    };

    box.querySelector("#ah-m-send").onclick = async () => {
      const ta = box.querySelector("#ah-m-msg");
      const st = box.querySelector("#ah-m-status");
      const msg = (ta.value || "").trim();
      if (!msg) {
        st.textContent = "اكتبي الرسالة أولاً.";
        return;
      }
      const { error } = await sb.from("member_messages").insert([
        { user_email: email, message: msg, status: "member_message" }
      ]);
      if (error) {
        st.textContent = "تعذر الإرسال (تحققي من صلاحيات RLS على member_messages).";
        return;
      }
      ta.value = "";
      st.textContent = "تم إرسال رسالتك للإدارة.";
      loadThread();
    };

    loadThread();
  };

  let busy = false;
  const runOnce = async () => {
    if (busy || isUserTypingInAuth()) return;
    busy = true;
    try {
      cleanupDuplicatesAndReset();
      const sb = getSb();
      if (sb) hookPendingSubmission(sb);
      await syncWorldMapAndLists(sb);

      const modal = findAccountModal();
      if (!modal) return;

      const email = await getCurrentUserEmail(sb);
      const isAdmin =
        (modal.textContent || "").includes(ADMIN_EMAIL) ||
        email === ADMIN_EMAIL.toLowerCase();

      if (isAdmin) {
        let panel = modal.querySelector(`#${SINGLE_PANEL_ID}`);
        if (!panel) {
          panel = document.createElement("div");
          panel.id = SINGLE_PANEL_ID;
          panel.innerHTML = `
            <div class="ah-nav">
              <button type="button" class="active" data-t="created">سلاسلي المنشأة</button>
              <button type="button" class="ah-btn ah-nav-btn" data-t="joined">سلاسلي المشارك بها</button>
              <button type="button" data-t="requests">طلبات إحياء سنة</button>
              <button type="button" data-t="trash">استعادة المحذوفات</button>
              <button type="button" data-t="mail">مراسلة الأعضاء</button>
            </div>
            <div id="ah-panel-body">جاري التحميل...</div>
          `;
          panel.querySelectorAll(".ah-nav button").forEach((b) => b.classList.remove("ah-btn", "ah-nav-btn"));
          panel.querySelector('.ah-nav button[data-t="created"]').classList.add("active");
          modal.appendChild(panel);

          let currentTab = "created";
          panel.querySelectorAll(".ah-nav button").forEach((btn) => {
            btn.onclick = () => {
              panel.querySelectorAll(".ah-nav button").forEach((b) => b.classList.remove("active"));
              btn.classList.add("active");
              currentTab = btn.getAttribute("data-t");
              renderAdminContent(panel, sb, currentTab);
            };
          });
          await renderAdminContent(panel, sb, currentTab);
        }
      } else if (email) {
        await mountMemberInbox(modal, sb, email);
      }
    } finally {
      busy = false;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runOnce, { once: true });
  } else {
    runOnce();
  }
  const obs = new MutationObserver(() => {
    if (isUserTypingInAuth()) return;
    clearTimeout(window.__ahPatchTimer);
    window.__ahPatchTimer = setTimeout(runOnce, 400);
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
})();

(() => {
  const ADMIN_EMAIL = "foooz1448@gmail.com";

  const purgeAdminUi = () => {
    document
      .querySelectorAll(
        "#ah-single-admin-panel, #ah-member-inbox-patch, [data-ah-admin-panel='1']"
      )
      .forEach((el) => el.remove());

    document.querySelectorAll("div, section, dialog").forEach((el) => {
      const txt = el.textContent || "";
      const hasAdminControls =
        txt.includes("طلبات إحياء سنة") &&
        txt.includes("استعادة المحذوفات") &&
        txt.includes("مراسلة الأعضاء");
      const hasLoginForm =
        !!el.querySelector("input[type='password']") || txt.includes("كلمة المرور");
      if (hasAdminControls && hasLoginForm) {
        el.querySelectorAll("[id*='admin'], [class*='admin-panel']").forEach((node) => {
          if (!node.querySelector("input[type='password']")) node.remove();
        });
      }
    });
  };

  const getSb = () =>
    window.supabaseClient ||
    window.sb ||
    Object.values(window).find(
      (v) => v && typeof v === "object" && typeof v.from === "function" && v.auth
    );

  const syncAuthGuard = async () => {
    const sb = getSb();
    if (!sb?.auth) return;

    try {
      const { data } = await sb.auth.getUser();
      const email = (data?.user?.email || "").trim().toLowerCase();
      if (!email || email !== ADMIN_EMAIL.toLowerCase()) {
        purgeAdminUi();
      }
    } catch (_) {
      purgeAdminUi();
    }

    if (!window.__ahAuthListenerBound && typeof sb.auth.onAuthStateChange === "function") {
      window.__ahAuthListenerBound = true;
      sb.auth.onAuthStateChange((event, session) => {
        const email = (session?.user?.email || "").trim().toLowerCase();
        if (event === "SIGNED_OUT" || !email || email !== ADMIN_EMAIL.toLowerCase()) {
          purgeAdminUi();
        }
      });
    }
  };

  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target?.closest?.("button, a, [role='button']");
      const label = (btn?.textContent || "").trim();
      if (/خروج|تسجيل الخروج|logout|sign out/i.test(label)) {
        setTimeout(purgeAdminUi, 50);
        setTimeout(purgeAdminUi, 400);
      }
    },
    true
  );

  const obs = new MutationObserver(() => {
    syncAuthGuard();
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });

  syncAuthGuard();
})();
