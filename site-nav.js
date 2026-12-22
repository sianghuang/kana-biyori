'use strict';
(() => {
  const ZONES = [
    {
      id: 'kana',
      label: '基礎假名與詞彙',
      items: [
        {
          id: 'kana',
          label: '五十音',
          fullLabel: '五十音練習',
          desc: '平假名・片假名・N5～N3 雙語詞庫',
          path: '',
          zone: 'kana'
        },
        {
          id: 'picture-quiz',
          label: '看圖填假名',
          fullLabel: '看圖填假名',
          desc: '521 詞彙拼寫・十二鍵滑動鍵盤',
          path: 'picture-quiz/',
          zone: 'kana'
        }
      ]
    },
    {
      id: 'sentence',
      label: '整句與語感',
      items: [
        {
          id: 'sentences',
          label: '名句練習',
          fullLabel: '名句練習',
          desc: '精選 12 部經典名作・180 句深度日文跟讀',
          path: 'sentences/',
          zone: 'sentence'
        }
      ]
    },
    {
      id: 'song',
      label: '歌詞跟讀練習',
      items: [
        {
          id: 'stay-with-me',
          label: 'Stay With Me',
          fullLabel: 'Stay With Me',
          desc: '松原みき · City Pop',
          path: 'stay-with-me/',
          zone: 'song'
        },
        {
          id: 'lemon',
          label: 'Lemon',
          fullLabel: 'Lemon',
          desc: '米津玄師 · J-Pop / 自訂歌詞',
          path: 'lemon/',
          zone: 'song'
        },
        {
          id: 'butter-fly',
          label: 'Butter-Fly',
          fullLabel: 'Butter-Fly',
          desc: '和田光司 · 數碼寶貝大冒險',
          path: 'butter-fly/',
          zone: 'song'
        },
        {
          id: 'pokemon-master',
          label: 'めざせポケモンマスター',
          fullLabel: 'めざせポケモンマスター',
          desc: '松本梨香 · 神奇寶貝',
          path: 'pokemon-master/',
          zone: 'song'
        }
      ]
    }
  ];

  const header = document.querySelector('[data-site-nav]');
  if (!header) return;

  const currentPage = (header.getAttribute('data-page') || '').trim();
  const rawBase = (header.getAttribute('data-base') || '.').replace(/\/+$/, '');
  const hrefFor = path => {
    if (!path) return rawBase === '.' ? './' : rawBase + '/';
    return rawBase + '/' + path;
  };

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const makeSvg = (cls, pathD, viewBox = '0 0 16 16') => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    if (cls) svg.setAttribute('class', cls);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', pathD);
    svg.appendChild(p);
    return svg;
  };

  const mount = header.querySelector('[data-nav-mount]');
  const mobileSlot = header.querySelector('[data-nav-mobile-toggle]');
  if (!mount) return;

  const songZone = ZONES.find(z => z.id === 'song');
  const songs = songZone ? songZone.items : [];
  const isSongPage = songs.some(item => item.id === currentPage);

  // 1. Build Desktop Navigation
  const nav = el('nav', 'kn-nav');
  nav.setAttribute('aria-label', '全站功能導覽');

  const directItems = [
    ...ZONES[0].items,
    ...ZONES[1].items
  ];

  for (const item of directItems) {
    const active = item.id === currentPage;
    const link = el('a', 'kn-link' + (active ? ' is-active' : ''));
    link.href = hrefFor(item.path);
    link.dataset.zone = item.zone;
    if (active) link.setAttribute('aria-current', 'page');
    link.append(el('span', 'kn-dot'), document.createTextNode(item.label));
    nav.append(link);
  }

  // Songs Dropdown
  const dropdown = el('div', 'kn-dropdown');
  const dropdownBtn = el('button', 'kn-dropdown-toggle' + (isSongPage ? ' is-active' : ''));
  dropdownBtn.type = 'button';
  dropdownBtn.dataset.zone = 'song';
  dropdownBtn.setAttribute('aria-haspopup', 'true');
  dropdownBtn.setAttribute('aria-expanded', 'false');
  dropdownBtn.setAttribute('aria-controls', 'knSongsMenu');
  dropdownBtn.append(
    el('span', 'kn-dot'),
    document.createTextNode('歌詞練習'),
    makeSvg('kn-caret', 'M4 6l4 4 4-4')
  );

  const dropdownPanel = el('div', 'kn-dropdown-panel');
  dropdownPanel.id = 'knSongsMenu';
  dropdownPanel.hidden = true;

  const heading = el('div', 'kn-dropdown-heading');
  heading.append(
    el('span', '', 'SONGS · 歌詞跟讀'),
    el('span', '', songs.length + ' 首')
  );
  const dropdownList = el('ul', 'kn-dropdown-list');

  for (const song of songs) {
    const li = el('li');
    const active = song.id === currentPage;
    const a = el('a', 'kn-dropdown-item' + (active ? ' is-active' : ''));
    a.href = hrefFor(song.path);
    if (active) a.setAttribute('aria-current', 'page');
    const copy = el('span', 'kn-dropdown-copy');
    copy.append(
      el('span', 'kn-dropdown-title', song.fullLabel),
      el('span', 'kn-dropdown-meta', song.desc)
    );
    a.append(copy);
    if (active) a.append(el('span', 'kn-active-badge', '目前'));
    li.append(a);
    dropdownList.append(li);
  }

  dropdownPanel.append(heading, dropdownList);
  dropdown.append(dropdownBtn, dropdownPanel);
  nav.append(dropdown);
  mount.replaceWith(nav);

  // 2. Build Mobile Menu Toggle + Drawer + Backdrop
  const menuBtn = el('button', 'kn-menu-btn');
  menuBtn.type = 'button';
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-controls', 'knMobilePanel');
  menuBtn.setAttribute('aria-label', '開啟全站功能選單');
  const iconBars = makeSvg('kn-menu-icon', 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11');
  const iconClose = makeSvg('kn-menu-icon', 'M4 4l8 8M12 4l-8 8');
  iconClose.setAttribute('hidden', '');
  const menuLabel = el('span', 'kn-menu-btn-label', '選單');
  menuBtn.append(iconBars, iconClose, menuLabel);

  if (mobileSlot) {
    mobileSlot.replaceWith(menuBtn);
  } else {
    const right = header.querySelector('.kn-right');
    if (right) right.append(menuBtn);
  }

  const mobilePanel = el('div', 'kn-mobile-panel');
  mobilePanel.id = 'knMobilePanel';
  mobilePanel.hidden = true;
  mobilePanel.setAttribute('role', 'region');
  mobilePanel.setAttribute('aria-label', '全站功能選單');

  const mobileInner = el('div', 'kn-mobile-inner');
  for (const zone of ZONES) {
    const group = el('section', 'kn-mobile-group');
    group.dataset.zone = zone.id;
    group.append(el('div', 'kn-mobile-group-title', zone.label));

    const ul = el('ul', 'kn-mobile-list');
    for (const item of zone.items) {
      const li = el('li');
      const active = item.id === currentPage;
      const a = el('a', 'kn-mobile-link' + (active ? ' is-active' : ''));
      a.href = hrefFor(item.path);
      if (active) a.setAttribute('aria-current', 'page');

      const copy = el('span', 'kn-mobile-copy');
      copy.append(
        el('span', 'kn-mobile-label', item.fullLabel),
        el('span', 'kn-mobile-desc', item.desc)
      );
      a.append(copy);
      if (active) {
        a.append(el('span', 'kn-mobile-tag', '目前'));
      } else {
        const arrow = el('span', 'kn-mobile-arrow', '→');
        arrow.setAttribute('aria-hidden', 'true');
        a.append(arrow);
      }
      li.append(a);
      ul.append(li);
    }

    group.append(ul);
    mobileInner.append(group);
  }

  mobilePanel.append(mobileInner);
  header.append(mobilePanel);

  const backdrop = el('div', 'kn-backdrop');
  backdrop.hidden = true;
  header.insertAdjacentElement('afterend', backdrop);

  // 3. Interactive State & Keyboard Controls
  function setDropdownOpen(open) {
    dropdownBtn.setAttribute('aria-expanded', String(open));
    dropdownPanel.hidden = !open;
  }

  function setMobileOpen(open) {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? '關閉全站功能選單' : '開啟全站功能選單');
    mobilePanel.hidden = !open;
    backdrop.hidden = !open;
    if (open) {
      iconBars.setAttribute('hidden', '');
      iconClose.removeAttribute('hidden');
      menuLabel.textContent = '關閉';
    } else {
      iconBars.removeAttribute('hidden');
      iconClose.setAttribute('hidden', '');
      menuLabel.textContent = '選單';
    }
  }

  dropdownBtn.addEventListener('click', event => {
    event.stopPropagation();
    const next = dropdownPanel.hidden;
    setMobileOpen(false);
    setDropdownOpen(next);
  });

  dropdownBtn.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setDropdownOpen(true);
      const first = dropdownPanel.querySelector('a');
      if (first) first.focus();
    }
  });

  dropdownPanel.addEventListener('keydown', event => {
    const items = [...dropdownPanel.querySelectorAll('a')];
    const idx = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    }
  });

  menuBtn.addEventListener('click', event => {
    event.stopPropagation();
    const next = mobilePanel.hidden;
    setDropdownOpen(false);
    setMobileOpen(next);
  });

  backdrop.addEventListener('click', () => setMobileOpen(false));

  document.addEventListener('click', event => {
    if (!dropdownPanel.hidden && !dropdown.contains(event.target)) {
      setDropdownOpen(false);
    }
    if (!mobilePanel.hidden && !header.contains(event.target)) {
      setMobileOpen(false);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!dropdownPanel.hidden) {
      setDropdownOpen(false);
      dropdownBtn.focus();
    }
    if (!mobilePanel.hidden) {
      setMobileOpen(false);
      menuBtn.focus();
    }
  });

  if (typeof window.matchMedia === 'function') {
    const desktopMq = window.matchMedia('(min-width: 861px)');
    const onResize = e => {
      if (e.matches && !mobilePanel.hidden) setMobileOpen(false);
    };
    if (typeof desktopMq.addEventListener === 'function') {
      desktopMq.addEventListener('change', onResize);
    }
  }
})();
