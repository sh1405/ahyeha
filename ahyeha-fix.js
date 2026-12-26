/* =====================================================================
   ahyeha-fix.js — إصلاح منصة «أحيها»
   - حسابات الأعضاء محفوظة في Supabase (تعمل من أي جهاز)
   - السنة المرسلة تصل للوحة الإدارة فورًا
   - الاعتماد ينشرها في المكتبة والسلسلة والخريطة لكل الزوار
   - لوحة الإدارة: اعتماد/رفض/طلب تعديل/حذف بتأكيد/استعادة/تغيير الإجراء/سجل/رسائل
   - لوحة الإدارة لإيميل الإدارة فقط، وزر الخروج يعمل فورًا
   يوضع بعد السكربت الرئيسي في index.html
   ===================================================================== */
(function () {
  'use strict';
  const ADMIN_EMAIL = 'foooz1448@gmail.com';
  const sb = window.supabaseClient;
  if (!sb || typeof state === 'undefined') {
    console.error('ahyeha-fix: Supabase أو state غير متاح');
    return;
  }

  // ---------- أدوات ----------
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (d) => { try { return new Date(d).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' }); } catch (_) { return ''; } };
  function fresh(id) { // نسخة من العنصر بدون المستمعين القديمة
    const el = $(id); if (!el) return null;
    const c = el.cloneNode(true); el.parentNode.replaceChild(c, el); return c;
  }
  function toast(m) { if (typeof showToast === 'function') showToast(m); }
  function arErr(error) {
    const m = (error && error.message) || String(error || '');
    if (/Invalid login credentials/i.test(m)) return 'البريد أو كلمة المرور غير صحيحة.';
    if (/Email not confirmed/i.test(m)) return 'لم يُفعَّل بريدك بعد. افتحي رسالة التفعيل في بريدك أولًا.';
    if (/already registered|already exists/i.test(m)) return 'هذا البريد مسجّل مسبقًا. استخدم «دخول».';
    if (/Password should be/i.test(m)) return 'كلمة المرور قصيرة (6 أحرف على الأقل).';
    if (/row-level security/i.test(m)) return 'لا توجد صلاحية لهذه العملية.';
    return m || 'خطأ غير معروف';
  }
  const STATUS = {
    pending: { label: 'قيد المراجعة', cls: 'bg-amber-100 text-amber-900' },
    needs_edit: { label: 'بانتظار تعديل العضو', cls: 'bg-sky-100 text-sky-900' },
    approved: { label: 'معتمدة ومنشورة', cls: 'bg-emerald-100 text-emeraldDeep' },
    rejected: { label: 'مرفوضة', cls: 'bg-rose-100 text-rose-800' },
    deleted: { label: 'محذوفة', cls: 'bg-stone-200 text-stone-700' }
  };

  // ---------- الحالة السحابية ----------
  let user = null;      // مستخدم Supabase
  let profile = null;
  let isAdmin = false;
  let cloud = { subs: [], nodes: [], msgs: [], legacy: [], pendingCount: 0 };
  let adminFilter = 'pending';
  let editingSubmissionId = null;
  let inRecovery = false;

  // تنظيف بقايا الحسابات المحلية القديمة (كانت كلمات المرور محفوظة في المتصفح)
  state.users = []; state.recoveryCodes = {}; state.adminAuthenticated = false; state.currentUser = null;
  state.pendingSunan = []; state.approvedSunan = []; state.chains = {}; state.messages = [];

  const toSunnah = (s) => ({ id: s.id, title: s.title, source: s.source, grade: 'معتمدة إداريًا', hadith: s.hadith, howTo: s.how_to, occasion: 'daily', isCustom: true });
  const toPending = (s) => ({ id: s.id, title: s.title, source: s.source, hadith: s.hadith, howTo: s.how_to, creator: s.creator, country: s.country, hideName: s.hide_name, status: s.status, rejectionReason: s.admin_note, ownerId: s.owner_id, ownerEmail: s.owner_email });

  function applyCloudToState() {
    state.approvedSunan = cloud.subs.filter((s) => s.status === 'approved').map(toSunnah);
    const chains = {};
    cloud.nodes.forEach((n) => {
      (chains[n.sunnah_id] = chains[n.sunnah_id] || []).push({
        id: n.id, parentId: n.parent_id, ownerId: n.owner_id, name: n.name || '', hideName: !!n.hide_name, country: n.country || 'غير محدد', isRoot: !!n.is_root
      });
    });
    state.chains = chains;
    state.pendingSunan = cloud.subs.filter((s) => isAdmin || s.owner_id === (user && user.id)).map(toPending);
    const onBehalf = cloud.subs.filter((s) => s.status === 'approved' && Array.isArray(s.history) && s.history[0] && s.history[0].on_behalf)
      .map((s) => ({ id: s.id, ownerId: s.owner_id, lovedOne: s.history[0].on_behalf, sunnah: s.title, count: (chains[s.id] || []).length || 1 }));
    state.legacyChains = onBehalf; // السنن القديمة في ah_legacy نُشرت دون مراجعة فلا تُعرض
    state.currentUser = user ? {
      id: user.id,
      name: (profile && profile.name) || (user.user_metadata && user.user_metadata.name) || user.email.split('@')[0],
      email: user.email,
      hidePublic: !!(profile && profile.hide_public),
      role: isAdmin ? 'admin' : 'member'
    } : null;
    state.adminAuthenticated = isAdmin;
  }

  function renderEverything() {
    applyCloudToState();
    try { populateTreeSelector(); } catch (_) {}
    try { renderSunan(); } catch (_) {}
    try { renderChainTree(); } catch (_) {}
    try { renderLegacy(); } catch (_) {}
    try { renderPendingUserBox(); } catch (_) {}
    try { renderUserAuthModal(); } catch (_) {}
    try { renderAdminPanel(); } catch (_) {}
    try { updateGlobalCounters(); } catch (_) {}
    updateAdminHeaderButton();
  }

  let loadTimer = null;
  function scheduleLoad() { clearTimeout(loadTimer); loadTimer = setTimeout(loadAll, 250); }

  async function loadAll() {
    try {
      const [subs, nodes, legacy, cnt] = await Promise.all([
        sb.from('ah_submissions').select('*').order('created_at', { ascending: false }),
        sb.from('ah_chain_nodes').select('*').order('created_at', { ascending: true }),
        sb.from('ah_legacy').select('*').order('created_at', { ascending: false }),
        sb.rpc('ah_pending_count')
      ]);
      if (subs.error) console.error('ah_submissions', subs.error);
      // جلسة دخول قديمة أو منتهية في هذا الجهاز تمنع تحميل البيانات: نخرج منها ونعيد التحميل
      const badAuth = [subs, nodes, legacy].some((r) => r && r.error && (r.status === 401 || /JWT|PGRST30/i.test(String(r.error.code || '') + ' ' + String(r.error.message || ''))));
      if (badAuth && user && !loadAll._retried) {
        loadAll._retried = true;
        try { await Promise.race([sb.auth.signOut({ scope: 'local' }), new Promise((r) => setTimeout(r, 1500))]); } catch (_) {}
        try { Object.keys(localStorage).forEach((k) => { if (k.startsWith('sb-')) localStorage.removeItem(k); }); } catch (_) {}
        user = null; profile = null; isAdmin = false; cloud.msgs = [];
        toast('انتهت جلسة الدخول في هذا الجهاز. سجّل دخولك مرة أخرى.');
        return loadAll();
      }
      if (!badAuth) loadAll._retried = false;
      cloud.subs = subs.data || [];
      cloud.nodes = nodes.data || [];
      cloud.legacy = legacy.data || [];
      cloud.pendingCount = typeof cnt.data === 'number' ? cnt.data : 0;
      if (user) {
        const m = await sb.from('ah_messages').select('*').order('created_at', { ascending: true });
        cloud.msgs = m.data || [];
      } else cloud.msgs = [];
    } catch (e) { console.error('ahyeha load', e); }
    const a = document.activeElement;
    if (a && a.id && /^ahReply_|^ahAdminReply_|^adminMsg/.test(a.id) && a.value) { setTimeout(loadAll, 4000); return; } // لا نمسح ما تكتبه
    renderEverything();
  }

  async function refreshSession(sessionArg) {
    let session = sessionArg;
    if (session === undefined) { const r = await sb.auth.getSession(); session = r.data && r.data.session; }
    user = (session && session.user) || null;
    profile = null; isAdmin = false;
    if (user) {
      const [p, a] = await Promise.all([
        sb.from('ah_profiles').select('*').eq('id', user.id).maybeSingle(),
        sb.rpc('ah_is_admin')
      ]);
      profile = p.data || null;
      isAdmin = a.data === true && String(user.email || '').toLowerCase() === ADMIN_EMAIL;
    }
  }

  // ---------- زر الإدارة في الأعلى (لإيميل الإدارة فقط) ----------
  function updateAdminHeaderButton() {
    let btn = $('ahAdminHeaderBtn');
    if (!isAdmin) { if (btn) btn.remove(); return; }
    if (!btn) {
      const anchor = $('userAuthBtn');
      btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'ahAdminHeaderBtn';
      btn.className = 'px-3 py-2 rounded-xl bg-emeraldDeep text-white text-xs font-bold cursor-pointer hover:bg-emeraldBright relative';
      btn.addEventListener('click', () => openAdminGateModal());
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(btn, anchor); else document.body.appendChild(btn);
    }
    const n = cloud.subs.filter((s) => s.status === 'pending').length;
    const unread = cloud.msgs.filter((m) => m.sender === 'member' && !m.read_by_admin).length;
    btn.textContent = 'لوحة الإدارة' + (n + unread ? ` (${n + unread})` : '');
  }

  // ---------- تجاوز دوال الصفحة الأصلية ----------
  window.saveState = function () { // تُحفظ التفضيلات فقط محليًا
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ nightMode: state.nightMode, sincerityMode: state.sincerityMode, selectedSunnahId: state.selectedSunnahId })); } catch (_) {}
  };
  saveState();

  window.openAdminGateModal = function () {
    if (!isAdmin) { return; } // لا تظهر لغير الإدارة
    renderAdminPanel();
    $('adminGateModal').classList.add('is-open');
    syncBodyScrollLock();
  };

  window.updateGlobalCounters = function () {
    const allNodes = Object.values(state.chains || {}).flat();
    const countries = new Set(allNodes.map((n) => n.country).filter(Boolean));
    if ($('statActiveUsers')) $('statActiveUsers').textContent = new Set(allNodes.map((n) => n.ownerId || n.id)).size;
    if ($('statTotalChains')) $('statTotalChains').textContent = allNodes.length;
    if ($('statCountries')) $('statCountries').textContent = countries.size;
    if ($('statPending')) $('statPending').textContent = cloud.pendingCount;
  };

  // ---------- صندوق العضو: سننه وحالتها ----------
  window.renderPendingUserBox = function () {
    const box = $('userPendingBox'); if (!box) return;
    const mine = user ? cloud.subs.filter((s) => s.owner_id === user.id) : [];
    const banner = editingSubmissionId ? `<div class="rounded-2xl bg-sky-50 border border-sky-200 p-3 text-xs text-sky-900 flex items-center justify-between gap-2"><span>أنت تعدّل سنة أُعيدت إليك. اضغط زر الإرسال لإعادتها للمراجعة.</span><button type="button" onclick="ahCancelEdit()" class="px-2.5 py-1 rounded-lg bg-white border border-sky-200 font-semibold cursor-pointer">إلغاء التعديل</button></div>` : '';
    if (!mine.length && !banner) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.classList.remove('hidden');
    box.innerHTML = banner + (mine.length ? `
      <div class="rounded-2xl bg-ivory border border-sand p-4 space-y-2 mt-2">
        <div class="text-xs font-bold text-stone-700">سننك المرسلة:</div>
        ${mine.map((s) => `
          <div class="text-xs bg-white rounded-xl px-3.5 py-2 border border-sand space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="font-semibold text-charcoal">${esc(s.title)}</span>
              <span class="px-2 py-0.5 rounded-full font-bold ${STATUS[s.status].cls}">${STATUS[s.status].label}</span>
            </div>
            ${s.admin_note && s.status !== 'approved' ? `<div class="text-stone-600">ملاحظة الإدارة: ${esc(s.admin_note)}</div>` : ''}
            ${s.status === 'needs_edit' ? `<button type="button" onclick="ahStartEdit('${s.id}')" class="mt-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white font-semibold cursor-pointer">تعديل وإعادة الإرسال</button>` : ''}
          </div>`).join('')}
      </div>` : '');
  };

  window.ahStartEdit = function (id) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return;
    editingSubmissionId = id;
    $('csTitle').value = s.title || ''; $('csSource').value = s.source || ''; $('csHadith').value = s.hadith || '';
    $('csHowTo').value = s.how_to || ''; $('csCreator').value = s.creator || ''; $('csCountry').value = s.country || '';
    if ($('csCondition')) $('csCondition').value = s.condition || '';
    $('csHideName').checked = !!s.hide_name;
    closeUserAuthModal();
    openPanelModal('addSunnahModal');
    renderPendingUserBox();
  };
  window.ahCancelEdit = function () { editingSubmissionId = null; $('customSunnahForm').reset(); renderPendingUserBox(); };

  // ---------- نافذة حساب العضو ----------
  function memberThreads() {
    // تجميع الرسائل في محادثات: لكل سنة محادثة + محادثة عامة
    const groups = {};
    cloud.msgs.forEach((m) => {
      const key = m.submission_id || (m.member_id ? 'general_' + m.member_id : 'broadcast');
      (groups[key] = groups[key] || []).push(m);
    });
    return groups;
  }
  function threadTitle(key, msgs) {
    if (key === 'broadcast') return 'إعلانات الإدارة';
    if (key.startsWith('general_')) return 'رسائل عامة مع الإدارة';
    const s = cloud.subs.find((x) => x.id === key);
    return s ? 'سنة: ' + s.title : (msgs[0] && msgs[0].subject) || 'محادثة';
  }
  function bubbles(msgs, viewer) {
    return msgs.map((m) => {
      const mine = m.sender === viewer;
      return `<div class="flex ${mine ? 'justify-start' : 'justify-end'}"><div class="max-w-[85%] rounded-2xl px-3 py-2 ${mine ? 'bg-emerald-50 border border-emerald-200' : 'bg-white border border-sand'}">
        <div class="text-[10px] font-bold ${m.sender === 'admin' ? 'text-emeraldDeep' : 'text-amber-800'}">${m.sender === 'admin' ? 'الإدارة' : 'العضو'}${m.subject ? ' • ' + esc(m.subject) : ''}</div>
        <div class="text-xs text-stone-700 whitespace-pre-wrap">${esc(m.body)}</div>
        <div class="text-[10px] text-stone-400 mt-0.5">${fmt(m.created_at)}</div></div></div>`;
    }).join('');
  }

  window.renderUserAuthModal = function () {
    const loggedOut = $('userLoggedOutView'), loggedIn = $('userLoggedInView');
    const banner = $('currentUserBanner'), authLabel = $('userAuthLabel'), badge = $('userInboxBadge');
    const unread = user ? cloud.msgs.filter((m) => m.sender === 'admin' && !m.read_by_member && (m.member_id === user.id)).length : 0;
    if (badge) { badge.textContent = String(unread); badge.classList.toggle('hidden', unread === 0); }

    if (!user) {
      loggedOut && loggedOut.classList.remove('hidden');
      loggedIn && loggedIn.classList.add('hidden');
      banner && banner.classList.add('hidden');
      if (authLabel) authLabel.textContent = 'دخول';
      return;
    }
    const name = state.currentUser.name;
    loggedOut && loggedOut.classList.add('hidden');
    loggedIn && loggedIn.classList.remove('hidden');
    if (authLabel) authLabel.textContent = name;
    if (banner) { banner.textContent = `الحساب النشط: ${name}`; banner.classList.remove('hidden'); }
    $('uaProfileName').textContent = name;
    $('uaProfileEmail').textContent = user.email;

    // سلاسلي
    const userChains = [];
    Object.entries(state.chains || {}).forEach(([sid, nodes]) => {
      const mine = nodes.filter((n) => n.ownerId === user.id);
      if (mine.length) {
        const s = getAllSunan().find((x) => x.id === sid);
        userChains.push({ title: s ? s.title : sid, count: mine.length });
      }
    });
    $('userChainsList').innerHTML = userChains.length
      ? userChains.map((c) => `<div class="flex items-center justify-between rounded-xl bg-ivory border border-sand px-3.5 py-2.5"><span class="font-semibold text-charcoal">${esc(c.title)}</span><span class="text-emeraldDeep font-bold">${c.count} حلقة</span></div>`).join('')
      : `<div class="text-stone-500 bg-ivory rounded-xl border border-sand p-3">لم تُسجّل أي سلسلة بحسابك بعد.</div>`;

    // المحادثات مع الإدارة
    const groups = memberThreads();
    const keys = Object.keys(groups);
    const mySubsWithoutThread = cloud.subs.filter((s) => s.owner_id === user.id && !groups[s.id] && s.status !== 'deleted');
    const msgEl = $('userMessagesList');
    msgEl.innerHTML = (keys.length || mySubsWithoutThread.length)
      ? keys.map((k) => {
          const canReply = k !== 'broadcast';
          const sub = cloud.subs.find((x) => x.id === k);
          return `<div class="rounded-xl bg-ivory border border-sand p-3 space-y-2">
            <div class="flex items-center justify-between gap-2"><span class="font-bold text-charcoal text-xs">${esc(threadTitle(k, groups[k]))}</span>${sub ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS[sub.status].cls}">${STATUS[sub.status].label}</span>` : ''}</div>
            <div class="space-y-1.5">${bubbles(groups[k], 'member')}</div>
            ${sub && sub.status === 'needs_edit' ? `<button type="button" onclick="ahStartEdit('${sub.id}')" class="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-semibold cursor-pointer">تعديل السنة وإعادة إرسالها</button>` : ''}
            ${canReply ? `<div class="flex gap-2"><input id="ahReply_${k}" type="text" placeholder="اكتب ردك للإدارة..." class="flex-1 px-3 py-1.5 rounded-lg bg-white border border-sand text-xs" /><button type="button" onclick="ahMemberReply('${k}')" class="px-3 py-1.5 rounded-lg bg-emeraldDeep text-white text-[11px] font-semibold cursor-pointer">إرسال</button></div>` : ''}
          </div>`;
        }).join('') + mySubsWithoutThread.map((s) => `<div class="rounded-xl bg-ivory border border-sand p-3 space-y-2">
            <div class="flex items-center justify-between gap-2"><span class="font-bold text-charcoal text-xs">سنة: ${esc(s.title)}</span><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS[s.status].cls}">${STATUS[s.status].label}</span></div>
            <div class="flex gap-2"><input id="ahReply_${s.id}" type="text" placeholder="راسل الإدارة بخصوص هذه السنة..." class="flex-1 px-3 py-1.5 rounded-lg bg-white border border-sand text-xs" /><button type="button" onclick="ahMemberReply('${s.id}')" class="px-3 py-1.5 rounded-lg bg-emeraldDeep text-white text-[11px] font-semibold cursor-pointer">إرسال</button></div>
          </div>`).join('')
      : `<div class="text-stone-500 bg-ivory rounded-xl border border-sand p-3">لا توجد رسائل أو طلبات تعديل حاليًا.</div>`;
  };

  window.ahMemberReply = async function (key) {
    const input = $('ahReply_' + key); const body = (input && input.value || '').trim();
    if (!body || !user) return;
    const row = { member_id: user.id, sender: 'member', body, submission_id: key.startsWith('general_') ? null : key };
    const { error } = await sb.from('ah_messages').insert(row);
    if (error) return toast('تعذّر إرسال الرد: ' + arErr(error));
    toast('تم إرسال ردك إلى الإدارة.');
    await loadAll();
  };

  // ---------- لوحة الإدارة ----------
  window.renderAdminPanel = function () {
    const loginBox = $('adminLoginBox'), dash = $('adminDashboard'), logoutBtn = $('adminLogoutBtn');
    if (loginBox) loginBox.classList.add('hidden'); // لا يوجد رمز سري بعد الآن؛ الدخول من «حساب أحيها»
    if (!isAdmin) { dash && dash.classList.add('hidden'); logoutBtn && logoutBtn.classList.add('hidden'); return; }
    dash.classList.remove('hidden'); logoutBtn && logoutBtn.classList.remove('hidden');
    const resetBtn = $('adminResetLocalBtn'); if (resetBtn) resetBtn.classList.add('hidden');

    const by = (st) => cloud.subs.filter((s) => s.status === st);
    $('adminPendingCount').textContent = by('pending').length;
    $('adminApprovedCount').textContent = by('approved').length;
    $('adminRejectedCount').textContent = by('rejected').length;

    // صندوق الرسائل العامة
    const threadEl = $('adminInboxThread');
    const general = cloud.msgs.filter((m) => !m.submission_id).slice(-8);
    threadEl.innerHTML = general.length ? `<div class="space-y-1.5">${bubbles(general, 'admin')}</div>` : `<div class="text-xs text-stone-500">لا توجد رسائل عامة بعد.</div>`;

    // التبويبات
    const tabs = [['pending', 'قيد المراجعة'], ['needs_edit', 'بانتظار تعديل'], ['approved', 'معتمدة'], ['rejected', 'مرفوضة'], ['deleted', 'المحذوفات'], ['all', 'الكل']];
    const counts = { all: cloud.subs.filter((s) => s.status !== 'deleted').length };
    Object.keys(STATUS).forEach((k) => (counts[k] = by(k).length));
    const items = adminFilter === 'all' ? cloud.subs.filter((s) => s.status !== 'deleted') : by(adminFilter);

    const list = $('adminSubmissionsList');
    list.innerHTML = `
      <div class="flex flex-wrap gap-2">${tabs.map(([k, l]) => `<button type="button" onclick="ahAdminFilter('${k}')" class="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${adminFilter === k ? 'bg-emeraldDeep text-white' : 'bg-ivory border border-sand text-stone-700'}">${l} (${counts[k] || 0})</button>`).join('')}</div>
      ${items.length ? items.map(adminCard).join('') : `<div class="text-center py-8 text-sm text-stone-500 bg-ivory rounded-2xl border border-sand">لا توجد سنن في هذا القسم.</div>`}`;
  };

  function adminCard(s) {
    const st = STATUS[s.status];
    const creator = s.hide_name ? 'محيٍ مخفي' : (s.creator || 'مبتدئ السلسلة');
    const thread = cloud.msgs.filter((m) => m.submission_id === s.id);
    const unread = thread.filter((m) => m.sender === 'member' && !m.read_by_admin).length;
    const btn = (fn, label, cls) => `<button type="button" onclick="${fn}" class="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${cls}">${label}</button>`;
    const G = 'bg-emeraldDeep text-white hover:bg-emeraldBright', R = 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100',
      B = 'bg-sky-50 border border-sky-200 text-sky-900 hover:bg-sky-100', N = 'bg-white border border-sand text-stone-700 hover:bg-stone-50', A = 'bg-amber-600 text-white';
    let actions = '';
    if (s.status === 'pending' || s.status === 'needs_edit') {
      actions = btn(`ahApprove('${s.id}')`, 'اعتماد ونشر', G) + btn(`ahReject('${s.id}')`, 'رفض', R) + btn(`ahRequestEdit('${s.id}')`, 'طلب تعديل', B) + btn(`ahDelete('${s.id}')`, 'حذف', R);
    } else if (s.status === 'approved') {
      actions = `<span class="text-[11px] text-stone-500">تغيير الإجراء:</span>` + btn(`ahSetStatus('${s.id}','pending')`, 'إرجاع للمراجعة', N) + btn(`ahReject('${s.id}')`, 'رفض', R) + btn(`ahRequestEdit('${s.id}')`, 'طلب تعديل', B) + btn(`ahDelete('${s.id}')`, 'حذف', R);
    } else if (s.status === 'rejected') {
      actions = `<span class="text-[11px] text-stone-500">تغيير الإجراء:</span>` + btn(`ahApprove('${s.id}')`, 'اعتماد ونشر', G) + btn(`ahSetStatus('${s.id}','pending')`, 'إرجاع للمراجعة', N) + btn(`ahRequestEdit('${s.id}')`, 'طلب تعديل', B) + btn(`ahDelete('${s.id}')`, 'حذف', R);
    } else if (s.status === 'deleted') {
      actions = btn(`ahRestore('${s.id}')`, 'استعادة', A) + btn(`ahHardDelete('${s.id}')`, 'حذف نهائي', R);
    }
    const history = (s.history || []).slice().reverse();
    return `
      <div class="rounded-3xl bg-ivory border border-sand p-5 space-y-3">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 class="font-kufi text-lg font-bold text-charcoal">${esc(s.title)}</h4>
            <div class="text-xs text-stone-500">${esc(s.source)} • المحيي: ${esc(creator)} • ${esc(s.country || '')}</div>
            <div class="text-[11px] text-stone-400">العضو: ${esc(s.owner_email || 'غير معروف')} • أُرسلت ${fmt(s.created_at)}</div>
          </div>
          <span class="px-3 py-1 rounded-full text-xs font-bold ${st.cls}">${st.label}</span>
        </div>
        <p class="font-amiri text-base text-emeraldDeep bg-white rounded-2xl p-3 border border-sand">${esc(s.hadith)}</p>
        <p class="text-xs text-stone-600"><strong>كيفية العمل:</strong> ${esc(s.how_to)}</p>
        ${s.condition ? `<p class="text-xs text-stone-600"><strong>الشرط/الضابط:</strong> ${esc(s.condition)}</p>` : ''}
        ${s.admin_note ? `<p class="text-xs text-rose-700"><strong>آخر ملاحظة للإدارة:</strong> ${esc(s.admin_note)}</p>` : ''}
        <div class="flex flex-wrap items-center gap-2 pt-1">${actions}</div>
        <details class="rounded-2xl bg-white border border-sand p-3" ${unread ? 'open' : ''}>
          <summary class="text-xs font-bold text-charcoal cursor-pointer">المحادثة مع العضو (${thread.length})${unread ? ` <span class="text-rose-700">• ${unread} جديدة</span>` : ''}</summary>
          <div class="space-y-1.5 mt-2">${thread.length ? bubbles(thread, 'admin') : '<div class="text-xs text-stone-500">لا توجد رسائل بعد.</div>'}</div>
          ${s.owner_id ? `<div class="flex gap-2 mt-2"><input id="ahAdminReply_${s.id}" type="text" placeholder="اكتب رسالة للعضو..." class="flex-1 px-3 py-1.5 rounded-lg bg-ivory border border-sand text-xs" /><button type="button" onclick="ahAdminReply('${s.id}')" class="px-3 py-1.5 rounded-lg bg-emeraldDeep text-white text-[11px] font-semibold cursor-pointer">إرسال</button></div>` : ''}
        </details>
        ${history.length ? `<details class="rounded-2xl bg-white border border-sand p-3"><summary class="text-xs font-bold text-charcoal cursor-pointer">سجل الإجراءات (${history.length})</summary>
          <ul class="mt-2 space-y-1 text-[11px] text-stone-600">${history.map((h) => `<li>• ${fmt(h.at)} — ${esc(h.action)}${h.note ? ' — ' + esc(h.note) : ''}</li>`).join('')}</ul></details>` : ''}
      </div>`;
  }

  window.ahAdminFilter = function (k) { adminFilter = k; renderAdminPanel(); };

  async function adminUpdate(id, patch, action, note) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return false;
    const history = (s.history || []).concat([{ at: new Date().toISOString(), action, note: note || null, from: s.status, to: patch.status || s.status }]);
    const { error } = await sb.from('ah_submissions').update(Object.assign({}, patch, { history, updated_at: new Date().toISOString() })).eq('id', id);
    if (error) { toast('تعذّر تنفيذ الإجراء: ' + arErr(error)); return false; }
    return true;
  }
  async function notifyMember(s, subject, body) {
    if (!s.owner_id) return;
    await sb.from('ah_messages').insert({ member_id: s.owner_id, submission_id: s.id, sender: 'admin', subject, body });
  }
  async function ensureRootNode(s) {
    if (cloud.nodes.some((n) => n.sunnah_id === s.id)) return;
    await sb.from('ah_chain_nodes').insert({
      sunnah_id: s.id, parent_id: null, owner_id: s.owner_id || null, is_root: true,
      name: s.hide_name ? '' : (s.creator || 'مبتدئ السلسلة'), hide_name: !!s.hide_name, country: s.country || 'غير محدد'
    });
  }

  window.ahApprove = async function (id) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return;
    if (!(await adminUpdate(id, { status: 'approved', admin_note: null }, 'اعتماد ونشر'))) return;
    await ensureRootNode(s);
    await notifyMember(s, 'تم اعتماد سنتك', `تم اعتماد «${s.title}» ونشرها في مكتبة السنن المحيية والسلسلة والخريطة.`);
    state.selectedSunnahId = id;
    toast('تم اعتماد السنة ونشرها للجميع.');
    await loadAll();
  };
  window.ahReject = async function (id) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return;
    const reason = prompt('سبب الرفض (يصل للعضو):', '');
    if (reason === null) return;
    if (!(await adminUpdate(id, { status: 'rejected', admin_note: reason.trim() || null }, 'رفض', reason.trim()))) return;
    await notifyMember(s, 'لم تُعتمد السنة', reason.trim() || `لم يتم اعتماد «${s.title}» في هذه المرحلة.`);
    toast('تم رفض السنة.');
    await loadAll();
  };
  window.ahRequestEdit = async function (id) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return;
    if (!s.owner_id) return toast('لا يوجد حساب عضو مرتبط بهذه السنة.');
    const note = prompt('اكتبي التعديل المطلوب من العضو:', '');
    if (!note || !note.trim()) return;
    if (!(await adminUpdate(id, { status: 'needs_edit', admin_note: note.trim() }, 'طلب تعديل', note.trim()))) return;
    await notifyMember(s, 'طلب تعديل', note.trim());
    toast('تم إرسال طلب التعديل للعضو.');
    await loadAll();
  };
  window.ahSetStatus = async function (id, status) {
    if (!(await adminUpdate(id, { status }, 'تغيير الإجراء إلى: ' + STATUS[status].label))) return;
    toast('تم تغيير الإجراء.');
    await loadAll();
  };
  window.ahDelete = async function (id) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return;
    if (!confirm(`هل أنتِ متأكدة من حذف «${s.title}»؟\nستنتقل إلى «المحذوفات» ويمكن استعادتها لاحقًا.`)) return;
    if (!(await adminUpdate(id, { status: 'deleted', previous_status: s.status }, 'حذف'))) return;
    toast('تم الحذف. يمكنك استعادتها من «المحذوفات».');
    await loadAll();
  };
  window.ahRestore = async function (id) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return;
    const back = s.previous_status && s.previous_status !== 'deleted' ? s.previous_status : 'pending';
    if (!(await adminUpdate(id, { status: back, previous_status: null }, 'استعادة'))) return;
    toast('تمت الاستعادة إلى: ' + STATUS[back].label);
    await loadAll();
  };
  window.ahHardDelete = async function (id) {
    const s = cloud.subs.find((x) => x.id === id); if (!s) return;
    if (!confirm(`حذف نهائي لـ «${s.title}» مع حلقات سلسلتها ورسائلها؟\nلا يمكن التراجع عن هذا.`)) return;
    await sb.from('ah_chain_nodes').delete().eq('sunnah_id', id);
    const { error } = await sb.from('ah_submissions').delete().eq('id', id);
    if (error) return toast('تعذّر الحذف النهائي: ' + arErr(error));
    toast('تم الحذف النهائي.');
    await loadAll();
  };
  window.ahAdminReply = async function (id) {
    const s = cloud.subs.find((x) => x.id === id); const input = $('ahAdminReply_' + id);
    const body = (input && input.value || '').trim(); if (!s || !body) return;
    const { error } = await sb.from('ah_messages').insert({ member_id: s.owner_id, submission_id: id, sender: 'admin', body });
    if (error) return toast('تعذّر الإرسال: ' + arErr(error));
    await loadAll();
  };

  // تعليم رسائل العضو كمقروءة عند فتح اللوحة
  async function markAdminRead() {
    if (!isAdmin) return;
    const ids = cloud.msgs.filter((m) => m.sender === 'member' && !m.read_by_admin).map((m) => m.id);
    if (ids.length) { await sb.from('ah_messages').update({ read_by_admin: true }).in('id', ids); }
  }

  // ---------- استبدال مستمعي الأحداث القديمة ----------
  // الدخول
  const loginForm = fresh('userLoginForm');
  loginForm && loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('ulEmail').value.trim().toLowerCase(), password = $('ulPassword').value;
    const b = loginForm.querySelector('button[type="submit"]'); if (b) b.disabled = true;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (b) b.disabled = false;
    if (error) return toast(arErr(error));
    await refreshSession(data.session); await loadAll();
    const fn = pendingAuthAction; closeUserAuthModal();
    toast(isAdmin ? 'مرحبًا بالإدارة. لوحة الإدارة في أعلى الصفحة.' : `مرحبًا ${state.currentUser.name}.`);
    if (typeof fn === 'function') fn();
  });

  // التسجيل
  const regForm = fresh('userRegisterForm');
  regForm && regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('urName').value.trim(), email = $('urEmail').value.trim().toLowerCase(), password = $('urPassword').value;
    const hide = $('urHidePublic').checked;
    const b = regForm.querySelector('button[type="submit"]'); if (b) b.disabled = true;
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name, hide_public: hide }, emailRedirectTo: location.origin + location.pathname } });
    if (b) b.disabled = false;
    if (error) return toast(arErr(error));
    if (!data.session) { toast('تم إنشاء الحساب. افتح رسالة التفعيل في بريدك ثم سجّل الدخول.'); switchAuthTab('login'); return; }
    await refreshSession(data.session); await loadAll();
    const fn = pendingAuthAction; closeUserAuthModal();
    toast(`تم إنشاء الحساب ومرحبًا ${name}.`);
    if (typeof fn === 'function') fn();
  });

  // نسيت كلمة المرور (رابط عبر البريد)
  const recCode = $('recCode'); if (recCode) { recCode.required = false; (recCode.closest('div') || recCode).classList.add('hidden'); }
  const sendRec = fresh('sendRecoveryCodeBtn');
  sendRec && sendRec.addEventListener('click', async () => {
    const email = ($('recEmail').value || '').trim().toLowerCase();
    if (!email) return toast('أدخل البريد الإلكتروني المسجل أولًا.');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) return toast(arErr(error));
    $('recCodeHint').textContent = 'أرسلنا رابط الاستعادة إلى بريدك. افتحه، وستعود لهذه الصفحة لكتابة كلمة المرور الجديدة.';
  });
  const recForm = fresh('userRecoveryForm');
  recForm && recForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!inRecovery) return toast('افتح رابط الاستعادة المرسل إلى بريدك أولًا.');
    const pass = ($('recNewPassword').value || '').trim();
    const { error } = await sb.auth.updateUser({ password: pass });
    if (error) return toast(arErr(error));
    inRecovery = false; toast('تم تحديث كلمة المرور.'); closeUserAuthModal();
  });

  // الخروج (فوري)
  async function doLogout() {
    try { await Promise.race([sb.auth.signOut({ scope: 'local' }), new Promise((r) => setTimeout(r, 1500))]); } catch (_) {}
    try { Object.keys(localStorage).forEach((k) => { if (k.startsWith('sb-')) localStorage.removeItem(k); }); } catch (_) {}
    user = null; profile = null; isAdmin = false; cloud.msgs = []; editingSubmissionId = null;
    document.querySelectorAll('.panel-modal.is-open').forEach((m) => m.classList.remove('is-open'));
    syncBodyScrollLock();
    renderEverything();
    toast('تم تسجيل الخروج.');
  }
  const outBtn = fresh('userLogoutBtn'); outBtn && outBtn.addEventListener('click', doLogout);
  const adminOut = fresh('adminLogoutBtn'); adminOut && adminOut.addEventListener('click', doLogout);

  // إرسال سنة جديدة / تعديل سنة أُعيدت
  const subForm = fresh('customSunnahForm');
  subForm && subForm.addEventListener('submit', (e) => {
    e.preventDefault();
    requireUserAccount(async () => {
      const v = (id) => ($(id) && $(id).value || '').trim();
      const row = {
        title: v('csTitle'), source: v('csSource'), hadith: v('csHadith'), how_to: v('csHowTo'),
        condition: v('csCondition') || null, creator: v('csCreator') || null, country: v('csCountry'),
        hide_name: $('csHideName').checked, status: 'pending'
      };
      if (!row.title || !row.source || !row.hadith || !row.how_to || !row.country) return toast('يرجى استكمال الحقول المطلوبة.');
      const b = subForm.querySelector('button[type="submit"]'); if (b) b.disabled = true;
      let error;
      if (editingSubmissionId) {
        const s = cloud.subs.find((x) => x.id === editingSubmissionId);
        row.history = ((s && s.history) || []).concat([{ at: new Date().toISOString(), action: 'العضو عدّل السنة وأعاد إرسالها', from: s && s.status, to: 'pending' }]);
        row.updated_at = new Date().toISOString();
        ({ error } = await sb.from('ah_submissions').update(row).eq('id', editingSubmissionId));
      } else {
        row.owner_id = user.id; row.owner_email = user.email.toLowerCase();
        row.history = [{ at: new Date().toISOString(), action: 'أرسلها العضو', to: 'pending' }];
        ({ error } = await sb.from('ah_submissions').insert(row));
      }
      if (b) b.disabled = false;
      if (error) return toast('لم تُرسل السنة: ' + arErr(error));
      toast(editingSubmissionId ? 'تم إرسال التعديل للإدارة.' : 'وصلت سنتك للإدارة وهي الآن قيد المراجعة.');
      editingSubmissionId = null; subForm.reset();
      await loadAll();
    });
  });

  // الانضمام لسلسلة
  const lnForm = fresh('learnerForm');
  lnForm && lnForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!user) return requireUserAccount(() => {});
    const name = $('lnName').value.trim();
    const hideName = $('lnHideName').checked || !!(profile && profile.hide_public);
    const country = $('lnCountry').value.trim(); if (!country) return;
    const nodes = state.chains[activeModalSunnahId] || [];
    const isRoot = nodes.length === 0;
    const parentId = isRoot ? null
      : activeModalParentId
        || (state.invitedParentId && nodes.some((n) => n.id === state.invitedParentId) ? state.invitedParentId : null)
        || (state.invitedByRef ? ((nodes.find((n) => n.ownerId === state.invitedByRef) || {}).id || nodes[nodes.length - 1].id) : nodes[nodes.length - 1].id);
    const { error } = await sb.from('ah_chain_nodes').insert({
      sunnah_id: activeModalSunnahId, parent_id: parentId, owner_id: user.id, is_root: isRoot,
      name: hideName ? '' : (name || state.currentUser.name), hide_name: hideName, country
    });
    if (error) return toast('تعذّر الانضمام: ' + arErr(error));
    state.selectedSunnahId = activeModalSunnahId; state.invitedParentId = null; saveState();
    lnForm.reset(); closeLearnerModal();
    toast('تم انضمام الحلقة وربطها بحسابك.');
    await loadAll();
  });

  // إحياء سنة عن الغير: نفس حقول «أحيي سنة» وتمر بمراجعة الإدارة
  const lgForm = fresh('legacyForm');
  lgForm && lgForm.addEventListener('submit', (e) => {
    e.preventDefault();
    requireUserAccount(async () => {
      const v = (id) => ($(id) && $(id).value || '').trim();
      const loved = v('lgLovedOne'), name = v('lgCreator');
      const row = {
        title: v('lgTitle'), source: v('lgSource'), hadith: v('lgHadith'), how_to: v('lgHowTo'),
        condition: v('lgCondition') || null, creator: name ? (name + ' عن ' + loved) : ('عن ' + loved), country: v('lgCountry'),
        hide_name: $('lgHideName').checked, status: 'pending',
        owner_id: user.id, owner_email: user.email.toLowerCase(),
        history: [{ at: new Date().toISOString(), action: 'أرسلها العضو إحياءً عن ' + loved, to: 'pending', on_behalf: loved }]
      };
      if (!loved || !row.title || !row.source || !row.hadith || !row.how_to || !row.country) return toast('يرجى استكمال الحقول المطلوبة.');
      const b = lgForm.querySelector('button[type="submit"]'); if (b) b.disabled = true;
      const { error } = await sb.from('ah_submissions').insert(row);
      if (b) b.disabled = false;
      if (error) return toast('لم تُرسل السنة: ' + arErr(error));
      lgForm.reset(); toast('وصلت السنة للإدارة وهي الآن قيد المراجعة.'); await loadAll();
    });
  });

  // رسالة عامة من الإدارة لعضو بالبريد (أو للجميع)
  const sendMsg = fresh('adminSendMsgBtn');
  sendMsg && sendMsg.addEventListener('click', async () => {
    if (!isAdmin) return;
    const to = ($('adminMsgTargetEmail').value || '').trim().toLowerCase();
    const subject = ($('adminMsgSubject').value || '').trim() || 'رسالة من الإدارة';
    const body = ($('adminMsgBody').value || '').trim();
    if (!body) return toast('اكتبي نص الرسالة أولًا.');
    let member_id = null;
    if (to) {
      const p = await sb.from('ah_profiles').select('id').eq('email', to).maybeSingle();
      if (!p.data) return toast('لا يوجد عضو مسجّل بهذا البريد.');
      member_id = p.data.id;
    }
    const { error } = await sb.from('ah_messages').insert({ member_id, sender: 'admin', subject, body });
    if (error) return toast('تعذّر الإرسال: ' + arErr(error));
    $('adminMsgSubject').value = ''; $('adminMsgBody').value = '';
    toast('تم إرسال الرسالة.'); await loadAll();
  });

  // تعليم رسائل العضو كمقروءة
  const markRead = fresh('markMessagesReadBtn');
  markRead && markRead.addEventListener('click', async () => {
    if (!user) return;
    const ids = cloud.msgs.filter((m) => m.sender === 'admin' && !m.read_by_member && m.member_id === user.id).map((m) => m.id);
    if (ids.length) await sb.from('ah_messages').update({ read_by_member: true }).in('id', ids);
    await loadAll();
  });

  // إزالة فتح لوحة الإدارة من شعار ذيل الموقع وزر التصفير المحلي
  fresh('footerBrandTrigger');
  fresh('adminResetLocalBtn');
  const resetAll = fresh('resetAllBtn'); if (resetAll) resetAll.classList.add('hidden');
  const adminLoginForm = fresh('adminLoginForm'); if (adminLoginForm) adminLoginForm.addEventListener('submit', (e) => e.preventDefault());
  const adminLoginBox = $('adminLoginBox'); if (adminLoginBox) adminLoginBox.classList.add('hidden');

  // إغلاق لوحة الإدارة / فتحها يُعلّم الرسائل كمقروءة
  const _openAdmin = window.openAdminGateModal;
  window.openAdminGateModal = function () { _openAdmin(); markAdminRead().then(() => setTimeout(scheduleLoad, 300)); };

  // ---------- التحديث الفوري ----------
  try {
    sb.channel('ahyeha-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ah_submissions' }, (p) => {
        if (isAdmin && p.eventType === 'INSERT') toast('وصلت سنة جديدة بانتظار الاعتماد في لوحة الإدارة.');
        scheduleLoad();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ah_chain_nodes' }, scheduleLoad)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ah_messages' }, scheduleLoad)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ah_legacy' }, scheduleLoad)
      .subscribe();
  } catch (_) {}
  // احتياط: تحديث دوري كل 30 ثانية
  setInterval(() => { if (!document.hidden) loadAll(); }, 30000);

  sb.auth.onAuthStateChange(async (event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      inRecovery = true;
      openUserAuthModal('recovery');
      $('recCodeHint').textContent = 'اكتب كلمة المرور الجديدة ثم اضغط زر التحديث.';
    }
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
      setTimeout(async () => { await refreshSession(session); scheduleLoad(); }, 0);
    }
  });

  // ---------- البدء ----------
  $('adminGateModal') && $('adminGateModal').classList.remove('is-open');
  renderEverything();
  refreshSession().then(loadAll);
})();
