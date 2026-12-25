(() => {
  const DEVICE_KEY = 'ahyeaha_device_id_v1';
  const DAILY_FLAG_PREFIX = 'ahyeaha_seen_day_';
  const TOTAL_FLAG_KEY = 'ahyeaha_seen_total_v1';
  const LOCAL_COUNTS_KEY = 'ahyeaha_visitor_counts_v1';
  const IP_CACHE_KEY = 'ahyeaha_ip_cache_v1';

  const getTodayKey = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const getCookie = (name) => {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  };

  const setCookie = (name, value, days = 365) => {
    const maxAge = days * 86400;
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  };

  const getDeviceId = () => {
    let id = '';
    try { id = localStorage.getItem(DEVICE_KEY) || ''; } catch (_) {}
    if (!id) id = getCookie(DEVICE_KEY);
    if (!id) {
      const fp = [
        navigator.language || '',
        screen.width || 0,
        screen.height || 0,
        Intl.DateTimeFormat().resolvedOptions().timeZone || ''
      ].join('|');
      const rand = Math.random().toString(36).slice(2, 10);
      id = `dev_${btoa(unescape(encodeURIComponent(fp))).slice(0, 12)}_${rand}`;
    }
    try { localStorage.setItem(DEVICE_KEY, id); } catch (_) {}
    setCookie(DEVICE_KEY, id, 365);
    return id;
  };

  const getPublicIp = async () => {
    try {
      const cached = sessionStorage.getItem(IP_CACHE_KEY);
      if (cached) return cached;
    } catch (_) {}

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const res = await fetch('https://api.ipify.org?format=json', { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) return '';
      const data = await res.json();
      const ip = (data?.ip || '').trim();
      if (ip) {
        try { sessionStorage.setItem(IP_CACHE_KEY, ip); } catch (_) {}
      }
      return ip;
    } catch (_) {
      return '';
    }
  };

  const readLocalCounts = () => {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_COUNTS_KEY) || '{}');
    } catch (_) {
      return {};
    }
  };

  const writeLocalCounts = (data) => {
    try {
      localStorage.setItem(LOCAL_COUNTS_KEY, JSON.stringify(data));
    } catch (_) {}
  };

  const findStatsGrid = () => {
    const candidates = Array.from(document.querySelectorAll('div, section'));
    for (const el of candidates) {
      const text = el.textContent || '';
      if (
        text.includes('حلقات السلاسل') &&
        text.includes('محيون اليوم') &&
        text.includes('سنن بانتظار الاعتماد') &&
        text.includes('الدول المشاركة')
      ) {
        const grid = Array.from(el.querySelectorAll('div')).find((child) => {
          const cText = child.textContent || '';
          const childCards = child.children?.length || 0;
          return childCards >= 4 && cText.includes('حلقات السلاسل') && cText.includes('الدول المشاركة');
        });
        if (grid) return grid;
      }
    }
    return null;
  };

  const ensureCards = (todayVal, totalVal) => {
    const grid = findStatsGrid();
    if (!grid) return;

    if (!grid.className.includes('grid-cols-2')) {
      grid.style.display = 'grid';
      grid.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
      grid.style.gap = '14px';
    }

    const templateCard = grid.firstElementChild;
    const cardClass = templateCard
      ? templateCard.className
      : 'bg-white rounded-3xl p-5 shadow-sm border border-stone-100';

    const makeCard = (id, label, value, colorHex) => {
      let card = document.getElementById(id);
      if (!card) {
        card = document.createElement('div');
        card.id = id;
        card.className = cardClass;
        card.innerHTML = `
          <div style="font-size:13px;color:#57534e;margin-bottom:10px;text-align:right;">${label}</div>
          <div data-val style="font-size:32px;font-weight:800;line-height:1.1;text-align:left;color:${colorHex};">0</div>
        `;
        grid.appendChild(card);
      }
      const valEl = card.querySelector('[data-val]');
      if (valEl) valEl.textContent = String(value);
    };

    makeCard('v4TodayVisitorsCard', 'الزوار اليوم', todayVal, '#0f766e');
    makeCard('v4TotalVisitorsCard', 'إجمالي زوار الموقع', totalVal, '#1d4ed8');
  };

  const updateLocalVisit = () => {
    const today = getTodayKey();
    const dayFlag = DAILY_FLAG_PREFIX + today;
    const counts = readLocalCounts();

    if (counts.day !== today) {
      counts.day = today;
      counts.todayCount = 0;
    }
    counts.totalCount = Number(counts.totalCount || 0);
    counts.todayCount = Number(counts.todayCount || 0);

    let seenDay = false;
    try { seenDay = Boolean(localStorage.getItem(dayFlag)) || getCookie(dayFlag) === '1'; } catch (_) {}

    let seenTotal = false;
    try { seenTotal = Boolean(localStorage.getItem(TOTAL_FLAG_KEY)) || getCookie(TOTAL_FLAG_KEY) === '1'; } catch (_) {}

    if (!seenDay) {
      counts.todayCount += 1;
      try { localStorage.setItem(dayFlag, '1'); } catch (_) {}
      setCookie(dayFlag, '1', 2);
    }

    if (!seenTotal) {
      counts.totalCount += 1;
      try { localStorage.setItem(TOTAL_FLAG_KEY, '1'); } catch (_) {}
      setCookie(TOTAL_FLAG_KEY, '1', 365);
    }

    writeLocalCounts(counts);
    return { today: counts.todayCount, total: counts.totalCount };
  };

  const syncWithSupabase = async (deviceId, ipAddr, todayKey, localCounts) => {
    const sb = window.sb || window.supabaseClient || null;
    if (!sb?.from) return localCounts;

    try {
      await sb
        .from('site_visitors')
        .upsert(
          {
            device_id: deviceId,
            ip_address: ipAddr || null,
            visit_date: todayKey,
            last_seen: new Date().toISOString()
          },
          { onConflict: 'device_id,visit_date', ignoreDuplicates: false }
        );

      const [{ data: todayRows }, { data: allRows }] = await Promise.all([
        sb.from('site_visitors').select('device_id, ip_address').eq('visit_date', todayKey),
        sb.from('site_visitors').select('device_id, ip_address')
      ]);

      const countUnique = (rows) => {
        const set = new Set();
        (rows || []).forEach((r) => {
          set.add(r.ip_address ? `ip:${r.ip_address}` : `dev:${r.device_id}`);
        });
        return set.size;
      };

      const todayUnique = countUnique(todayRows);
      const totalUnique = countUnique(allRows);

      return {
        today: todayUnique > 0 ? todayUnique : localCounts.today,
        total: totalUnique > 0 ? totalUnique : localCounts.total
      };
    } catch (_) {
      return localCounts;
    }
  };

  const run = async () => {
    const deviceId = getDeviceId();
    const todayKey = getTodayKey();
    const localCounts = updateLocalVisit();
    ensureCards(localCounts.today, localCounts.total);

    const ipAddr = await getPublicIp();
    const synced = await syncWithSupabase(deviceId, ipAddr, todayKey, localCounts);
    ensureCards(synced.today, synced.total);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }

  new MutationObserver(() => {
    const counts = readLocalCounts();
    if (counts.day === getTodayKey()) {
      ensureCards(counts.todayCount || 0, counts.totalCount || 0);
    }
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
})();
