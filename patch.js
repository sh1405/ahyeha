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
  const STYLE_ID = "ahyeaha-admin-patch-style";
  const PANEL_ID = "ahyeaha-admin-panel";

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${PANEL_ID}{margin-top:14px;padding:12px;border:1px solid #d7e3dc;border-radius:14px;background:#f7fbf9;text-align:right;direction:rtl}
      #${PANEL_ID} h4{margin:0 0 8px;font-size:15px}
      .ah-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
      .ah-tab{padding:6px 10px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:13px}
      .ah-tab.active{background:#0f766e;color:#fff;border-color:#0f766e}
      .ah-card{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:8px}
      .ah-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
      .ah-btn{padding:6px 10px;border-radius:8px;border:0;cursor:pointer;font-size:12px}
      .ah-approve{background:#15803d;color:#fff}
      .ah-reject{background:#b91c1c;color:#fff}
      .ah-edit{background:#1d4ed8;color:#fff}
      .ah-perm{background:#334155;color:#fff}
      .ah-note{width:100%;margin-top:6px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px}
    `;
    document.head.appendChild(style);
  }

  const getSupabaseClient = () => {
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb) return window.sb;
    for (const k of Object.keys(window)) {
      const v = window[k];
      if (v && typeof v === "object" && typeof v.from === "function" && v.auth) return v;
    }
    return null;
  };

  const isAdminModalOpen = (modal) => {
    const txt = modal.textContent || "";
    return txt.includes("حساب أحيها") && txt.includes(ADMIN_EMAIL);
  };

  const safeSelect = async (sb, table, orderCol = "created_at") => {
    let res = await sb.from(table).select("*").order(orderCol, { ascending: false });
    if (res.error) res = await sb.from(table).select("*");
    return res.data || [];
  };

  const mountAdminPanel = async (modal) => {
    if (modal.querySelector(`#${PANEL_ID}`)) return;
    const sb = getSupabaseClient();
    const box = document.createElement("div");
    box.id = PANEL_ID;
    box.innerHTML = `
      <h4>لوحة الإدارة (الطلبات والسلاسل)</h4>
      <div class="ah-tabs">
        <button type="button" class="ah-tab active" data-tab="pending">طلبات اعتماد السنن</button>
        <button type="button" class="ah-tab" data-tab="chains">سلاسلي المنشأة</button>
        <button type="button" class="ah-tab" data-tab="requests">طلبات التعديل والصلاحيات</button>
      </div>
      <div id="ah-admin-body">جاري التحميل...</div>
    `;

    const anchor = modal.querySelector('[class*="card"], [class*="account"], .space-y-4') || modal.lastElementChild;
    (anchor || modal).appendChild(box);

    const body = box.querySelector("#ah-admin-body");
    let activeTab = "pending";

    const render = async () => {
      if (!sb) {
        body.innerHTML = `<div class="ah-card">تعذر الوصول لعميل Supabase من النافذة. تأكد من تعريفه في الصفحة.</div>`;
        return;
      }

      if (activeTab === "pending") {
        const rows = await safeSelect(sb, "pending_sunan");
        if (!rows.length) {
          body.innerHTML = `<div class="ah-card">لا توجد طلبات اعتماد سنن معلقة حالياً.</div>`;
          return;
        }
        body.innerHTML = rows.map((r) => `
          <div class="ah-card" data-id="${r.id}">
            <div><strong>${r.title || r.name || "سنة مقترحة"}</strong></div>
            <div>المرسل: ${r.user_email || r.author_email || r.created_by || "عضو"}</div>
            <input class="ah-note" type="text" placeholder="سبب الرفض أو ملاحظة التعديل للعضو..." />
            <div class="ah-actions">
              <button type="button" class="ah-btn ah-approve" data-act="approve">اعتماد</button>
              <button type="button" class="ah-btn ah-reject" data-act="reject">رفض</button>
              <button type="button" class="ah-btn ah-edit" data-act="edit">طلب تعديل</button>
              <button type="button" class="ah-btn ah-perm" data-act="perm">منح قدرة الإرسال</button>
            </div>
          </div>
        `).join("");

        body.querySelectorAll(".ah-card").forEach((card) => {
          const id = card.getAttribute("data-id");
          const row = rows.find((x) => String(x.id) === String(id));
          const noteInput = card.querySelector(".ah-note");

          card.querySelector('[data-act="approve"]').onclick = async () => {
            await sb.from("sunan").insert([{ title: row.title || row.name, status: "approved", source_pending_id: row.id }]);
            await sb.from("pending_sunan").update({ status: "approved" }).eq("id", id);
            render();
          };

          card.querySelector('[data-act="reject"]').onclick = async () => {
            const note = noteInput.value.trim() || "مرفوض من الإدارة";
            await sb.from("pending_sunan").update({ status: "rejected", admin_note: note }).eq("id", id);
            render();
          };

          card.querySelector('[data-act="edit"]').onclick = async () => {
            const note = noteInput.value.trim() || "يرجى تعديل النص أو المصدر";
            await sb.from("pending_sunan").update({ status: "needs_edit", admin_note: note }).eq("id", id);
            render();
          };

          card.querySelector('[data-act="perm"]').onclick = async () => {
            const email = row.user_email || row.author_email;
            if (!email) return;
            await sb.from("member_permissions").upsert([{ email, can_send: true }], { onConflict: "email" });
            alert("تم تحديث قدرة الإرسال للعضو: " + email);
          };
        });
      } else if (activeTab === "chains") {
        const rows = await safeSelect(sb, "chains");
        const mine = rows.filter((r) => (r.owner_email || r.user_email || r.created_by || "").includes(ADMIN_EMAIL) || !r.owner_email);
        body.innerHTML = mine.length
          ? mine.map((c) => `<div class="ah-card"><strong>${c.title || c.name || "سلسلة"}</strong><div>الحالة: ${c.status || "نشطة"}</div></div>`).join("")
          : `<div class="ah-card">لا توجد سلاسل منشأة مرتبطة بحساب الإدارة حالياً.</div>`;
      } else {
        const rows = await safeSelect(sb, "pending_sunan");
        const edits = rows.filter((r) => r.status === "needs_edit" || r.admin_note);
        body.innerHTML = edits.length
          ? edits.map((e) => `<div class="ah-card"><strong>${e.title || "طلب"}</strong><div>العضو: ${e.user_email || "-"}</div><div>الملاحظة: ${e.admin_note || "-"}</div></div>`).join("")
          : `<div class="ah-card">لا توجد طلبات تعديل أو صلاحيات مسجلة حالياً.</div>`;
      }
    };

    box.querySelectorAll(".ah-tab").forEach((btn) => {
      btn.onclick = () => {
        box.querySelectorAll(".ah-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeTab = btn.getAttribute("data-tab");
        render();
      };
    });

    render();
  };

  const scan = () => {
    document.querySelectorAll("div, section, dialog").forEach((el) => {
      if (isAdminModalOpen(el) && el.offsetHeight > 250) mountAdminPanel(el);
    });
  };

  scan();
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
(() => {
  const ADMIN_EMAIL = "foooz1448@gmail.com";
  const PANEL_ID = "ah-full-admin-controls";
  const STYLE_ID = "ah-full-admin-style";
  const LIBRARY_ID = "ah-revived-library-section";
  const CHAINS_ID = "ah-revived-chains-section";
  const MAP_SHELF_ID = "ah-map-pins-bridge";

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
      #${PANEL_ID}{margin-top:12px;padding:12px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;direction:rtl;text-align:right;font-size:12px}
      .ah-subtabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
      .ah-subtab{padding:5px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer}
      .ah-subtab.active{background:#0f766e;color:#fff;border-color:#0f766e}
      .ah-item{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:9px;margin-top:8px}
      .ah-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
      .ah-b{padding:5px 9px;border:0;border-radius:7px;color:#fff;cursor:pointer;font-size:12px}
      .ah-g{background:#15803d}.ah-r{background:#b91c1c}.ah-b2{background:#1d4ed8}.ah-s{background:#475569}
      .ah-in,.ah-ta{width:100%;margin-top:6px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px}
      .ah-danger{margin-top:10px;padding:9px;border:1px dashed #dc2626;border-radius:10px;background:#fef2f2}
      #${LIBRARY_ID},#${CHAINS_ID},#${MAP_SHELF_ID}{margin:16px auto;max-width:960px;padding:14px;border-radius:14px;direction:rtl;text-align:right}
      #${LIBRARY_ID}{background:#f0fdf4;border:1px solid #bbf7d0}
      #${CHAINS_ID}{background:#f8fafc;border:1px solid #cbd5e1}
      #${MAP_SHELF_ID}{background:#eff6ff;border:1px solid #bfdbfe;font-size:13px}
    `;
    document.head.appendChild(st);
  }

  const cleanFooterAndLeaks = () => {
    const footer = document.querySelector("footer");
    if (footer) {
      const sel = '[data-admin-gate],[data-admin-portal],#admin-gate,#admin-portal,.admin-gate,.admin-portal,a[href*="admin"],button[id*="admin"],button[class*="admin"]';
      footer.querySelectorAll(sel).forEach((el) => el.remove());
      footer.querySelectorAll("a,button,div,span").forEach((el) => {
        const txt = (el.textContent || "").trim();
        if (txt.includes("بوابة الإدارة") || txt.includes("لوحة الإدارة") || /admin\s*(gate|panel|portal)/i.test(txt)) {
          (el.closest("a,button,li,[role='button']") || el).remove();
        }
      });
    }
    document.querySelectorAll("input").forEach((inp) => {
      const val = (inp.value || "").trim();
      if (val.includes(ADMIN_EMAIL) || val === "1405") {
        inp.value = "";
        inp.defaultValue = "";
        inp.removeAttribute("value");
      }
    });
    document.querySelectorAll("div,section,dialog").forEach((el) => {
      const txt = el.textContent || "";
      if (txt.includes("بوابة إدارية سرية") && txt.includes("دخول الإدارة")) el.remove();
    });
  };

  const safeSelect = async (sb, table) => {
    let res = await sb.from(table).select("*").order("created_at", { ascending: false });
    if (res.error) res = await sb.from(table).select("*");
    return res.error ? [] : res.data || [];
  };

  const notify = async (sb, email, message, reply, status) => {
    if (!email) return;
    await sb.from("member_messages").insert([{ user_email: email, message, admin_reply: reply, status }]);
  };

  const syncPublicViews = async (sb) => {
    if (!sb) return;
    const [sunanRows, chainRows] = await Promise.all([safeSelect(sb, "sunan"), safeSelect(sb, "chains")]);
    const anchor = document.querySelector("footer") || document.body.lastElementChild;

    // 1) مكتبة السنن المحيية
    let lib = document.getElementById(LIBRARY_ID);
    if (!lib) {
      lib = document.createElement("section");
      lib.id = LIBRARY_ID;
      (anchor?.parentNode || document.body).insertBefore(lib, anchor || null);
    }
    lib.innerHTML = `<h3 style="margin:0 0 8px">مكتبة السنن المحيية</h3>` + (sunanRows.length
      ? sunanRows.map((s) => `<div class="ah-item"><strong>${esc(s.title || s.name || "سنة محيية")}</strong>${s.country ? ` — <span>${esc(s.country)}</span>` : ""}${s.details ? `<div style="margin-top:4px">${esc(s.details)}</div>` : ""}</div>`).join("")
      : `<div class="ah-item">لا توجد سنن محيية معتمدة بعد.</div>`);

    // 2) السلاسل
    let ch = document.getElementById(CHAINS_ID);
    if (!ch) {
      ch = document.createElement("section");
      ch.id = CHAINS_ID;
      (anchor?.parentNode || document.body).insertBefore(ch, anchor || null);
    }
    ch.innerHTML = `<h3 style="margin:0 0 8px">السلاسل</h3>` + (chainRows.length
      ? chainRows.map((c) => `<div class="ah-item"><strong>${esc(c.title || c.name || "سلسلة إحياء")}</strong>${c.country ? ` — ${esc(c.country)}` : ""}<div>العداد: ${esc(c.count ?? 0)}</div></div>`).join("")
      : `<div class="ah-item">لا توجد سلاسل منشورة بعد.</div>`);

    // 3) جسر الخريطة التفاعلية (دول/نقاط السنن المعتمدة)
    const pins = chainRows
      .filter((c) => c.country || c.lat || c.lng)
      .map((c) => ({ title: c.title || c.name || "سلسلة", country: c.country || "", lat: c.lat ?? null, lng: c.lng ?? null }));
    window.__AHYEAHA_MAP_PINS__ = pins;

    let mapBox = document.getElementById(MAP_SHELF_ID);
    if (!mapBox) {
      mapBox = document.createElement("section");
      mapBox.id = MAP_SHELF_ID;
      (anchor?.parentNode || document.body).insertBefore(mapBox, anchor || null);
    }
    const countries = [...new Set(pins.map((p) => p.country).filter(Boolean))];
    mapBox.innerHTML = `<strong>الخريطة التفاعلية — الدول والسلاسل المعتمدة:</strong> ${countries.length ? esc(countries.join("، ")) : "بانتظار اعتماد أول طلب إحياء سنة."}`;
    window.dispatchEvent(new CustomEvent("ahyeaha:revived-sunnah", { detail: { sunan: sunanRows, chains: chainRows, pins } }));
  };

  const publishRevivedSunnah = async (sb, row, note) => {
    const title = row?.title || row?.name || "سنة محيية";
    const details = row?.details || row?.description || "";
    const country = row?.country || row?.region || "";
    const email = row?.user_email || row?.author_email || "";

    // نشر في مكتبة السنن المحيية
    const sunRes = await sb.from("sunan").insert([
      { title, details, country, status: "approved", author_email: email, source_pending_id: row?.id }
    ]);
    if (sunRes.error) return { ok: false, reason: "تعذر النشر في جدول sunan (تحققي من الأعمدة وRLS)." };

    // إضافة/تحديث في السلاسل
    const chainRes = await sb.from("chains").insert([
      { title, country, owner_email: email, status: "active", count: 1 }
    ]);
    if (chainRes.error) {
      await sb.from("chains").insert([{ title, status: "active", count: 1 }]);
    }

    // تحديث الطلب في pending_sunan
    await sb.from("pending_sunan").update({ status: "approved", admin_note: note, published_to_sunan: true }).eq("id", row.id);
    await notify(sb, email, `اعتماد إحياء سنة: ${title}`, note, "approved");
    await syncPublicViews(sb);
    return { ok: true };
  };

  const mountControls = async (modal) => {
    if (modal.querySelector(`#${PANEL_ID}`)) return;
    const sb = getSb();
    const box = document.createElement("div");
    box.id = PANEL_ID;
    box.innerHTML = `
      <div class="ah-subtabs">
        <button type="button" class="ah-subtab active" data-v="revival">طلبات إحياء سنة</button>
        <button type="button" class="ah-subtab" data-v="trash">استعادة المحذوفات</button>
        <button type="button" class="ah-subtab" data-v="mail">مراسلة الأعضاء</button>
      </div>
      <div id="ah-v-body">جاري التحميل...</div>
    `;
    modal.appendChild(box);

    const body = box.querySelector("#ah-v-body");
    let view = "revival";

    const render = async () => {
      if (!sb) {
        body.innerHTML = `<div class="ah-item">تعذر الوصول لعميل Supabase.</div>`;
        return;
      }

      if (view === "revival") {
        const rows = (await safeSelect(sb, "pending_sunan")).filter((r) => !r.deleted_at);
        const listHtml = rows.length
          ? rows.map((r) => `
              <div class="ah-item" data-id="${esc(r.id)}">
                <div><strong>${esc(r.title || r.name || "طلب إحياء سنة")}</strong>${r.country ? ` — <span>${esc(r.country)}</span>` : ""}</div>
                <div>المرسل: ${esc(r.user_email || r.author_email || "عضو")}</div>
                <textarea class="ah-ta ah-edit-note" rows="2" placeholder="اكتبي طلب التعديل أو سبب الرفض للعضو...">${esc(r.admin_note || "")}</textarea>
                <div class="ah-row">
                  <button type="button" class="ah-b ah-g" data-act="approve">اعتماد ونشر (المكتبة + السلاسل + الخريطة)</button>
                  <button type="button" class="ah-b ah-r" data-act="reject">رفض</button>
                  <button type="button" class="ah-b ah-b2" data-act="edit">طلب تعديل</button>
                </div>
                <div class="ah-danger">
                  <div>للحذف اكتبِ كلمة <strong>احذف</strong> ثم اضغطي حذف:</div>
                  <input class="ah-in ah-confirm-del" type="text" placeholder="احذف" />
                  <button type="button" class="ah-b ah-r" data-act="del" style="margin-top:6px">حذف</button>
                </div>
                <div class="ah-msg" style="margin-top:5px;color:#0f766e"></div>
              </div>
            `).join("")
          : `<div class="ah-item">لا توجد طلبات إحياء سنة حالياً.</div>`;

        const resetHtml = `
          <div class="ah-danger">
            <div><strong>تصفير العدادات:</strong> لن يتم إلا بعد كتابة <strong>احذف</strong></div>
            <input class="ah-in ah-reset-word" type="text" placeholder="اكتبِ احذف للتأكيد" />
            <button type="button" class="ah-b ah-s" id="ah-reset-counters" style="margin-top:6px">تصفير العدادات</button>
            <div id="ah-reset-msg" style="margin-top:5px"></div>
          </div>
        `;
        body.innerHTML = listHtml + resetHtml;

        body.querySelectorAll(".ah-item").forEach((card) => {
          const id = card.getAttribute("data-id");
          const row = rows.find((x) => String(x.id) === String(id));
          const email = row?.user_email || row?.author_email || "";
          const title = row?.title || row?.name || "طلب إحياء سنة";
          const noteEl = card.querySelector(".ah-edit-note");
          const msgEl = card.querySelector(".ah-msg");

          card.querySelector('[data-act="approve"]').onclick = async () => {
            const note = noteEl.value.trim() || "تم اعتماد إحياء السنة ونشرها في المكتبة والسلاسل والخريطة.";
            const res = await publishRevivedSunnah(sb, row, note);
            msgEl.textContent = res.ok ? "تم الاعتماد والنشر في المكتبة والسلاسل والخريطة." : res.reason;
            if (res.ok) render();
          };

          card.querySelector('[data-act="reject"]').onclick = async () => {
            const note = noteEl.value.trim() || "مرفوض من الإدارة.";
            await sb.from("pending_sunan").update({ status: "rejected", admin_note: note }).eq("id", id);
            await notify(sb, email, `رفض طلب إحياء: ${title}`, note, "rejected");
            msgEl.textContent = "تم الرفض وإبلاغ العضو.";
            render();
          };

          card.querySelector('[data-act="edit"]').onclick = async () => {
            const note = noteEl.value.trim();
            if (!note) { msgEl.textContent = "اكتبي طلب التعديل أولاً."; return; }
            await sb.from("pending_sunan").update({ status: "needs_edit", admin_note: note }).eq("id", id);
            await notify(sb, email, `طلب تعديل: ${title}`, note, "needs_edit");
            msgEl.textContent = "تم إرسال طلب التعديل للعضو.";
            render();
          };

          card.querySelector('[data-act="del"]').onclick = async () => {
            if ((card.querySelector(".ah-confirm-del").value || "").trim() !== "احذف") {
              msgEl.textContent = "يجب كتابة كلمة (احذف) بالضبط للتأكيد.";
              return;
            }
            await sb.from("pending_sunan").update({ deleted_at: new Date().toISOString(), status: "deleted" }).eq("id", id);
            render();
          };
        });

        body.querySelector("#ah-reset-counters").onclick = async () => {
          const rm = body.querySelector("#ah-reset-msg");
          if ((body.querySelector(".ah-reset-word").value || "").trim() !== "احذف") {
            rm.textContent = "لم يتم التصفير؛ اكتبي (احذف) أولاً.";
            return;
          }
          await sb.from("chains").update({ count: 0 }).neq("id", "");
          await syncPublicViews(sb);
          rm.textContent = "تم تصفير العدادات.";
        };
      } else if (view === "trash") {
        const trashed = (await safeSelect(sb, "pending_sunan")).filter((r) => r.deleted_at || r.status === "deleted");
        body.innerHTML = trashed.length
          ? trashed.map((r) => `<div class="ah-item" data-id="${esc(r.id)}"><strong>${esc(r.title || r.name || "عنصر محذوف")}</strong><div class="ah-row"><button type="button" class="ah-b ah-g ah-restore">استعادة حذف</button></div></div>`).join("")
          : `<div class="ah-item">لا توجد عناصر محذوفة للاستعادة.</div>`;
        body.querySelectorAll(".ah-restore").forEach((btn) => {
          btn.onclick = async () => {
            const id = btn.closest(".ah-item").getAttribute("data-id");
            await sb.from("pending_sunan").update({ deleted_at: null, status: "pending" }).eq("id", id);
            render();
          };
        });
      } else {
        const msgs = await safeSelect(sb, "member_messages");
        const composer = `
          <div class="ah-item">
            <strong>مراسلة عضو مباشرة</strong>
            <input class="ah-in" id="ah-direct-email" type="email" placeholder="بريد العضو" />
            <textarea class="ah-ta" id="ah-direct-msg" rows="2" placeholder="اكتبي رسالتك للعضو..."></textarea>
            <button type="button" class="ah-b ah-b2" id="ah-direct-send" style="margin-top:6px">إرسال للعضو</button>
            <div id="ah-direct-st" style="margin-top:5px;color:#0f766e"></div>
          </div>
        `;
        const list = msgs.length
          ? msgs.map((m) => `<div class="ah-item" data-mid="${esc(m.id)}"><div><strong>${esc(m.user_email || "عضو")}:</strong> ${esc(m.message || "")}</div><input class="ah-in ah-rpl" type="text" value="${esc(m.admin_reply || "")}" placeholder="رد الإدارة..." /><button type="button" class="ah-b ah-g ah-send-rpl" style="margin-top:6px">إرسال الرد</button></div>`).join("")
          : `<div class="ah-item">لا توجد رسائل واردة من الأعضاء.</div>`;
        body.innerHTML = composer + list;
        body.querySelector("#ah-direct-send").onclick = async () => {
          const email = body.querySelector("#ah-direct-email").value.trim();
          const text = body.querySelector("#ah-direct-msg").value.trim();
          if (!email || !text) return;
          await notify(sb, email, "رسالة من الإدارة", text, "admin_message");
          body.querySelector("#ah-direct-st").textContent = "تم إرسال الرسالة للعضو.";
          body.querySelector("#ah-direct-msg").value = "";
          render();
        };
        body.querySelectorAll(".ah-send-rpl").forEach((btn) => {
          btn.onclick = async () => {
            const card = btn.closest(".ah-item");
            const mid = card.getAttribute("data-mid");
            const reply = card.querySelector(".ah-rpl").value.trim();
            await sb.from("member_messages").update({ admin_reply: reply, status: "replied" }).eq("id", mid);
            render();
          };
        });
      }
    };

    box.querySelectorAll(".ah-subtab").forEach((b) => {
      b.onclick = () => {
        box.querySelectorAll(".ah-subtab").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        view = b.getAttribute("data-v");
        render();
      };
    });

    render();
  };

  const scan = async () => {
    cleanFooterAndLeaks();
    const sb = getSb();
    if (sb) await syncPublicViews(sb);

    document.querySelectorAll("div,section,dialog").forEach((el) => {
      const t = el.textContent || "";
      if (t.includes("حساب أحيها") && t.includes(ADMIN_EMAIL) && el.offsetHeight > 250) {
        mountControls(el);
      }
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan, { once: true });
  } else {
    scan();
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
