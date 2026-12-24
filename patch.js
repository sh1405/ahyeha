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
