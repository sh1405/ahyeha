(() => {
  const TRAVEL_SOURCE = 'رواه البخاري برقم 4418 ومسلم برقم 2767، 2769 واللفظ لمسلم';
  const TRAVEL_HADITH = 'قال كعب بن مالك في الحديث الطويل: "وكان إذا قدم من سفر بدأ بالمسجد فركع ركعتين ثم جلس للناس"';

  const SHOES_SOURCE = 'أخرجه البخاري برقم ٥٨٥٥ و مسلم برقم ٢٠٩٧ واللفظ للبخاري';
  const SHOES_HADITH = 'عن أبي هريرة رضي الله عنه أن رسول الله صلى الله عليه وسلم قال: " إذا انتعل أحدكم فليبدأ باليمين، وإذا نزع فليبدأ بالشمال، ليكن اليمنى أولهما تنعل وآخرهما تنزع"';

  const replaceInContainer = (container, sourceMatcher, newSource, hadithMatcher, newHadith) => {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    let node;
    let changed = false;

    while ((node = walker.nextNode())) {
      const raw = node.nodeValue || '';
      const trimmed = raw.trim();
      if (!trimmed) continue;

      if (sourceMatcher.test(trimmed)) {
        if (raw !== newSource) {
          node.nodeValue = newSource;
          changed = true;
        }
      } else if (hadithMatcher.test(raw)) {
        if (raw !== newHadith) {
          node.nodeValue = newHadith;
          changed = true;
        }
      }
    }
    return changed;
  };

  const applyHadithUpdates = () => {
    const cards = document.querySelectorAll('div, section, article');

    for (const card of cards) {
      const text = card.textContent || '';

      // 1) بطاقة القدوم من السفر
      if (
        card.dataset.hadithTravelDone !== '1' &&
        text.includes('الصلاة ركعتين في المسجد عند الرجوع من السفر')
      ) {
        const ok = replaceInContainer(
          card,
          /متفق عليه/,
          TRAVEL_SOURCE,
          /إذا قدم من سفر بدأ بالمسجد فركع ركعتين ثم جلس/,
          TRAVEL_HADITH
        );
        if (ok) card.dataset.hadithTravelDone = '1';
      }

      // 2) بطاقة الانتعال
      if (
        card.dataset.hadithShoesDone !== '1' &&
        text.includes('إذا انتعل أحدكم فليبدأ باليمنى')
      ) {
        const ok = replaceInContainer(
          card,
          /(متفق عليه|البخاري|مسلم|صحيح)/,
          SHOES_SOURCE,
          /إذا انتعل أحدكم فليبدأ باليمنى،?\s*وإذا نزع فليبدأ باليسرى/,
          SHOES_HADITH
        );
        if (ok) card.dataset.hadithShoesDone = '1';
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyHadithUpdates, { once: true });
  } else {
    applyHadithUpdates();
  }

  new MutationObserver(applyHadithUpdates).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();
