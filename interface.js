/* ALEXIS / INTERFACE — dependency-free Nothing OS 3.0 portfolio window manager.
   Application content lives in the homepage's embedded templates. */
'use strict';

(() => {
  const layer = document.getElementById('windowLayer');
  if (!layer) return;

  const applications = {
    about: { number: '001', name: 'About', width: 760, height: 610, anchor: 'profile' },
    projects: { number: '002', name: 'Projects', width: 1020, height: 660, anchor: 'projects' },
    skills: { number: '003', name: 'Skills', width: 610, height: 620, anchor: 'toolkit' },
    contact: { number: '004', name: 'Contact', width: 600, height: 540, anchor: 'contact' },
    game: { number: '005', name: 'Game', width: 620, height: 720 }
  };
  const shortcutMap = { '1': 'about', '2': 'projects', '3': 'skills', '4': 'contact', '5': 'game' };
  const mobile = window.matchMedia('(max-width: 700px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const home = document.getElementById('interfaceHome');
  const status = document.getElementById('interfaceStatus');
  const lifetime = new AbortController();

  function announce(message) { status.textContent = message; }

  function loadSource(id) {
    const template = document.getElementById(`template-${id}`);
    if (!(template instanceof HTMLTemplateElement)) {
      throw new Error('Missing portfolio application content.');
    }
    return template.content;
  }

  // Only clone known nodes from our own static page; no scripts are executed.
  function copy(source, selector) {
    const original = source.querySelector(selector);
    if (!original) throw new Error('Missing portfolio section.');
    const node = original.cloneNode(true);
    [node, ...node.querySelectorAll('[id], .fade-in')].forEach(item => {
      item.removeAttribute('id');
      item.classList.remove('fade-in', 'visible');
    });
    return node;
  }

  class WindowManager {
    constructor() {
      this.windows = new Map();
      this.active = null;
      this.order = 0;
      this.placement = 0;
      this.drag = null;
      const options = { signal: lifetime.signal };
      document.addEventListener('click', event => {
        if (event.target.closest('[data-interface-home]')) {
          event.preventDefault();
          this.showHome();
          return;
        }
        if (event.target.closest('[data-focus-workspace]')) {
          event.preventDefault();
          document.getElementById('main').focus({ preventScroll: true });
          return;
        }
        if (event.target.closest('[data-print-spec]')) {
          event.preventDefault();
          window.NothingAudio?.click();
          window.print();
          return;
        }
        const launcher = event.target.closest('[data-open-app]');
        if (!launcher || event.button !== 0) return;
        event.preventDefault();
        this.open(launcher.dataset.openApp, launcher, launcher.dataset.project);
      }, options);

      document.addEventListener('keydown', event => {
        if (window.EssentialSpace?.isOpen()) return;
        if (!event.altKey || event.ctrlKey || event.metaKey) return;
        const appId = shortcutMap[event.key];
        if (appId) {
          event.preventDefault();
          this.open(appId, document.querySelector(`.dock-app[data-open-app="${appId}"]`));
          return;
        }
        if (!mobile.matches && this.active && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          const win = this.windows.get(this.active);
          if (win && !win.minimized) {
            event.preventDefault();
            this.snap(win, event.key === 'ArrowLeft' ? 'left' : 'right');
          }
        }
      }, options);

      layer.addEventListener('pointerdown', event => this.startDrag(event), options);
      layer.addEventListener('pointermove', event => this.moveDrag(event), options);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => {
        layer.addEventListener(type, () => this.endDrag(), options);
      });
      layer.addEventListener('dblclick', event => {
        const header = event.target.closest('.window-header');
        if (!header || event.target.closest('.window-controls') || event.target.closest('.window-move')) return;
        const win = this.windows.get(header.closest('.app-window').dataset.app);
        this.maximize(win);
      }, options);
      layer.addEventListener('focusin', event => {
        const element = event.target.closest('.app-window');
        if (element) this.focus(this.windows.get(element.dataset.app), false);
      }, options);
      layer.addEventListener('click', event => {
        const control = event.target.closest('[data-window-action]');
        if (!control) return;
        const win = this.windows.get(control.closest('.app-window').dataset.app);
        if (control.dataset.windowAction === 'close') this.close(win);
        if (control.dataset.windowAction === 'minimize') this.minimize(win);
        if (control.dataset.windowAction === 'maximize') this.maximize(win);
      }, options);
      layer.addEventListener('keydown', event => this.keydown(event), options);
      document.getElementById('showHome').hidden = false;
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(layer);
      mobile.addEventListener('change', () => this.resize(), options);
      document.body.classList.add('interface-ready');
    }

    showHome() {
      this.endDrag();
      this.windows.forEach(win => { win.minimized = true; });
      this.active = null;
      this.sync();
      document.querySelector('.app-tile').focus({ preventScroll: true });
      window.NothingAudio?.click();
      announce('Home. Your open applications are saved in the launcher.');
    }

    bounds() { return { width: layer.clientWidth, height: layer.clientHeight }; }

    clamp(rect) {
      const area = this.bounds();
      const width = Math.min(rect.width, area.width);
      const height = Math.min(rect.height, area.height);
      return { width, height, x: Math.max(0, Math.min(rect.x, area.width - width)), y: Math.max(0, Math.min(rect.y, area.height - height)) };
    }

    snap(win, side) {
      if (!win || mobile.matches) return;
      const area = this.bounds();
      const gap = 8;
      const half = Math.max(320, Math.floor((area.width - gap) / 2));
      win.maximized = false;
      win.rect = this.clamp({
        x: side === 'left' ? 0 : area.width - half,
        y: 0,
        width: half,
        height: area.height
      });
      this.layout(win);
      this.focus(win, false);
      window.NothingAudio?.click();
      window.GlyphMatrix?.pulse('open', `SNAP // ${side.toUpperCase()}`);
      announce(`${applications[win.id].name} snapped ${side}.`);
    }

    layout(win) {
      const area = this.bounds();
      const rect = mobile.matches || win.maximized ? { x: 0, y: 0, width: area.width, height: area.height } : this.clamp(win.rect);
      Object.assign(win.element.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
      win.element.classList.toggle('is-maximized', win.maximized);
      const maximize = win.element.querySelector('[data-window-action="maximize"]');
      maximize.setAttribute('aria-label', `${win.maximized ? 'Restore' : 'Maximize'} ${applications[win.id].name} window`);
      maximize.title = win.maximized ? 'Restore size' : 'Maximize';
      maximize.setAttribute('aria-pressed', String(win.maximized));
      maximize.querySelector('span').textContent = win.maximized ? '❐' : '□';
    }

    sync() {
      this.windows.forEach(win => {
        const hidden = win.minimized || (mobile.matches && win.id !== this.active);
        win.element.hidden = hidden;
        win.element.inert = hidden || win.closing;
        win.element.classList.toggle('is-active', win.id === this.active && !hidden);
        win.element.dispatchEvent(new CustomEvent('portfolio:visibility', { detail: { active: win.id === this.active && !hidden && !win.closing } }));
      });
      home.inert = mobile.matches && this.active !== null;
      home.setAttribute('aria-hidden', String(home.inert));
      document.querySelectorAll('[data-open-app]').forEach(launcher => {
        const win = this.windows.get(launcher.dataset.openApp);
        launcher.classList.toggle('is-open', Boolean(win));
        launcher.classList.toggle('is-current', Boolean(win && this.active === win.id && !win.minimized));
        if (launcher.classList.contains('dock-app')) {
          const name = applications[launcher.dataset.openApp].name;
          const action = win ? (win.minimized || win.element.hidden ? 'Restore' : 'Focus') : 'Open';
          launcher.setAttribute('aria-label', `${action} ${name}${win ? ' (open)' : ''}`);
          if (win && this.active === win.id) launcher.setAttribute('aria-current', 'true');
          else launcher.removeAttribute('aria-current');
        }
      });
      document.getElementById('windowCount').textContent = this.windows.size ? `${String(this.windows.size).padStart(2, '0')} OPEN / ${this.active ? applications[this.active].name.toUpperCase() : 'HOME'}` : 'YOUR SPACE TO EXPLORE';
    }

    focus(win, moveFocus = true) {
      if (!win || win.closing) return;
      win.minimized = false;
      if (this.active !== win.id) {
        win.order = ++this.order;
        win.element.style.zIndex = win.order;
      }
      this.active = win.id;
      this.sync();
      if (moveFocus) win.element.querySelector('.window-title').focus({ preventScroll: true });
    }

    open(id, opener, project) {
      if (!applications[id]) return;
      const existing = this.windows.get(id);
      if (existing) {
        // A launch during a closing transition cancels the pending close.
        if (existing.closing) {
          clearTimeout(existing.closeTimer);
          existing.closing = false;
          existing.element.classList.remove('is-closing');
        }
        existing.opener = opener;
        if (project !== undefined) {
          existing.selectedProject = Number(project);
          existing.selectProject?.(Number(project));
        }
        this.focus(existing);
        window.NothingAudio?.click();
        window.GlyphMatrix?.pulse('open', `FOCUS // ${applications[id].name.toUpperCase()}`);
        announce(`${applications[id].name} focused.`);
        return;
      }
      const config = applications[id];
      const area = this.bounds();
      const step = this.placement++ % 4;
      const width = Math.min(config.width, area.width);
      const height = Math.min(config.height, area.height);
      const rect = this.clamp({ width, height, x: (area.width - width) / 2 - 48 + step * 36, y: Math.min(25 + step * 28, (area.height - height) / 2) });
      const element = document.createElement('section');
      element.className = `app-window app-window--${id}`;
      element.dataset.app = id;
      element.setAttribute('role', 'dialog');
      element.setAttribute('aria-labelledby', `window-${id}-title`);
      element.innerHTML = `
        <header class="window-header">
          <span class="window-signal" aria-hidden="true"></span>
          <h2 class="window-title" id="window-${id}-title" tabindex="-1"><span>${config.number} /</span> ${config.name}</h2>
          <button class="window-move" type="button" aria-label="Move ${config.name} window with arrow keys" aria-describedby="window-${id}-hint" title="Drag title bar or use arrow keys here">⠿</button>
          <span class="sr-only" id="window-${id}-hint">Use arrow keys to move. Hold Shift for larger steps. Windows stay inside the workspace.</span>
          <div class="window-controls">
            <button type="button" data-window-action="minimize" aria-label="Minimize ${config.name} window" title="Minimize"><span aria-hidden="true">−</span></button>
            <button type="button" data-window-action="maximize" aria-label="Maximize ${config.name} window" title="Maximize" aria-pressed="false"><span aria-hidden="true">□</span></button>
            <button type="button" data-window-action="close" aria-label="Close ${config.name} window" title="Close (Escape)"><span aria-hidden="true">×</span></button>
          </div>
        </header>
        <div class="window-content" tabindex="0" aria-label="${config.name} content" aria-busy="true"><p class="window-loading">Opening ${config.name.toLowerCase()}…</p></div>
        <footer class="window-footer"><span>ALEXIS // ${config.name.toUpperCase()}</span><span class="window-footer__status"><span class="signal-dot signal-dot--active" aria-hidden="true"></span> ACTIVE WORKSPACE</span></footer>`;
      const win = { id, element, opener, rect, order: 0, minimized: false, maximized: false, closing: false, selectedProject: Number(project || 0), abort: new AbortController() };
      this.windows.set(id, win);
      layer.append(element);
      this.layout(win);
      this.focus(win);
      window.NothingAudio?.open();
      window.GlyphMatrix?.pulse('open', `OPEN // ${config.name.toUpperCase()}`);
      announce(`${config.name} opened. Escape closes the window.`);
      this.populate(win);
    }

    populate(win) {
      const content = win.element.querySelector('.window-content');
      try {
        const source = loadSource(win.id);
        if (win.abort.signal.aborted) return;
        content.replaceChildren();
        if (win.id === 'about') {
          content.append(copy(source, '.about-bio'), copy(source, '.info-cards'));
        } else if (win.id === 'skills') {
          this.populateSkills(win, source, content);
        } else if (win.id === 'projects') {
          this.populateProjects(win, source, content);
        } else if (win.id === 'game') {
          // Reuse the original game and dispose its handlers when this window closes.
          content.append(source.cloneNode(true));
          initPortfolioGame(content.querySelector('[data-game-panel="rps"]'), win.abort.signal);
          const snake = initSnakeGame(content.querySelector('.snake-game'), win.abort.signal);
          const memory = window.initGlyphMemory?.(content.querySelector('.memory-game'), win.abort.signal);
          const reflex = window.initSignalReflex?.(content.querySelector('.reflex-game'), win.abort.signal);
          const tabs = Array.from(content.querySelectorAll('[data-select-game]'));
          const select = tab => {
            snake.pause();
            memory?.stop();
            reflex?.stop();
            tabs.forEach(button => {
              const selected = button === tab;
              button.setAttribute('aria-selected', String(selected));
              button.tabIndex = selected ? 0 : -1;
            });
            content.querySelectorAll('[data-game-panel]').forEach(panel => { panel.hidden = panel.dataset.gamePanel !== tab.dataset.selectGame; });
            content.scrollTop = 0;
          };
          win.selectGameTab = gameId => {
            const target = tabs.find(t => t.dataset.selectGame === gameId);
            if (target) select(target);
          };
          tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => { window.NothingAudio?.click(); select(tab); }, { signal: win.abort.signal });
            tab.addEventListener('keydown', event => {
              let next;
              if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
              else if (event.key === 'ArrowLeft') next = tabs[(index + tabs.length - 1) % tabs.length];
              else if (event.key === 'Home') next = tabs[0];
              else if (event.key === 'End') next = tabs[tabs.length - 1];
              if (!next) return;
              event.preventDefault(); select(next); next.focus();
            }, { signal: win.abort.signal });
          });
        } else if (win.id === 'contact') {
          this.populateContact(win, source, content);
        }
      } catch {
        if (win.abort.signal.aborted) return;
        content.innerHTML = '<div class="window-error"><h3>This window couldn\'t open.</h3><p>Please try opening its content again.</p><button class="retry-button" type="button">Try again</button></div>';
        content.querySelector('.retry-button').addEventListener('click', () => {
          content.setAttribute('aria-busy', 'true');
          this.populate(win);
        }, { once: true, signal: win.abort.signal });
      } finally {
        if (!win.abort.signal.aborted) content.setAttribute('aria-busy', 'false');
      }
    }

    populateSkills(win, source, content) {
      content.innerHTML = '<p class="micro-label">TECHNICAL INDEX / 07 TECHNOLOGIES</p><h3 class="app-content-title">The tools behind<br>the work.</h3>';
      const grid = copy(source, '.skills-grid');
      const data = window.PortfolioData;
      if (data) {
        grid.querySelectorAll('.skill-card[data-skill-id]').forEach(card => {
          const skill = data.skills.find(s => s.id === card.dataset.skillId);
          if (!skill || !skill.projectIndices.length) return;
          const links = document.createElement('div');
          links.className = 'skill-links';
          skill.projectIndices.forEach(idx => {
            const proj = data.projects[idx];
            if (!proj) return;
            const pill = document.createElement('button');
            pill.type = 'button';
            pill.className = 'skill-project-pill';
            pill.dataset.openApp = 'projects';
            pill.dataset.project = String(idx);
            pill.textContent = `Used in ${proj.label} ↗`;
            links.append(pill);
          });
          card.append(links);
        });
      }
      content.append(grid);
      win.highlightSkill = skillId => {
        content.querySelectorAll('.skill-card').forEach(c => c.classList.remove('is-highlighted'));
        const target = content.querySelector(`.skill-card[data-skill-id="${skillId}"]`);
        if (target) {
          target.classList.add('is-highlighted');
          target.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
        }
      };
    }

    populateContact(win, source, content) {
      content.append(copy(source, '.contact-grid'), copy(source, '.contact-links'));
      const github = source.querySelector('.contact-links a[href*="github.com"]');
      const emailAddr = 'a.palicte.558276@umindanao.edu.ph';

      // Smart intent chips (preserves original mailto:a.palicte.558276@umindanao.edu.ph link untouched)
      const intents = window.PortfolioData?.contactIntents || [];
      if (intents.length) {
        const intentRow = document.createElement('div');
        intentRow.className = 'contact-intents';
        const label = document.createElement('span');
        label.className = 'contact-intents__label';
        label.textContent = 'Smart draft templates (copies ready-to-send note)';
        intentRow.append(label);
        intents.forEach(intent => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'intent-chip';
          chip.setAttribute('aria-pressed', 'false');
          chip.textContent = intent.label;
          chip.addEventListener('click', () => {
            intentRow.querySelectorAll('.intent-chip').forEach(c => c.setAttribute('aria-pressed', 'false'));
            chip.setAttribute('aria-pressed', 'true');
            const draft = `To: ${emailAddr}\nSubject: ${intent.subject}\n\n${intent.body}`;
            copyValue(draft, `${intent.label} template copied.`);
          }, { signal: win.abort.signal });
          intentRow.append(chip);
        });
        content.append(intentRow);
      }

      const row = document.createElement('div');
      row.className = 'copy-profile';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'copy-button';
      button.textContent = 'Copy GitHub profile link';
      const emailBtn = document.createElement('button');
      emailBtn.type = 'button';
      emailBtn.className = 'copy-button copy-button--email';
      emailBtn.textContent = 'Copy email address';
      const feedback = document.createElement('p');
      feedback.className = 'copy-feedback';
      feedback.setAttribute('role', 'status');
      row.append(button, emailBtn, feedback);
      content.append(row);

      const copyValue = async (val, customMsg) => {
        try {
          if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
          await navigator.clipboard.writeText(val);
          if (win.abort.signal.aborted) return;
          feedback.textContent = customMsg || 'Copied. Ready to paste.';
          window.NothingAudio?.pulse();
          window.GlyphMatrix?.pulse('copy');
        } catch {
          if (win.abort.signal.aborted) return;
          feedback.replaceChildren();
          const lbl = document.createElement('label');
          lbl.textContent = 'Copy manually: ';
          const input = document.createElement('input');
          input.readOnly = true;
          input.value = val;
          lbl.append(input);
          feedback.append(lbl);
          input.focus();
          input.select();
        }
      };

      button.addEventListener('click', () => copyValue(github ? github.href : 'https://github.com/Alexis20050'), { signal: win.abort.signal });
      emailBtn.addEventListener('click', () => copyValue(emailAddr), { signal: win.abort.signal });
    }

    populateProjects(win, source, content) {
      const projects = Array.from(source.querySelectorAll('.project-card'));
      const labels = ['Veritas Core', 'DormiHub', 'POS System', 'Portfolio'];
      content.innerHTML = `
        <div class="project-explorer">
          <div class="project-index">
            <p class="micro-label">SELECTED WORK / 04</p>
            <div class="project-filters" role="group" aria-label="Filter projects by category">
              <button type="button" class="project-filter" data-filter="all" aria-pressed="true">All</button>
              <button type="button" class="project-filter" data-filter="web" aria-pressed="false">Web</button>
              <button type="button" class="project-filter" data-filter="desktop" aria-pressed="false">Desktop</button>
            </div>
            <div class="project-tabs" role="tablist" aria-label="Select a project" aria-orientation="vertical"></div>
            <p class="project-index-note">Built to put learning<br>into practice.</p>
          </div>
          <div class="project-detail" id="project-detail" role="tabpanel" tabindex="0"></div>
        </div>`;
      const tabs = content.querySelector('.project-tabs');
      const panel = content.querySelector('.project-detail');
      const filterButtons = Array.from(content.querySelectorAll('.project-filter'));

      projects.forEach((project, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'project-tab';
        button.id = `project-tab-${index}`;
        button.dataset.category = project.dataset.category || 'web';
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-controls', 'project-detail');
        button.innerHTML = `<span class="project-tab__number">0${index + 1}</span><span>${labels[index]}</span><span class="project-tab__arrow" aria-hidden="true">↗</span>`;
        button.addEventListener('click', () => {
          window.NothingAudio?.click();
          win.selectProject(index);
        }, { signal: win.abort.signal });
        tabs.append(button);
      });

      const applyFilter = category => {
        filterButtons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.filter === category)));
        const buttons = Array.from(tabs.children);
        let firstVisible = -1;
        buttons.forEach((btn, i) => {
          const match = category === 'all' || btn.dataset.category === category;
          btn.hidden = !match;
          if (match && firstVisible === -1) firstVisible = i;
        });
        if (buttons[win.selectedProject]?.hidden && firstVisible >= 0) {
          win.selectProject(firstVisible);
        }
      };

      filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          window.NothingAudio?.click();
          applyFilter(btn.dataset.filter);
        }, { signal: win.abort.signal });
      });

      tabs.addEventListener('keydown', event => {
        const visible = Array.from(tabs.children).filter(b => !b.hidden);
        let pos = visible.indexOf(event.target);
        if (pos < 0) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') pos = (pos + 1) % visible.length;
        else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') pos = (pos + visible.length - 1) % visible.length;
        else if (event.key === 'Home') pos = 0;
        else if (event.key === 'End') pos = visible.length - 1;
        else return;
        event.preventDefault();
        const target = visible[pos];
        const actualIndex = Array.from(tabs.children).indexOf(target);
        win.selectProject(actualIndex);
        target.focus();
      }, { signal: win.abort.signal });

      panel.addEventListener('click', async event => {
        const copyBtn = event.target.closest('[data-copy-url]');
        if (!copyBtn) return;
        const url = copyBtn.dataset.copyUrl;
        try {
          if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
          await navigator.clipboard.writeText(url);
          copyBtn.textContent = 'Copied ✓';
          window.NothingAudio?.pulse();
          window.GlyphMatrix?.pulse('copy');
          setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = 'Copy Demo URL'; }, 1600);
        } catch {
          copyBtn.textContent = url;
        }
      }, { signal: win.abort.signal });

      win.selectProject = index => {
        if (!projects[index]) return;
        // If target project is hidden by filter, reset filter to 'all'
        const tabBtn = tabs.children[index];
        if (tabBtn?.hidden) applyFilter('all');
        win.selectedProject = index;
        Array.from(tabs.children).forEach((button, i) => {
          button.setAttribute('aria-selected', String(i === index));
          button.tabIndex = i === index ? 0 : -1;
        });
        panel.setAttribute('aria-labelledby', `project-tab-${index}`);
        const card = projects[index].cloneNode(true);
        card.removeAttribute('id');
        card.className = 'explorer-project';
        card.querySelectorAll('img').forEach(img => { img.loading = 'eager'; });
        panel.replaceChildren(card);
        panel.scrollTop = 0;
        window.GlyphMatrix?.pulse('project', `PROJECT // ${labels[index].toUpperCase()}`);
        if (!reducedMotion.matches) card.animate([{ opacity: .5, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 160 });
      };
      win.selectProject(win.selectedProject);
    }

    nextFocus(opener) {
      const next = Array.from(this.windows.values()).filter(win => !win.minimized && !win.closing).sort((a, b) => b.order - a.order)[0];
      this.active = null;
      if (next) this.focus(next);
      else {
        this.sync();
        const fallback = opener?.isConnected && !opener.closest('[inert], [hidden]') ? opener : document.querySelector('.dock-app');
        fallback.focus({ preventScroll: true });
      }
    }

    minimize(win) {
      if (!win) return;
      this.endDrag();
      win.minimized = true;
      this.nextFocus(document.querySelector(`.dock-app[data-open-app="${win.id}"]`));
      window.NothingAudio?.click();
      announce(`${applications[win.id].name} minimized. Restore it from the launcher.`);
    }

    maximize(win) {
      if (!win || mobile.matches) return;
      this.endDrag();
      win.maximized = !win.maximized;
      this.layout(win);
      this.focus(win, false);
      window.NothingAudio?.click();
      announce(`${applications[win.id].name} ${win.maximized ? 'maximized' : 'restored'}.`);
    }

    close(win) {
      if (!win || win.closing) return;
      this.endDrag();
      win.closing = true;
      win.element.inert = true;
      win.element.classList.add('is-closing');
      this.nextFocus(win.opener);
      window.NothingAudio?.close();
      window.GlyphMatrix?.pulse('close');
      const finish = () => {
        win.abort.abort();
        win.element.remove();
        this.windows.delete(win.id);
        this.sync();
        announce(`${applications[win.id].name} closed.`);
      };
      if (reducedMotion.matches) finish();
      else win.closeTimer = setTimeout(finish, 120);
    }

    startDrag(event) {
      const element = event.target.closest('.app-window');
      if (!element) return;
      const win = this.windows.get(element.dataset.app);
      this.focus(win, false);
      if (mobile.matches || win.maximized || !event.isPrimary || event.button !== 0) return;
      const header = event.target.closest('.window-header');
      if (!header || event.target.closest('.window-controls')) return;
      event.preventDefault();
      const rect = this.clamp(win.rect);
      win.rect = rect;
      this.drag = { win, header, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, x: rect.x, y: rect.y };
      header.setPointerCapture(event.pointerId);
      element.classList.add('is-dragging');
      element.querySelector('.window-move').focus({ preventScroll: true });
    }

    moveDrag(event) {
      if (!this.drag || this.drag.pointer !== event.pointerId) return;
      const { win, x, y, startX, startY } = this.drag;
      win.rect = this.clamp({ ...win.rect, x: x + event.clientX - startX, y: y + event.clientY - startY });
      this.layout(win);
    }

    endDrag() {
      if (!this.drag) return;
      const { header, pointer, win } = this.drag;
      this.drag = null;
      if (header.hasPointerCapture(pointer)) header.releasePointerCapture(pointer);
      win.element.classList.remove('is-dragging');
    }

    keydown(event) {
      const element = event.target.closest('.app-window');
      if (!element) return;
      const win = this.windows.get(element.dataset.app);
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close(win);
        return;
      }
      if (!event.target.closest('.window-move') || mobile.matches || win.maximized) return;
      const step = event.shiftKey ? 40 : 10;
      const directions = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (directions[event.key]) {
        event.preventDefault();
        const rect = this.clamp(win.rect);
        win.rect = this.clamp({ ...rect, x: rect.x + directions[event.key][0], y: rect.y + directions[event.key][1] });
        this.layout(win);
      }
    }

    resize() {
      this.endDrag();
      this.windows.forEach(win => this.layout(win));
      this.sync();
      // If a responsive change hides the focused window, move focus to the visible one.
      if (document.activeElement.closest('.app-window[hidden]') && this.active) this.focus(this.windows.get(this.active));
    }

    destroy() {
      this.endDrag();
      this.resizeObserver.disconnect();
      this.windows.forEach(win => { clearTimeout(win.closeTimer); win.abort.abort(); });
      lifetime.abort();
    }
  }

  /* True Davao City (Asia/Manila, UTC+8) live clock + availability + visitor timezone delta */
  function initNothingClock() {
    const clock = document.getElementById('liveClock');
    if (!clock) return;
    const timeEl = clock.querySelector('.clock-time');
    const zoneEl = clock.querySelector('.clock-zone');
    const statusText = document.getElementById('statusBadgeText');
    const deltaEl = document.getElementById('timeDelta');

    const formatter = (() => {
      try {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Manila',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        });
      } catch {
        return null;
      }
    })();

    function updateTimeDelta() {
      if (!deltaEl) return;
      const visitorUtcOffsetHours = -(new Date().getTimezoneOffset() / 60);
      const diff = 8 - visitorUtcOffsetHours;
      if (Math.abs(diff) < 0.1) {
        deltaEl.textContent = 'UTC+8 // SAME TZ';
      } else {
        const sign = diff > 0 ? '+' : '';
        const formatted = Number.isInteger(diff) ? `${sign}${diff}H` : `${sign}${diff.toFixed(1)}H`;
        deltaEl.textContent = `UTC+8 (${formatted} FROM YOU)`;
      }
    }

    function tick() {
      const now = new Date();
      let hour = now.getHours();
      let display = `${String(hour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      if (formatter) {
        const parts = formatter.formatToParts(now);
        const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
        hour = Number(map.hour || 0);
        display = `${map.hour || '00'}:${map.minute || '00'}:${map.second || '00'}`;
      }
      if (timeEl) timeEl.textContent = display;
      if (zoneEl) zoneEl.textContent = 'PHT';
      if (statusText) {
        statusText.textContent = (hour >= 8 && hour < 23) ? 'ONLINE' : 'ASYNC';
      }
    }

    updateTimeDelta();
    tick();
    const timer = setInterval(tick, 1000);
    lifetime.signal.addEventListener('abort', () => clearInterval(timer), { once: true });
  }

  /* Quick Settings Pill Bar (Audio, Glyph Mode, Dot Grid) */
  function initQuickSettings() {
    const qsAudio = document.getElementById('qsAudio');
    const qsAudioState = document.getElementById('qsAudioState');
    const qsGlyph = document.getElementById('qsGlyph');
    const qsGlyphState = document.getElementById('qsGlyphState');
    const qsGrid = document.getElementById('qsGrid');
    const qsGridState = document.getElementById('qsGridState');
    const options = { signal: lifetime.signal };

    function syncAudio() {
      const on = Boolean(window.NothingAudio?.isEnabled());
      if (qsAudio) qsAudio.setAttribute('aria-pressed', String(on));
      if (qsAudioState) qsAudioState.textContent = on ? 'ON' : 'OFF';
    }

    function syncGlyph() {
      const label = window.GlyphMatrix?.getModeLabel() || 'REACTIVE';
      if (qsGlyphState) qsGlyphState.textContent = label;
    }

    function syncGrid() {
      const on = document.documentElement.getAttribute('data-grid') !== 'off';
      if (qsGrid) qsGrid.setAttribute('aria-pressed', String(on));
      if (qsGridState) qsGridState.textContent = on ? 'ON' : 'OFF';
    }

    function toggleGrid() {
      const current = document.documentElement.getAttribute('data-grid') !== 'off';
      const next = current ? 'off' : 'on';
      document.documentElement.setAttribute('data-grid', next);
      try { localStorage.setItem('nothing-grid', next); } catch {}
      syncGrid();
      window.NothingAudio?.click();
      window.GlyphMatrix?.pulse('theme', `GRID // ${next.toUpperCase()}`);
    }

    qsAudio?.addEventListener('click', () => {
      window.NothingAudio?.toggle();
      window.GlyphMatrix?.pulse('audio');
    }, options);
    qsGlyph?.addEventListener('click', () => window.GlyphMatrix?.cycleMode(), options);
    qsGrid?.addEventListener('click', toggleGrid, options);

    document.addEventListener('nothing:audiochange', syncAudio, options);
    document.addEventListener('nothing:glyphchange', syncGlyph, options);

    syncAudio();
    syncGlyph();
    syncGrid();
    return { toggleGrid };
  }

  /* Cached GitHub Telemetry Widget with resilient offline fallback */
  function initGitHubTelemetry() {
    const reposEl = document.getElementById('ghRepos');
    const latestEl = document.getElementById('ghLatest');
    const statusEl = document.getElementById('ghStatus');
    if (!reposEl || !latestEl || !statusEl) return;

    const CACHE_KEY = 'alexis-gh-telemetry-v1';
    const TTL_MS = 15 * 60 * 1000;

    function apply(data) {
      if (typeof data.repos === 'number') {
        reposEl.textContent = String(data.repos).padStart(2, '0');
      }
      if (data.latestRepo) {
        latestEl.textContent = `Latest push: ${data.latestRepo} ↗`;
      }
      statusEl.textContent = 'LIVE';
    }

    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.ts < TTL_MS) {
        apply(cached);
        return;
      }
    } catch {}

    // Avoid external calls in headless/offline automation if navigator says offline
    if (navigator.onLine === false) return;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    Promise.all([
      fetch('https://api.github.com/users/Alexis20050', { signal: controller.signal }),
      fetch('https://api.github.com/users/Alexis20050/repos?sort=pushed&per_page=3', { signal: controller.signal })
    ])
      .then(async ([userRes, reposRes]) => {
        if (!userRes.ok) return;
        const user = await userRes.json();
        const repos = reposRes.ok ? await reposRes.json() : [];
        const latestRepo = Array.isArray(repos) && repos[0]?.name ? repos[0].name : null;
        const payload = { repos: user.public_repos, latestRepo, ts: Date.now() };
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload)); } catch {}
        apply(payload);
      })
      .catch(() => { /* Keep graceful static fallback */ })
      .finally(() => clearTimeout(timeout));
  }

  /* Subtle Nothing glass pointer sheen across interactive tiles & bento widgets */
  function initPointerSheen() {
    if (reducedMotion.matches || !window.matchMedia('(hover: hover)').matches) return;
    home.addEventListener('pointermove', event => {
      const card = event.target.closest('.app-tile, .bento-card');
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${Math.round(event.clientX - box.left)}px`);
      card.style.setProperty('--my', `${Math.round(event.clientY - box.top)}px`);
    }, { passive: true, signal: lifetime.signal });
  }

  initNothingClock();
  const quick = initQuickSettings();
  initGitHubTelemetry();
  initPointerSheen();

  const manager = new WindowManager();

  window.EssentialSpace?.init({
    openApp: id => manager.open(id, document.querySelector(`.dock-app[data-open-app="${id}"]`)),
    openProject: index => manager.open('projects', document.querySelector('.dock-app[data-open-app="projects"]'), index),
    openSkill: skillId => {
      manager.open('skills', document.querySelector('.dock-app[data-open-app="skills"]'));
      const win = manager.windows.get('skills');
      win?.highlightSkill?.(skillId);
    },
    openSnake: () => {
      manager.open('game', document.querySelector('.dock-app[data-open-app="game"]'));
      manager.windows.get('game')?.selectGameTab?.('snake');
    },
    openGameTab: tabId => {
      manager.open('game', document.querySelector('.dock-app[data-open-app="game"]'));
      manager.windows.get('game')?.selectGameTab?.(tabId);
    },
    showHome: () => manager.showHome(),
    toggleAudio: () => {
      window.NothingAudio?.toggle();
      window.GlyphMatrix?.pulse('audio');
    },
    toggleGrid: () => quick.toggleGrid(),
    copyText: async (text, label) => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(text);
        window.NothingAudio?.pulse();
        window.GlyphMatrix?.pulse('copy');
        announce(`${label || 'Text'} copied to clipboard.`);
      } catch {
        manager.open('contact', document.querySelector('.dock-app[data-open-app="contact"]'));
      }
    },
    printSpec: () => window.print()
  });

  window.addEventListener('pagehide', event => { if (!event.persisted) manager.destroy(); }, { signal: lifetime.signal });
})();
