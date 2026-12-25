/* ALEXIS / ESSENTIAL SPACE
   Nothing Phone–inspired smart command palette & local recruiter Q&A engine.
   Zero external dependencies, zero API keys required, full keyboard accessibility. */
'use strict';

(() => {
  const SUGGESTIONS = [
    'What projects has Alexis built?',
    'Laravel',
    'Is he available for OJT?',
    'Copy email',
    'Play Snake',
    'Dark mode'
  ];

  let dialog = null;
  let input = null;
  let answerBox = null;
  let resultsList = null;
  let countEl = null;
  let previousFocus = null;
  let activeIndex = 0;
  let currentItems = [];
  let hostCallbacks = {};

  function normalize(text) {
    return String(text || '').toLowerCase().trim();
  }

  function tokenize(text) {
    return normalize(text).split(/[^a-z0-9+#./]+/).filter(Boolean);
  }

  function getCommands() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const audioOn = window.NothingAudio?.isEnabled();
    const glyphLabel = window.GlyphMatrix?.getModeLabel() || 'REACTIVE';
    const gridOn = document.documentElement.getAttribute('data-grid') !== 'off';
    return [
      { id: 'cmd-about', group: 'APPLICATION', title: 'Open About', subtitle: '001 / Profile specification & education', keywords: ['about', 'profile', 'bio', 'alexis', 'education'], run: () => hostCallbacks.openApp?.('about') },
      { id: 'cmd-projects', group: 'APPLICATION', title: 'Open Projects', subtitle: '002 / Selected engineering work (04)', keywords: ['projects', 'work', 'portfolio', 'demos'], run: () => hostCallbacks.openApp?.('projects') },
      { id: 'cmd-skills', group: 'APPLICATION', title: 'Open Skills', subtitle: '003 / 07 technologies & tools', keywords: ['skills', 'stack', 'tech', 'tools'], run: () => hostCallbacks.openApp?.('skills') },
      { id: 'cmd-contact', group: 'APPLICATION', title: 'Open Contact', subtitle: '004 / Direct email, LinkedIn & GitHub', keywords: ['contact', 'email', 'reach', 'linkedin', 'github'], run: () => hostCallbacks.openApp?.('contact') },
      { id: 'cmd-snake', group: 'ARCADE', title: 'Play Dot-Matrix Snake', subtitle: '005 / 20x20 retro Nothing arcade', keywords: ['snake', 'game', 'play', 'arcade'], run: () => hostCallbacks.openSnake?.() },
      { id: 'cmd-memory', group: 'ARCADE', title: 'Play Glyph Memory', subtitle: '005 / 3x3 LED pattern memory game', keywords: ['memory', 'glyph', 'simon', 'pattern', 'game', 'play', 'arcade'], run: () => hostCallbacks.openGameTab?.('memory') },
      { id: 'cmd-reflex', group: 'ARCADE', title: 'Play Signal Reflex', subtitle: '005 / Millisecond reaction speed test', keywords: ['reflex', 'reaction', 'speed', 'timer', 'game', 'play', 'arcade'], run: () => hostCallbacks.openGameTab?.('reflex') },
      { id: 'cmd-rps', group: 'ARCADE', title: 'Play Rock Paper Scissors', subtitle: '005 / First to 5 wins', keywords: ['rps', 'rock', 'paper', 'scissors', 'game'], run: () => hostCallbacks.openApp?.('game') },
      { id: 'cmd-theme', group: 'QUICK SETTING', title: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode', subtitle: 'Nothing OS display polarity', keywords: ['theme', 'dark', 'light', 'mode', 'appearance'], run: () => document.getElementById('themeToggle')?.click() },
      { id: 'cmd-audio', group: 'QUICK SETTING', title: audioOn ? 'Mute Glyph Audio' : 'Enable Glyph Audio', subtitle: 'Tactile Web Audio feedback ticks', keywords: ['audio', 'sound', 'mute', 'unmute', 'click', 'acoustics'], run: () => hostCallbacks.toggleAudio?.() },
      { id: 'cmd-glyph', group: 'QUICK SETTING', title: `Cycle Glyph Matrix (${glyphLabel})`, subtitle: 'Reactive / PHT Dot Clock / Signal / Stealth', keywords: ['glyph', 'led', 'matrix', 'lights', 'clock'], run: () => window.GlyphMatrix?.cycleMode() },
      { id: 'cmd-grid', group: 'QUICK SETTING', title: gridOn ? 'Hide Dot-Grid Surface' : 'Show Dot-Grid Surface', subtitle: 'Toggle Nothing OS canvas texture', keywords: ['grid', 'dots', 'background', 'surface'], run: () => hostCallbacks.toggleGrid?.() },
      { id: 'cmd-email', group: 'ACTION', title: 'Copy Email Address', subtitle: window.PortfolioData?.profile.email || 'a.palicte.558276@umindanao.edu.ph', keywords: ['copy', 'email', 'mail', 'address'], run: () => hostCallbacks.copyText?.(window.PortfolioData?.profile.email || 'a.palicte.558276@umindanao.edu.ph', 'Email address') },
      { id: 'cmd-github', group: 'ACTION', title: 'Copy GitHub Profile URL', subtitle: 'https://github.com/Alexis20050', keywords: ['copy', 'github', 'repo', 'code'], run: () => hostCallbacks.copyText?.('https://github.com/Alexis20050', 'GitHub URL') },
      { id: 'cmd-spec', group: 'ACTION', title: 'Print Profile Spec Sheet', subtitle: 'Nothing hardware manual style CV printout', keywords: ['print', 'resume', 'cv', 'spec', 'pdf', 'download'], run: () => hostCallbacks.printSpec?.() },
      { id: 'cmd-home', group: 'WORKSPACE', title: 'Return to Home Workspace', subtitle: 'Minimize all open windows', keywords: ['home', 'minimize', 'clear', 'desktop'], run: () => hostCallbacks.showHome?.() }
    ];
  }

  function findSmartAnswer(query) {
    const data = window.PortfolioData;
    if (!data || !query) return null;
    const q = normalize(query);
    const tokens = tokenize(q);
    if (!tokens.length) return null;

    // Check specific project match first for rich answers
    for (const proj of data.projects) {
      if (q.includes(proj.label.toLowerCase()) || proj.keywords.some(k => tokens.includes(k) && k.length > 4)) {
        if (tokens.length >= 2 || q.includes('veritas') || q.includes('dormihub') || q.includes('pos')) {
          return {
            title: `${proj.eyebrow.toUpperCase()} // ${proj.label.toUpperCase()}`,
            answer: proj.summary,
            meta: `${proj.role} • ${proj.year} • ${proj.stack.join(' / ')}`,
            actions: [
              { label: `Open ${proj.label}`, type: 'project', value: proj.index },
              ...(proj.demoUrl ? [{ label: 'Live Demo ↗', type: 'external', value: proj.demoUrl }] : [])
            ]
          };
        }
      }
    }

    // Score Q&A knowledge base entries
    let best = null;
    let bestScore = 0;
    for (const item of data.qa) {
      let score = 0;
      for (const trigger of item.triggers) {
        if (tokens.includes(trigger)) score += 3;
        else if (q.includes(trigger) && trigger.length >= 4) score += 2;
      }
      // Bonus for question framing
      if (/^(who|what|how|is|does|can|where|why)\b/.test(q) && score > 0) score += 2;
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }

    if (best && bestScore >= 3) {
      return {
        title: `ESSENTIAL BRIEF // ${best.title.toUpperCase()}`,
        answer: best.answer,
        meta: 'LOCAL SMART ENGINE • ZERO LATENCY',
        actions: best.actions
      };
    }
    return null;
  }

  function searchItems(query) {
    const data = window.PortfolioData;
    const q = normalize(query);
    const tokens = tokenize(q);
    const items = [];

    const scoreMatch = (fields, keywords = []) => {
      if (!q) return 1;
      const hay = normalize(fields.join(' '));
      let score = 0;
      if (hay.includes(q)) score += 10;
      for (const t of tokens) {
        if (hay.includes(t)) score += 4;
        if (keywords.some(k => k.includes(t))) score += 5;
      }
      return score;
    };

    // Projects
    if (data) {
      data.projects.forEach(p => {
        const score = scoreMatch([p.title, p.label, p.summary, ...p.stack], p.keywords);
        if (score > 0) {
          items.push({
            score: score + 2,
            group: 'PROJECT',
            title: p.title,
            subtitle: `${p.status} • ${p.stack.join(' · ')}`,
            badge: `0${p.index + 1}`,
            run: () => hostCallbacks.openProject?.(p.index)
          });
        }
      });

      // Skills
      data.skills.forEach(s => {
        const score = scoreMatch([s.name, s.category, s.summary], s.keywords);
        if (score > 0) {
          items.push({
            score: score + 1,
            group: 'SKILL',
            title: s.name,
            subtitle: s.projectIndices.length ? `${s.category} • Linked to ${s.projectIndices.length} project(s)` : s.category,
            badge: 'TECH',
            run: () => hostCallbacks.openSkill?.(s.id)
          });
        }
      });
    }

    // Commands
    getCommands().forEach(cmd => {
      const score = scoreMatch([cmd.title, cmd.subtitle, cmd.group], cmd.keywords);
      if (score > 0) {
        items.push({
          score,
          group: cmd.group,
          title: cmd.title,
          subtitle: cmd.subtitle,
          badge: cmd.group === 'QUICK SETTING' ? 'SYS' : 'CMD',
          run: cmd.run
        });
      }
    });

    items.sort((a, b) => b.score - a.score);
    return q ? items.slice(0, 8) : items.slice(0, 7);
  }

  function runAction(action) {
    if (!action) return;
    close();
    if (action.type === 'app') hostCallbacks.openApp?.(action.value);
    else if (action.type === 'project') hostCallbacks.openProject?.(action.value);
    else if (action.type === 'external') window.open(action.value, '_blank', 'noopener,noreferrer');
    else if (action.type === 'command') {
      if (action.value === 'copy-email') hostCallbacks.copyText?.(window.PortfolioData?.profile.email || 'a.palicte.558276@umindanao.edu.ph', 'Email address');
      else if (action.value === 'copy-github') hostCallbacks.copyText?.('https://github.com/Alexis20050', 'GitHub URL');
      else if (action.value === 'open-snake') hostCallbacks.openSnake?.();
      else if (action.value === 'open-memory') hostCallbacks.openGameTab?.('memory');
      else if (action.value === 'open-reflex') hostCallbacks.openGameTab?.('reflex');
      else if (action.value === 'print-spec') hostCallbacks.printSpec?.();
    }
  }

  function render() {
    if (!dialog) return;
    const query = input.value;
    const smart = findSmartAnswer(query);
    currentItems = searchItems(query);
    activeIndex = Math.min(activeIndex, Math.max(0, currentItems.length - 1));

    // Render Smart Answer Card
    answerBox.replaceChildren();
    if (smart) {
      answerBox.hidden = false;
      const card = document.createElement('div');
      card.className = 'essential-answer-card';
      const head = document.createElement('div');
      head.className = 'essential-answer-card__head';
      head.innerHTML = `<span class="signal-dot signal-dot--active" aria-hidden="true"></span><span>${smart.title}</span>`;
      const body = document.createElement('p');
      body.className = 'essential-answer-card__text';
      body.textContent = smart.answer;
      const meta = document.createElement('p');
      meta.className = 'essential-answer-card__meta';
      meta.textContent = smart.meta;
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'essential-answer-card__actions';
      (smart.actions || []).forEach(act => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'essential-chip';
        btn.textContent = act.label;
        btn.addEventListener('click', () => runAction(act));
        actionsWrap.append(btn);
      });
      card.append(head, body, meta, actionsWrap);
      answerBox.append(card);
    } else {
      answerBox.hidden = true;
    }

    // Render Results List
    resultsList.replaceChildren();
    if (!currentItems.length) {
      const empty = document.createElement('p');
      empty.className = 'essential-empty';
      empty.textContent = 'No direct matches. Try "Laravel", "DormiHub", "OJT", "Snake", or "Dark mode".';
      resultsList.append(empty);
    } else {
      currentItems.forEach((item, index) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `essential-item${index === activeIndex ? ' is-selected' : ''}`;
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', String(index === activeIndex));
        btn.innerHTML = `
          <span class="essential-item__badge font-dot">${item.badge}</span>
          <span class="essential-item__main">
            <span class="essential-item__title"></span>
            <span class="essential-item__sub"></span>
          </span>
          <span class="essential-item__group">${item.group}</span>`;
        btn.querySelector('.essential-item__title').textContent = item.title;
        btn.querySelector('.essential-item__sub').textContent = item.subtitle;
        btn.addEventListener('mouseenter', () => {
          activeIndex = index;
          syncSelection();
        });
        btn.addEventListener('click', () => execute(index));
        resultsList.append(btn);
      });
    }

    if (countEl) {
      countEl.textContent = `${String(currentItems.length).padStart(2, '0')} RESULTS`;
    }
  }

  function syncSelection() {
    Array.from(resultsList.querySelectorAll('.essential-item')).forEach((el, idx) => {
      const selected = idx === activeIndex;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-selected', String(selected));
      if (selected) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function execute(index) {
    const item = currentItems[index];
    if (!item) return;
    window.NothingAudio?.click();
    close();
    item.run?.();
  }

  function ensureDialog() {
    if (dialog) return;
    dialog = document.createElement('div');
    dialog.className = 'essential-backdrop';
    dialog.id = 'essentialSpace';
    dialog.hidden = true;
    dialog.innerHTML = `
      <div class="essential-panel" role="dialog" aria-modal="true" aria-labelledby="essentialTitle">
        <header class="essential-header">
          <div class="essential-header__brand">
            <span class="signal-dot signal-dot--active" aria-hidden="true"></span>
            <h2 id="essentialTitle" class="font-dot">ESSENTIAL SPACE</h2>
          </div>
          <span class="essential-header__count font-dot" id="essentialCount">00 RESULTS</span>
          <button type="button" class="essential-close" aria-label="Close Essential Space">×</button>
        </header>
        <div class="essential-search">
          <span class="essential-search__icon font-dot" aria-hidden="true">⌘</span>
          <input type="search" id="essentialInput" class="essential-input" placeholder="Ask about Alexis, search projects, or run an OS command…" autocomplete="off" spellcheck="false" aria-label="Search portfolio or ask a question">
          <kbd class="essential-kbd">ESC</kbd>
        </div>
        <div class="essential-prompts" aria-label="Suggested prompts"></div>
        <div class="essential-body">
          <div class="essential-answer" id="essentialAnswer" hidden></div>
          <div class="essential-results" id="essentialResults" role="listbox" aria-label="Matching actions and items"></div>
        </div>
        <footer class="essential-footer">
          <span>↑↓ NAVIGATE • ENTER RUN • ESC CLOSE</span>
          <span class="font-dot">NOTHING OS // SMART INDEX</span>
        </footer>
      </div>`;

    document.body.append(dialog);
    input = dialog.querySelector('#essentialInput');
    answerBox = dialog.querySelector('#essentialAnswer');
    resultsList = dialog.querySelector('#essentialResults');
    countEl = dialog.querySelector('#essentialCount');

    const promptsWrap = dialog.querySelector('.essential-prompts');
    SUGGESTIONS.forEach(text => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'essential-prompt';
      chip.textContent = text;
      chip.addEventListener('click', () => {
        input.value = text;
        activeIndex = 0;
        render();
        window.GlyphMatrix?.pulse('essential');
        window.NothingAudio?.click();
        input.focus();
      });
      promptsWrap.append(chip);
    });

    dialog.querySelector('.essential-close').addEventListener('click', () => close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) close();
    });

    input.addEventListener('input', () => {
      activeIndex = 0;
      render();
      if (input.value.trim().length > 2) window.GlyphMatrix?.pulse('essential');
    });

    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (currentItems.length) {
          activeIndex = (activeIndex + 1) % currentItems.length;
          syncSelection();
        }
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (currentItems.length) {
          activeIndex = (activeIndex - 1 + currentItems.length) % currentItems.length;
          syncSelection();
        }
      } else if (event.key === 'Enter' && document.activeElement === input) {
        if (currentItems.length) {
          event.preventDefault();
          execute(activeIndex);
        }
      }
    });
  }

  function open(initialQuery = '') {
    ensureDialog();
    if (!dialog.hidden) {
      input.focus();
      return;
    }
    previousFocus = document.activeElement;
    dialog.hidden = false;
    input.value = initialQuery;
    activeIndex = 0;
    render();
    window.GlyphMatrix?.pulse('essential', 'ESSENTIAL // ACTIVE');
    window.NothingAudio?.open();
    requestAnimationFrame(() => input.focus());
  }

  function close() {
    if (!dialog || dialog.hidden) return;
    dialog.hidden = true;
    window.NothingAudio?.close();
    if (previousFocus && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
  }

  const EssentialSpace = {
    init(callbacks = {}) {
      hostCallbacks = callbacks;
      document.addEventListener('keydown', event => {
        // Ctrl+K or Cmd+K
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          if (dialog && !dialog.hidden) close();
          else open();
          return;
        }
        // '/' shortcut when not typing in an input or playing Snake
        if (
          event.key === '/' &&
          !event.ctrlKey && !event.metaKey && !event.altKey &&
          !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
          !document.activeElement?.classList.contains('snake-board')
        ) {
          event.preventDefault();
          open();
        }
      });

      document.addEventListener('click', event => {
        if (event.target.closest('[data-open-essential]')) {
          event.preventDefault();
          open();
        }
      });
    },
    open,
    close,
    isOpen: () => Boolean(dialog && !dialog.hidden)
  };

  window.EssentialSpace = EssentialSpace;
})();
