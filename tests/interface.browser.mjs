// Run against a local HTTP server and a Chrome instance with remote debugging.
// No browser automation package or application dependencies are required.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const base = process.env.PORTFOLIO_URL || 'http://127.0.0.1:4173';
const debug = process.env.CHROME_DEBUG_URL || 'http://127.0.0.1:9222';
const target = await (await fetch(`${debug}/json/new?about:blank`, { method: 'PUT' })).json();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
let sequence = 0;
let checks = 0;
const pending = new Map();
const exceptions = [];
const internalNavigations = [];
let guardNavigation = false;
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails);
  if (guardNavigation && (message.method === 'Page.frameNavigated' || message.method === 'Page.navigatedWithinDocument')) internalNavigations.push(message.params);
  if (!message.id) return;
  const task = pending.get(message.id);
  if (!task) return;
  pending.delete(message.id);
  clearTimeout(task.timeout);
  if (message.error) task.reject(new Error(JSON.stringify(message.error)));
  else task.resolve(message.result);
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(expression) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate(expression)) return;
    await wait(50);
  }
  throw new Error(`Condition timed out: ${expression}`);
}
function check(condition, label) { assert.ok(condition, label); checks++; }
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const size = (width, height = 900) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
async function navigate(page = 'index.html') {
  const previousDocument = await evaluate('performance.timeOrigin');
  await send('Page.navigate', { url: `${base}/${page}` });
  await until(`performance.timeOrigin !== ${previousDocument} && document.readyState === 'complete' && location.pathname.endsWith('${page}')`);
  await send('Page.bringToFront');
  await evaluate('document.fonts.ready.then(() => true)');
}
async function open(app) {
  await click(`.dock-app[data-open-app="${app}"]`);
  await until(`document.querySelector('[data-app="${app}"] .window-content')?.getAttribute('aria-busy') === 'false'`);
  await wait(200);
}
async function screenshot(name) {
  await evaluate('Promise.all(Array.from(document.images, img => img.decode().catch(() => {})))');
  await wait(250);
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(os.tmpdir(), `alexis-interface-${name}.png`);
  fs.writeFileSync(file, Buffer.from(result.data, 'base64'));
  console.log(`Screenshot: ${file}`);
}
const rect = selector => evaluate(`(() => { const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; })()`);
const action = (app, name) => click(`[data-app="${app}"] [data-window-action="${name}"]`);
const key = value => send('Input.dispatchKeyEvent', { type: 'keyDown', key: value, code: value });

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await size(1440, 1000);
  await navigate();
  const homepage = await evaluate('location.href');
  guardNavigation = true;
  await evaluate("localStorage.setItem('theme','light'); document.documentElement.dataset.theme='light'");
  await screenshot('home-desktop');
  const launcherSelectors = await evaluate(`Array.from(document.querySelectorAll('.app-tile, .dock-app, .workspace-intro [data-open-app], .workspace-latest'), button => ({
    selector: button.classList.contains('app-tile') ? '.app-tile[data-open-app="'+button.dataset.openApp+'"]' :
      button.classList.contains('dock-app') ? '.dock-app[data-open-app="'+button.dataset.openApp+'"]' :
      button.classList.contains('workspace-latest') ? '.workspace-latest' : '.workspace-intro [data-open-app]', app: button.dataset.openApp
  }))`);
  for (const launcher of launcherSelectors) {
    const homeScroll = await evaluate("document.querySelector('#interfaceHome').scrollTop");
    await click(launcher.selector);
    await until(`document.querySelector('[data-app="${launcher.app}"] .window-content')?.getAttribute('aria-busy') === 'false'`);
    check(await evaluate(`document.querySelectorAll('[data-app="${launcher.app}"]').length === 1 && document.querySelector('.app-window.is-active').dataset.app === '${launcher.app}' && location.href === ${JSON.stringify(homepage)} && document.querySelector('#interfaceHome').scrollTop === ${homeScroll}`), `${launcher.selector} opens its existing window without navigation or section scrolling`);
  }
  check(await evaluate("Array.from(document.querySelectorAll('[data-open-app]')).every(button=>button.tagName==='BUTTON' && !button.hasAttribute('href'))"), 'Internal launchers have no fallback routes, including modified/middle clicks');
  await click('.game-launch');
  await until("Boolean(document.querySelector('[data-app=game] .game__btn'))");
  check(await evaluate("document.querySelectorAll('[data-app=game]').length===1 && document.querySelector('.app-window.is-active').dataset.app==='game'"), 'Header Game button restores the same game opened from the dock');
  for (let player=0; player<3; player++) {
    for (let computer=0; computer<3; computer++) {
      const choices=['rock','paper','scissors'];
      await evaluate(`document.querySelector('[data-app=game] #resetGame').click(); Math.random=()=>${(computer+.1)/3}; document.querySelector('[data-app=game] [data-choice=${choices[player]}]').click()`);
      const result=await evaluate("({p:+document.querySelector('[data-app=game] #playerScore').textContent,c:+document.querySelector('[data-app=game] #computerScore').textContent})");
      const win=(player+2)%3===computer;
      check(result.p===Number(player!==computer && win) && result.c===Number(player!==computer && !win), `Window game: ${choices[player]} against ${choices[computer]}`);
    }
  }
  await evaluate("document.querySelector('[data-app=game] #resetGame').click(); Math.random=()=>.9; document.querySelector('[data-app=game] [data-choice=rock]').click()");
  await action('game','minimize');
  await open('game');
  check(await evaluate("document.querySelector('[data-app=game] #playerScore').textContent==='1'"), 'Game score survives minimize and restore');
  for (const winner of ['player','computer']) {
    await evaluate(`document.querySelector('[data-app=game] #resetGame').click(); Math.random=()=>${winner==='player'?'.9':'.4'}; for(let i=0;i<5;i++)document.querySelector('[data-app=game] [data-choice=rock]').click()`);
    check(await evaluate("document.querySelector('[data-app=game] .game__over').classList.contains('show') && document.activeElement.id==='playAgainBtn'"), `${winner} reaches five in the window`);
    await key('Escape');
    check(await evaluate("Boolean(document.querySelector('[data-app=game]')) && !document.querySelector('[data-app=game] .game__over').classList.contains('show') && document.querySelector('[data-app=game] #playerScore').textContent==='0'"), 'Escape resets the result without closing the game window');
  }
  await action('game','close');
  await until("!document.querySelector('[data-app=game]')");
  await open('game');
  await evaluate("Math.random=()=>.9; document.querySelector('[data-app=game] [data-choice=rock]').click()");
  check(await evaluate("document.querySelector('[data-app=game] #playerScore').textContent==='1'"), 'Reopening the game starts fresh without duplicated round handlers');
  await click('#game-tab-snake');
  check(await evaluate("!document.querySelector('#game-panel-snake').hidden && document.querySelector('#game-panel-rps').hidden && document.querySelector('.snake-game').dataset.snakeState==='ready'"), 'Snake is available in the existing Game window');
  await click('[data-snake-action=start]');
  check(await evaluate("document.activeElement.classList.contains('snake-board') && document.querySelector('.snake-game').dataset.snakeState==='running'"), 'Starting Snake focuses its keyboard controls');
  const initialBoard = await evaluate("document.querySelector('.snake-board').toDataURL()");
  await wait(180);
  check(await evaluate(`document.querySelector('.snake-board').toDataURL() !== ${JSON.stringify(initialBoard)}`), 'Snake advances on the board');
  await click('[data-snake-action=pause]');
  const pausedBoard = await evaluate("document.querySelector('.snake-board').toDataURL()");
  await wait(180);
  check(await evaluate(`document.querySelector('.snake-game').dataset.snakeState==='paused' && document.querySelector('.snake-board').toDataURL()===${JSON.stringify(pausedBoard)}`), 'Pause stops Snake movement');
  await click('[data-snake-action=pause]');
  await click('#game-tab-rps');
  check(await evaluate("document.querySelector('.snake-game').dataset.snakeState==='paused' && document.querySelector('#playerScore').textContent==='1'"), 'Changing games pauses Snake and preserves Rock Paper Scissors');
  await click('#game-tab-snake');
  await click('[data-snake-action=pause]');
  await action('game','minimize');
  await open('game');
  check(await evaluate("!document.querySelector('#game-panel-snake').hidden && document.querySelector('.snake-game').dataset.snakeState==='paused'"), 'Minimize keeps the selected game and safely pauses Snake');
  await action('game','close');
  await until("!document.querySelector('[data-app=game]')");
  await evaluate("window.savedSnakeRandom=Math.random; Math.random=()=>208.25/397");
  await open('game');
  await click('#game-tab-snake');
  await click('[data-snake-action=start]');
  await until("Number(document.querySelector('.snake-score').textContent)>0");
  await click('[data-snake-action=pause]');
  check(await evaluate("Number(localStorage.getItem('alexis-snake-best'))>=Number(document.querySelector('.snake-score').textContent)"), 'Eating scores and saves a personal best');
  await action('game','close');
  await until("!document.querySelector('[data-app=game]')");
  await open('game');
  await click('#game-tab-memory');
  check(await evaluate("!document.querySelector('#game-panel-memory').hidden && document.querySelectorAll('.glyph-pad').length === 9"), 'Glyph Memory tab renders 3x3 LED pads');
  await click('[data-memory-action=start]');
  check(await evaluate("document.querySelector('.memory-game').dataset.memoryState === 'showing'"), 'Glyph Memory starts showing LED sequence');
  await screenshot('glyph-memory');
  await click('#game-tab-reflex');
  check(await evaluate("!document.querySelector('#game-panel-reflex').hidden && document.querySelector('.memory-game').dataset.memoryState === 'ready'"), 'Switching to Signal Reflex cleanly resets Glyph Memory');
  await evaluate("document.querySelector('.reflex-pad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))");
  check(await evaluate("document.querySelector('.reflex-game').dataset.reflexState === 'waiting'"), 'Signal Reflex enters standby waiting state');
  await evaluate("document.querySelector('.reflex-pad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))");
  check(await evaluate("document.querySelector('.reflex-game').dataset.reflexState === 'early'"), 'Signal Reflex detects early false start');
  await screenshot('signal-reflex');
  await click('#game-tab-snake');
  check(await evaluate("document.querySelector('.snake-score').textContent==='00' && Number(document.querySelector('.snake-best').textContent)>=1 && document.querySelector('.snake-game').dataset.snakeState==='ready'"), 'Reopening Snake starts fresh and retains the personal best');
  await screenshot('snake-desktop');
  await click('#game-tab-rps');
  await evaluate("Math.random=()=>.9; for(let i=0;i<5;i++)document.querySelector('[data-app=game] [data-choice=rock]').click()");
  await click('#game-tab-snake');
  await evaluate("document.querySelector('.snake-board').focus()");
  await key('Escape');
  await until("!document.querySelector('[data-app=game]')");
  check(await evaluate("!document.querySelector('[data-app=game]')"), 'Hidden Rock Paper Scissors results do not intercept Snake keyboard navigation');
  await evaluate("Math.random=window.savedSnakeRandom; delete window.savedSnakeRandom");
  await click('.nav-logo');
  check(await evaluate("Array.from(document.querySelectorAll('.app-window')).every(win=>win.hidden) && document.activeElement.classList.contains('app-tile')"), 'Brand returns home without reloading');

  // Nothing OS 3.0 features: True PHT clock, Glyph Matrix cycling, Quick Settings, Essential Space, and Skills -> Projects linking.
  check(await evaluate("/^\\d{2}:\\d{2}:\\d{2}$/.test(document.querySelector('#liveClock .clock-time').textContent) && document.querySelector('#liveClock .clock-zone').textContent === 'PHT'"), 'Live Davao PHT clock renders formatted time');
  const initialGlyphMode = await evaluate("document.querySelector('#glyphModeLabel').textContent");
  await click('#glyphWidget');
  check(await evaluate(`document.querySelector('#glyphModeLabel').textContent !== ${JSON.stringify(initialGlyphMode)}`), 'Clicking Glyph Matrix widget cycles LED display mode');
  await click('#qsGrid');
  check(await evaluate("document.documentElement.getAttribute('data-grid') === 'off' && document.querySelector('#qsGridState').textContent === 'OFF'"), 'Quick Settings toggles Nothing dot-grid surface');
  await click('#qsGrid');
  check(await evaluate("document.documentElement.getAttribute('data-grid') === 'on' && document.querySelector('#qsGridState').textContent === 'ON'"), 'Quick Settings restores dot-grid surface');
  await click('.essential-trigger');
  await until("Boolean(document.querySelector('#essentialSpace')) && !document.querySelector('#essentialSpace').hidden");
  await evaluate("(() => { const input = document.querySelector('#essentialInput'); input.value = 'Is Alexis available for OJT?'; input.dispatchEvent(new Event('input', { bubbles: true })); })()");
  check(await evaluate("!document.querySelector('#essentialAnswer').hidden && document.querySelector('#essentialAnswer').textContent.includes('OJT')"), 'Essential Space smart Q&A answers recruiter questions locally');
  await evaluate("(() => { const input = document.querySelector('#essentialInput'); input.value = 'dormihub'; input.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await screenshot('essential-space');
  await click('.essential-item');
  await until("document.querySelector('#essentialSpace').hidden && document.querySelector('.app-window.is-active')?.dataset.app === 'projects'");
  check(await evaluate("document.querySelector('#project-detail h3').textContent.includes('DormiHub')"), 'Essential Space launches matched project directly');
  await open('skills');
  await click('[data-app=skills] .skill-card[data-skill-id=python] .skill-project-pill');
  await until("document.querySelector('.app-window.is-active')?.dataset.app === 'projects'");
  check(await evaluate("document.querySelector('#project-detail h3').textContent.includes('POS')"), 'Skills cross-link pill opens the corresponding project directly');
  await click('[data-app=projects] .project-filter[data-filter=desktop]');
  check(await evaluate("document.querySelector('#project-tab-0').hidden && !document.querySelector('#project-tab-2').hidden"), 'Projects category filter narrows project tabs');
  await click('[data-app=projects] .project-filter[data-filter=all]');
  await click('.nav-logo');

  await click('.skip-link');
  check(await evaluate("document.activeElement.id === 'main' && !location.hash"), 'Skip control focuses the workspace without a fragment change');
  for (const app of ['about', 'projects', 'skills', 'contact']) await open(app);
  await screenshot('multiple-windows');
  check(await evaluate("document.querySelectorAll('.app-window').length === 4"), 'Four applications open');
  check(await evaluate("document.querySelector('.app-window.is-active').dataset.app === 'contact'"), 'Newest app is active');
  await open('projects');
  check(await evaluate("document.querySelectorAll('[data-app=projects]').length === 1 && document.querySelector('.app-window.is-active').dataset.app === 'projects'"), 'Open existing application focuses without duplicates');
  await click('#project-tab-1');
  await until("document.querySelector('#project-detail img')?.naturalWidth === 1910");
  check(await evaluate("document.querySelector('#project-detail h3').textContent.includes('DormiHub') && document.querySelector('#project-detail img').naturalWidth === 1910"), 'Project selection uses actual screenshot');
  check(await evaluate("document.querySelector('#project-detail .project-preview').tagName === 'FIGURE' && !document.querySelector('#project-detail .project-preview a')"), 'Project screenshot stays inside the Projects window');
  await open('about');
  await click('[data-app=about] [data-open-app=projects]');
  check(await evaluate("document.querySelectorAll('[data-app=projects]').length === 1 && document.querySelector('.app-window.is-active').dataset.app === 'projects'"), 'About project action reuses the Projects window');
  await screenshot('projects-desktop');
  await evaluate("document.querySelector('#project-detail').scrollTop = 120");
  const scroll = await evaluate("document.querySelector('#project-detail').scrollTop");
  await action('projects', 'minimize');
  check(await evaluate("document.querySelector('[data-app=projects]').hidden && document.querySelector('[data-app=projects]').inert"), 'Minimized application is hidden and inert');
  await open('projects');
  check(await evaluate(`document.querySelector('#project-tab-1').getAttribute('aria-selected') === 'true' && document.querySelector('#project-detail').scrollTop === ${scroll}`), 'Restoring preserves project selection and scroll');
  const initial = await rect('[data-app=projects]');
  await action('projects', 'maximize');
  const maximum = await rect('[data-app=projects]');
  const workspace = await rect('#windowLayer');
  check(maximum.width === workspace.width && maximum.height === workspace.height && maximum.y === workspace.y, `Maximize fills only available workspace: max=${JSON.stringify(maximum)} ws=${JSON.stringify(workspace)}`);
  await action('projects', 'maximize');
  check(JSON.stringify(await rect('[data-app=projects]')) === JSON.stringify(initial), 'Restore returns exact position and size');
  await evaluate("document.querySelector('[data-app=projects] .window-move').focus()");
  await key('ArrowRight');
  check((await rect('[data-app=projects]')).x === initial.x + 10, 'Keyboard window movement');
  const handle = await rect('[data-app=projects] .window-title');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: handle.x + 35, y: handle.y + 10, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -2000, y: -2000, button: 'left', buttons: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: -2000, y: -2000, button: 'left', clickCount: 1 });
  const dragged = await rect('[data-app=projects]');
  check(dragged.x === workspace.x && dragged.y === workspace.y, 'Pointer dragging clamps to workspace');
  await evaluate("document.querySelector('#project-tab-1').focus()");
  await key('ArrowDown');
  check(await evaluate("document.activeElement.id === 'project-tab-2' && document.querySelector('#project-detail h3').textContent.includes('POS')"), 'Project tabs support keyboard selection');
  await click('#showHome');
  check(await evaluate("Array.from(document.querySelectorAll('.app-window')).every(w=>w.hidden && w.inert) && document.activeElement.classList.contains('app-tile')"), 'Home minimizes all and restores launcher focus');
  await open('contact');
  await send('Browser.grantPermissions', { origin: base, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  await click('.copy-button');
  await until("document.querySelector('.copy-feedback').textContent.includes('Copied')");
  check(await evaluate("navigator.clipboard.readText().then(t=>t==='https://github.com/Alexis20050')"), 'Clipboard copies actual profile link');
  await evaluate("document.querySelector('[data-app=contact] .window-title').focus()");
  await key('Escape');
  await until("!document.querySelector('[data-app=contact]')");
  check(await evaluate("document.activeElement.matches('.dock-app[data-open-app=contact]')"), 'Escape closes window and returns focus to opener');
  await open('contact');
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Denied'))}})");
  await click('.copy-button');
  await until("Boolean(document.querySelector('.copy-feedback input'))");
  check(await evaluate("document.querySelector('.copy-feedback input').value === 'https://github.com/Alexis20050' && document.activeElement.tagName === 'INPUT'"), 'Clipboard denial provides selectable manual copy');
  await evaluate('delete navigator.clipboard');
  await action('contact', 'close');
  await click('.dock-app[data-open-app=contact]');
  await wait(200);
  check(await evaluate("document.querySelectorAll('[data-app=contact]').length === 1 && !document.querySelector('[data-app=contact]').inert"), 'Rapid reopen cancels pending close');

  // Resize all live windows and ensure desktop and phone layouts stay bounded.
  for (const width of [320, 375, 390, 600, 700, 768, 1024, 1440]) {
    await size(width, 844);
    for (const theme of ['light', 'dark']) {
      await evaluate(`document.documentElement.dataset.theme='${theme}'`);
      for (const app of ['about', 'projects', 'skills', 'contact', 'game']) {
        await open(app);
        if (app === 'game') await click('#game-tab-snake');
        const geometry = await evaluate(`(() => {
          const w=document.querySelector('[data-app=${app}]'), r=w.getBoundingClientRect(), a=document.querySelector('#windowLayer').getBoundingClientRect();
          return { bounded:r.left>=a.left-1 && r.top>=a.top-1 && r.right<=a.right+1 && r.bottom<=a.bottom+1,
            overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,
            contentOverflow:w.querySelector('.window-content').scrollWidth>w.querySelector('.window-content').clientWidth+1,
            visible:Array.from(document.querySelectorAll('.app-window')).filter(x=>!x.hidden).length,
            homeInert:document.querySelector('#interfaceHome').inert };
        })()`);
        check(geometry.bounded && !geometry.overflow && !geometry.contentOverflow, `${app}: ${width}px ${theme}, bounded without horizontal overflow: ${JSON.stringify(geometry)}`);
        if (width <= 700) check(geometry.visible === 1 && geometry.homeInert, `${app}: phone has one active view and inert home`);
      }
    }
  }
  await size(390, 844);
  await evaluate("document.documentElement.dataset.theme='light'");
  await click('#showHome');
  await evaluate("document.querySelector('#interfaceHome').scrollTop=0");
  await screenshot('home-mobile');
  await open('projects');
  await click('#project-tab-1');
  await screenshot('projects-mobile');
  await open('game');
  await click('#game-tab-snake');
  await click('[data-snake-action=start]');
  await key('ArrowUp');
  await wait(180);
  check(await evaluate("document.querySelector('.snake-board').getContext('2d').getImageData(210,190,1,1).data[0]<100"), 'Arrow keys steer Snake on the phone layout');
  const snakeBoard = await rect('.snake-board');
  await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x:snakeBoard.x+snakeBoard.width*.7,y:snakeBoard.y+snakeBoard.height*.5}] });
  await send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[{x:snakeBoard.x+snakeBoard.width*.3,y:snakeBoard.y+snakeBoard.height*.5}] });
  await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  await wait(180);
  await click('[data-snake-action=pause]');
  check(await evaluate("document.querySelector('.snake-board').getContext('2d').getImageData(190,190,1,1).data[0]<100"), 'Touch swipes steer Snake without scrolling the page');
  await screenshot('snake-mobile');
  await open('projects');
  check(await evaluate("getComputedStyle(document.querySelector('[data-app=projects] .window-move')).display === 'none' && getComputedStyle(document.querySelector('[data-app=projects] [data-window-action=maximize]')).display === 'none'"), 'Phone hides desktop-only controls');
  await evaluate("document.querySelector('[data-app=projects] .window-content').scrollTop=200");
  check(await evaluate("document.querySelector('[data-app=projects] .window-content').scrollTop > 0 && document.documentElement.scrollTop === 0"), 'Phone content scrolls independently');
  await open('skills');
  await action('skills', 'close');
  await until("!document.querySelector('[data-app=skills]')");
  check(await evaluate("document.querySelector('.app-window.is-active').dataset.app === 'projects' && document.activeElement.closest('[data-app=projects]') !== null"), 'Closing phone app returns to previous app');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await open('skills');
  check(await evaluate("getComputedStyle(document.querySelector('[data-app=skills]')).animationName === 'none'"), 'Reduced motion removes window animation');
  await send('Emulation.setEmulatedMedia', { features: [] });
  await click('#themeToggle');
  check(await evaluate(`location.href === ${JSON.stringify(homepage)}`) && internalNavigations.length === 0, 'All desktop/mobile interactions kept the original URL and caused no document or fragment navigation');
  guardNavigation = false;
  await navigate();
  check(await evaluate("document.documentElement.dataset.theme === localStorage.getItem('theme')"), 'Theme preference persists');

  // Application contents are embedded; legacy page/network availability is irrelevant.
  await send('Network.setBlockedURLs', { urls: ['*about.html*'] });
  await open('about');
  check(await evaluate("Boolean(document.querySelector('[data-app=about] .about-bio .micro-label')) && !document.querySelector('.window-error')"), 'About uses the current embedded template without fetching another page');
  await open('contact');
  check(await evaluate("document.querySelector('[data-app=contact] a[href^=\"mailto:\"]').href === 'mailto:a.palicte.558276@umindanao.edu.ph'"), 'Embedded contact email is preserved');
  await click('.copy-button--email');
  await until("document.querySelector('.copy-feedback').textContent.includes('Copied')");
  check(await evaluate("navigator.clipboard.readText().then(t=>t==='a.palicte.558276@umindanao.edu.ph')"), 'Copy email uses the existing contact address');
  check(await evaluate("Array.from(document.querySelectorAll('a[href]')).every(a=>new URL(a.href).origin!==location.origin) && Array.from(document.querySelectorAll('a[target=_blank]')).every(a=>a.rel.includes('noopener'))"), 'Only intentional external links remain in the interface');
  await action('contact', 'close');
  await until("!document.querySelector('[data-app=contact]')");
  await action('about', 'close');
  await until("!document.querySelector('[data-app=about]')");
  await send('Network.setBlockedURLs', { urls: [] });
  await evaluate("window.savedAboutTemplate=document.querySelector('#template-about'); window.savedAboutTemplate.remove()");
  await open('about');
  check(await evaluate("Boolean(document.querySelector('.window-error .retry-button')) && !document.querySelector('.window-error a')"), 'Content error offers an in-place retry without a redirect');
  await evaluate("document.querySelector('#main').append(window.savedAboutTemplate); delete window.savedAboutTemplate");
  await click('.retry-button');
  await until("Boolean(document.querySelector('[data-app=about] .about-bio'))");
  check(await evaluate("!document.querySelector('.window-error')"), 'Failed content can retry successfully');
  await action('about', 'close');
  await until("!document.querySelector('[data-app=about]')");
  for (let i = 0; i < 6; i++) {
    await open('skills');
    await action('skills', 'close');
    await until("!document.querySelector('[data-app=skills]')");
  }
  check(await evaluate("document.querySelectorAll('.app-window').length === 0 && document.querySelectorAll('[id]').length === new Set(Array.from(document.querySelectorAll('[id]'),e=>e.id)).size"), 'Repeated open/close leaves no stale windows or duplicate IDs');

  await send('Emulation.setScriptExecutionDisabled', { value: true });
  await navigate();
  check(await evaluate("Array.from(document.querySelectorAll('.app-tile')).every(button=>button.tagName==='BUTTON') && !document.querySelector('a[href]') && Boolean(document.querySelector('noscript'))"), 'JavaScript-disabled home explains the requirement and has no redirect fallbacks');
  await send('Emulation.setScriptExecutionDisabled', { value: false });
  for (const page of ['about.html', 'game.html']) {
    await navigate(page);
    for (const width of [320, 390, 768, 820, 900, 1024, 1440]) {
      await size(width, 900);
      check(await evaluate("document.querySelectorAll('h1').length === 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth"), `${page}: reading/game page remains responsive at ${width}px`);
    }
  }
  await evaluate("Math.random=()=>.9; for(let i=0;i<5;i++)document.querySelector('[data-choice=rock]').click()");
  check(await evaluate("document.querySelector('#gameOverOverlay').classList.contains('show') && document.activeElement.id === 'playAgainBtn'"), 'Existing game still completes and focuses result');
  await click('#playAgainBtn');
  check(await evaluate("document.querySelector('#playerScore').textContent === '0' && !document.querySelector('#gameOverOverlay').classList.contains('show')"), 'Existing game resets');
  check(exceptions.length === 0, `No uncaught browser exceptions: ${JSON.stringify(exceptions)}`);
  console.log(`PASS: ${checks} assertions. Windows, focus, dragging, project state, copy, mobile, recovery, reduced motion, fallback and game.`);
} finally {
  socket.close();
  await fetch(`${debug}/json/close/${target.id}`).catch(() => {});
}
