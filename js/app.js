/* ============================================
   TermuxVoid - live registry
   ============================================ */

const App = (() => {
  const PREVIEW = 10;
  let allPackages = [];
  let group = 'all';
  let showAll = false;
  let query = '';
  let debounceTimer = null;

  async function init() {
    setupSearch();
    setupGroups();
    setupScrollChrome();
    await loadPackages();
  }

  async function loadPackages() {
    const grid = document.getElementById('toolsGrid');
    grid.innerHTML = `<div class="loader loader--full"><span class="loader__spinner"></span><span>Reading repository index…</span></div>`;

    try {
      allPackages = await PackagesParser.fetchPackages();
      allPackages.sort((a, b) => a.name.localeCompare(b.name));
      renderGroups();
      updateStats(allPackages.length);
      stampIndex(allPackages.length);
      applyFilters();

      if (location.hash) {
        const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) target.scrollIntoView();
      }
    } catch (error) {
      gridError(grid, error.message);
    }
  }

  function setupSearch() {
    const input = document.getElementById('searchInput');
    const clear = document.getElementById('searchClear');
    if (!input || !clear) return;

    input.addEventListener('input', () => {
      query = input.value;
      clear.classList.toggle('visible', query.length > 0);
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        showAll = false;
        applyFilters();
      }, 120);
    });

    clear.addEventListener('click', () => {
      input.value = '';
      query = '';
      clear.classList.remove('visible');
      showAll = false;
      applyFilters();
      input.focus();
    });

    document.addEventListener('keydown', (event) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        input.focus();
      }
      if (event.key === 'Escape' && document.activeElement === input) input.blur();
    });
  }

  function setupGroups() {
    const holder = document.getElementById('groupChips');
    if (!holder) return;
    holder.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-group]');
      if (!chip || chip.dataset.group === group) return;
      group = chip.dataset.group;
      showAll = false;
      holder.querySelectorAll('[data-group]').forEach((item) => {
        const active = item.dataset.group === group;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      applyFilters();
    });
  }

  function renderGroups() {
    const holder = document.getElementById('groupChips');
    if (!holder) return;

    const counts = {};
    allPackages.forEach((pkg) => {
      const key = TV.groupKey(pkg.section);
      counts[key] = (counts[key] || 0) + 1;
    });

    holder.innerHTML = TV.GROUPS.filter((item) => item.key === 'all' || counts[item.key])
      .map((item) => {
        const count = item.key === 'all' ? allPackages.length : counts[item.key];
        return `<button type="button" class="chip${item.key === group ? ' is-active' : ''}" data-group="${item.key}" aria-pressed="${item.key === group}">
          <span class="chip__icon" style="-webkit-mask-image:url(${TV.categoryIcon(item.key)});mask-image:url(${TV.categoryIcon(item.key)})" aria-hidden="true"></span>
          <span>${item.label}</span><b>${count}</b>
        </button>`;
      })
      .join('');

  }

  function applyFilters() {
    const needle = query.trim().toLowerCase();
    const results = allPackages.filter((pkg) => {
      if (group !== 'all' && TV.groupKey(pkg.section) !== group) return false;
      if (!needle) return true;
      return [pkg.name, pkg.description, pkg.section, TV.groupLabel(pkg.section)]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });

    const grid = document.getElementById('toolsGrid');
    renderTools(grid, results, needle);
    updateMeta(results.length, allPackages.length, needle);
  }

  function renderTools(container, packages, needle) {
    if (!packages.length) {
      const label = query.trim()
        ? 'No tools match “' + TV.escapeHtml(query.trim()) + '”'
        : 'No tools in ' + TV.escapeHtml(TV.groupMeta(group).label);
      container.innerHTML = `<div class="empty-state empty-state--full">
        <span class="empty-state__icon">?</span>
        <p>${label}.</p>
        <button type="button" class="btn btn--small" data-action="reset"><svg class="ico ico--xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>Clear filters</button>
      </div>`;
      return;
    }

    const capped = !needle && group === 'all' && !showAll && packages.length > PREVIEW;
    const shown = capped ? packages.slice(0, PREVIEW) : packages;

    let html = shown.map((pkg) => toolRecord(pkg)).join('');
    if (capped) {
      html += `<div class="viewmore">
        <button type="button" class="btn btn--paper" data-action="viewall">View all ${packages.length} tools <svg class="ico ico--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      </div>`;
    }
    container.innerHTML = html;
  }

  function toolRecord(pkg) {
    const name = TV.escapeHtml(pkg.name);
    const command = TV.installCommand(pkg.name);
    const groupKey = TV.groupKey(pkg.section);
    const groupLabel = TV.groupLabel(pkg.section);
    const homepage = TV.safeUrl(pkg.homepage);
    const link = homepage
      ? `<a class="record__link" href="${TV.escapeHtml(homepage)}" target="_blank" rel="noopener">Homepage <svg class="ico ico--xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>`
      : '';

    return `<article class="record" data-group="${groupKey}">
      <div class="record__top">
        <span class="record__icon"><img class="tool-icon" src="${TV.iconFor(pkg.name)}" alt="" width="40" height="40" loading="lazy"></span>
        <div class="record__title">
          <a class="record__name" href="tool.html?name=${encodeURIComponent(pkg.name)}">${name}</a>
          ${pkg.version ? `<span class="record__ver">v${TV.escapeHtml(pkg.version)}</span>` : ''}
        </div>
        <span class="record__cat">${TV.escapeHtml(groupLabel)}</span>
      </div>
      <p class="record__desc">${TV.escapeHtml(pkg.description)}</p>
      <div class="record__foot">
        <button type="button" class="record__install" data-copy="${TV.escapeHtml(command)}" aria-label="Copy install command for ${name}"><span class="copy-label">$ ${TV.escapeHtml(command)}</span><svg class="ico ico--sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="1"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg></button>
        <div class="record__links">
          ${link}
          <a class="record__more" href="tool.html?name=${encodeURIComponent(pkg.name)}">Details <svg class="ico ico--xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        </div>
      </div>
    </article>`;
  }

  function updateMeta(shown, total, needle) {
    const meta = document.getElementById('searchMeta');
    if (!meta) return;
    if (needle) {
      meta.innerHTML = `<strong>${shown}</strong> of <strong>${total}</strong> tools for “${TV.escapeHtml(query.trim())}”`;
    } else if (group !== 'all') {
      meta.innerHTML = `<strong>${shown}</strong> tools in <strong>${TV.escapeHtml(TV.groupMeta(group).label)}</strong>`;
    } else if (total > PREVIEW && !showAll) {
      meta.innerHTML = `Showing <strong>${PREVIEW}</strong> of <strong>${total}</strong> tools · search or view all`;
    } else {
      meta.innerHTML = `<strong>${total}</strong> tools · sorted alphabetically`;
    }
  }

  function updateStats(count) {
    const input = document.getElementById('searchInput');
    if (input) input.placeholder = 'Search ' + count + ' packages…';
    const countEl = document.getElementById('toolCount');
    if (!countEl) return;

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      countEl.textContent = count;
      return;
    }

    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / 620, 1);
      countEl.textContent = Math.round((1 - Math.pow(1 - progress, 3)) * count);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function stampIndex(count) {
    const now = new Date();
    const clock = now.toISOString().slice(11, 16);
    const stamp = document.getElementById('syncStamp');
    const aside = document.getElementById('syncAside');
    if (stamp) {
      stamp.textContent = 'Index loaded ' + clock + ' UTC';
    }
    if (aside) aside.textContent = count + ' tools · APT + Pacman';
  }

  function gridError(container, message) {
    container.innerHTML = `<div class="error-state error-state--full">
      <span class="error-state__icon">!</span>
      <p class="error-state__msg">Could not read the repository index: ${TV.escapeHtml(message)}</p>
      <button type="button" class="btn btn--small" data-action="retry"><svg class="ico ico--xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>Try again</button>
    </div>`;
    const aside = document.getElementById('syncAside');
    if (aside) aside.textContent = 'Index unreadable';
    const meta = document.getElementById('searchMeta');
    if (meta) meta.textContent = 'Index unavailable.';
  }

  function reset() {
    query = '';
    group = 'all';
    showAll = false;
    const input = document.getElementById('searchInput');
    const clear = document.getElementById('searchClear');
    if (input) input.value = '';
    if (clear) clear.classList.remove('visible');
    document.querySelectorAll('#groupChips [data-group]').forEach((chip) => {
      const active = chip.dataset.group === 'all';
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    applyFilters();
  }

  function setupScrollChrome() {
    const navLinks = Array.from(document.querySelectorAll('.masthead__nav a[href^="#"]'));
    const sections = navLinks
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);

    function onScroll() {
      const y = window.scrollY;
      if (!sections.length) return;
      let current = sections[0];
      sections.forEach((section) => {
        if (section.offsetTop - 150 <= y) current = section;
      });
      if (y + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        current = sections[sections.length - 1];
      }
      navLinks.forEach((link, index) => {
        const active = sections[index] === current;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }

  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'viewall') {
      showAll = true;
      applyFilters();
    }
    if (action.dataset.action === 'retry') loadPackages();
    if (action.dataset.action === 'reset') reset();
  });

  return { init, reset };
})();

document.addEventListener('DOMContentLoaded', App.init);
