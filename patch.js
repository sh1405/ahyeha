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
  const STYLE_ID = "ah-single-admin-style";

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

  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
      #${SINGLE_PANEL_ID}{margin-top:12px;padding:12px;border:1px solid #cbd5e1;border-radius:14px;background:#f8fafc;direction:rtl;text-align:right;font-size:12px}
      .ah-nav{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
      .ah-nav button{padding:6px 10px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:12px}
      .ah-nav button.active{background:#0f766e;color:#fff;border-color:#0f766e}
      .ah-card{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:9px;margin-top:8px}
      .ah-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
      .ah-btn{padding:6px 10px;border:0;border-radius:8px;color:#fff;cursor:pointer;font-size:12px}
      .ah-ok{background:#15803d}.ah-no{background:#b91c1c}.ah-ed{background:#1d4ed8}.ah-rs{background:#0f766e}
      .ah-in,.ah-ta{width:100%;margin-top:6px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px}
      .ah-delbox{margin-top:8px;padding:8px;border:1px dashed #dc2626;border-radius:9px;background:#fef2f2}
    `;
    document.head.appendChild(st);
  }

  const cleanupDuplicatesAndReset = () => {
    document.querySelectorAll("input").forEach((inp) => {
      const v = (inp.value || "").trim();
      if (v.includes(ADMIN_EMAIL) || v === "1405") {
        inp.value = "";
        inp.defaultValue = "";
        inp.removeAttribute("value");
      }
    });
    document.querySelectorAll("div,section,dialog").forEach((el) => {
      const t = el.textContent || "";
      if (t.includes("بوابة إدارية سرية") && t.includes("دخول الإدارة")) el.remove();
    });

    document
      .querySelectorAll(
        "#ahyeaha-admin-panel,#ah-sunan-workflow-panel,#ah-admin-reply-box,#ah-member-msg-box,#ah-member-sunan-status,#ah-full-admin-controls,#ah-reset-counters"
      )
      .forEach((el) => el.remove());

    document.querySelectorAll("div,section").forEach((el) => {
      const t = (el.textContent || "").trim();
      if ((t.startsWith("تصفير العدادات") || t.includes("تصفير العدادات: لن يتم")) && el.offsetHeight < 220) {
        el.remove();
      }
    });

    const panels = [...document.querySelectorAll(`#${SINGLE_PANEL_ID}`)];
    panels.slice(1).forEach((p) => p.remove());
  };

  const safeSelect = async (sb, table) => {
    let r = await sb.from(table).select("*").order("created_at", { ascending: false });
    if (r.error) r = await sb.from(table).select("*");
    return r.error ? [] : r.data || [];
  };

  const notifyMember = async (sb, email, message, reply, status) => {
    if (!email) return;
    await sb.from("member_messages").insert([{ user_email: email, message, admin_reply: reply, status }]);
  };

  const syncWorldMapAndLists = async (sb) => {
    if (!sb) return;
    const [sunan, chains] = await Promise.all([safeSelect(sb, "sunan"), safeSelect(sb, "chains")]);
    window.__AHYEAHA_APPROVED_SUNAN__ = sunan;
    window.__AHYEAHA_CHAINS__ = chains;
    window.__AHYEAHA_MAP_PINS__ = chains
      .filter((c) => c.country || c.lat || c.lng)
      .map((c) => ({ title: c.title || c.name || "سلسلة", country: c.country || "", lat: c.lat ?? null, lng: c.lng ?? null }));
    window.dispatchEvent(
      new CustomEvent("ahyeaha:revived-sunnah", {
        detail: { sunan, chains, pins: window.__AHYEAHA_MAP_PINS__ }
      })
    );
  };

  const publishApproved = async (sb, row, note) => {
    const title = row?.title || row?.name || "سنة محيية";
    const details = row?.details || row?.description || "";
    const country = row?.country || row?.region || "";
    const email = row?.user_email || row?.author_email || "";

    const insSunan = await sb.from("sunan").insert([
      { title, details, country, status: "approved", author_email: email, source_pending_id: row?.id }
    ]);
    if (insSunan.error) return { ok: false, msg: "تعذر النشر في جدول sunan (تحققي من الأعمدة وRLS)." };

    const insChain = await sb.from("chains").insert([{ title, country, owner_email: email, status: "active", count: 1 }]);
    if (insChain.error) await sb.from("chains").insert([{ title, status: "active", count: 1 }]);

    await sb.from("pending_sunan").update({ status: "approved", admin_note: note, published_to_sunan: true }).eq("id", row.id);
    await notifyMember(sb, email, `اعتماد إحياء سنة: ${title}`, note, "approved");
    await syncWorldMapAndLists(sb);
    return { ok: true, msg: "تم الاعتماد والنشر في مكتبة السنن والسلاسل وخريطة العالم." };
  };

  const findAccountModal = () => {
    const candidates = [...document.querySelectorAll("div,section,dialog")].filter((el) => {
      const t = el.textContent || "";
      return t.includes("حساب أحيها") && t.includes(ADMIN_EMAIL) && el.offsetHeight > 260 && el.offsetHeight < window.innerHeight * 0.98;
    });
    candidates.sort((a, b) => a.offsetHeight - b.offsetHeight);
    return candidates[0] || null;
  };

  const renderPanelContent = async (panel, sb, tab) => {
    const body = panel.querySelector("#ah-panel-body");
    if (!sb) {
      body.innerHTML = `<div class="ah-card">تعذر الوصول لعميل Supabase.</div>`;
      return;
    }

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
      body.innerHTML = rows.length
        ? rows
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
              <div class="ah-st" style="margin-top:6px;color:#0f766e"></div>
            </div>
          `
            )
            .join("")
        : `<div class="ah-card">لا توجد طلبات إحياء سنة حالياً.</div>`;

      body.querySelectorAll(".ah-card").forEach((card) => {
        const id = card.getAttribute("data-id");
        const row = rows.find((x) => String(x.id) === String(id));
        const email = row?.user_email || row?.author_email || "";
        const title = row?.title || row?.name || "طلب إحياء سنة";
        const noteEl = card.querySelector(".ah-note");
        const stEl = card.querySelector(".ah-st");

        card.querySelector('[data-act="approve"]').onclick = async () => {
          const note = noteEl.value.trim() || "تم اعتماد إحياء السنة ونشرها.";
          const res = await publishApproved(sb, row, note);
          stEl.textContent = res.msg;
          if (res.ok) renderPanelContent(panel, sb, tab);
        };
        card.querySelector('[data-act="reject"]').onclick = async () => {
          const note = noteEl.value.trim() || "مرفوض من الإدارة.";
          await sb.from("pending_sunan").update({ status: "rejected", admin_note: note }).eq("id", id);
          await notifyMember(sb, email, `رفض: ${title}`, note, "rejected");
          stEl.textContent = "تم الرفض وإبلاغ العضو.";
          renderPanelContent(panel, sb, tab);
        };
        card.querySelector('[data-act="edit"]').onclick = async () => {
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
          if ((card.querySelector(".ah-del-word").value || "").trim() !== "احذف") {
            stEl.textContent = "يجب كتابة (احذف) للتأكيد.";
            return;
          }
          await sb.from("pending_sunan").update({ deleted_at: new Date().toISOString(), status: "deleted" }).eq("id", id);
          renderPanelContent(panel, sb, tab);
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
          const id = btn.closest(".ah-card").getAttribute("data-id");
          await sb.from("pending_sunan").update({ deleted_at: null, status: "pending" }).eq("id", id);
          renderPanelContent(panel, sb, tab);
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
      const to = body.querySelector("#ah-to-email").value.trim();
      const txt = body.querySelector("#ah-to-msg").value.trim();
      if (!to || !txt) return;
      await notifyMember(sb, to, "رسالة من الإدارة", txt, "admin_message");
      body.querySelector("#ah-msg-st").textContent = "تم الإرسال.";
      body.querySelector("#ah-to-msg").value = "";
      renderPanelContent(panel, sb, tab);
    };
    body.querySelectorAll(".ah-save-rpl").forEach((btn) => {
      btn.onclick = async () => {
        const card = btn.closest(".ah-card");
        const mid = card.getAttribute("data-mid");
        const reply = card.querySelector(".ah-rpl").value.trim();
        await sb.from("member_messages").update({ admin_reply: reply, status: "replied" }).eq("id", mid);
        renderPanelContent(panel, sb, tab);
      };
    });
  };

  let busy = false;
  const runOnce = async () => {
    if (busy) return;
    busy = true;
    try {
      cleanupDuplicatesAndReset();
      const sb = getSb();
      if (sb) await syncWorldMapAndLists(sb);

      const modal = findAccountModal();
      if (!modal) return;

      let panel = modal.querySelector(`#${SINGLE_PANEL_ID}`);
      if (!panel) {
        panel = document.createElement("div");
        panel.id = SINGLE_PANEL_ID;
        panel.innerHTML = `
          <div class="ah-nav">
            <button type="button" class="active" data-t="created">سلاسلي المنشأة</button>
            <button type="button" class="ah-nav-btn" data-t="joined">سلاسلي المشارك بها</button>
            <button type="button" data-t="requests">طلبات إحياء سنة</button>
            <button type="button" data-t="trash">استعادة المحذوفات</button>
            <button type="button" data-t="mail">مراسلة الأعضاء</button>
          </div>
          <div id="ah-panel-body">جاري التحميل...</div>
        `;
        modal.appendChild(panel);

        let currentTab = "created";
        panel.querySelectorAll(".ah-nav button").forEach((btn) => {
          btn.onclick = () => {
            panel.querySelectorAll(".ah-nav button").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            currentTab = btn.getAttribute("data-t");
            renderPanelContent(panel, sb, currentTab);
          };
        });
        await renderPanelContent(panel, sb, currentTab);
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
    clearTimeout(window.__ahPatchTimer);
    window.__ahPatchTimer = setTimeout(runOnce, 120);
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });
})();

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
          if (res.ok) renderPanelContent(panel, sb, tab);
        };
        card.querySelector('[data-act="reject"]').onclick = async () => {
          if (guardPreview()) return;
          const note = noteEl.value.trim() || "مرفوض من الإدارة.";
          await sb.from("pending_sunan").update({ status: "rejected", admin_note: note }).eq("id", id);
          await notifyMember(sb, email, `رفض: ${title}`, note, "rejected");
          stEl.textContent = "تم الرفض وإبلاغ العضو.";
          renderPanelContent(panel, sb, tab);
        };
        card.querySelector('[data-act="edit"]').onclick = async () => {
          if (guardPreview()) return;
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
          if (guardPreview()) return;
          if ((card.querySelector(".ah-del-word").value || "").trim() !== "احذف") {
            stEl.textContent = "يجب كتابة (احذف) للتأكيد.";
            return;
          }
          await sb.from("pending_sunan").update({ deleted_at: new Date().toISOString(), status: "deleted" }).eq("id", id);
          renderPanelContent(panel, sb, tab);
        };
      });
      return;
    }

