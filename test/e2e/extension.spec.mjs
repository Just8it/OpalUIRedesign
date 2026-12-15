import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { START_URL } from './fake-opal.mjs';
const repo = process.cwd();
import { interceptOpal } from './app-fixture.mjs';
import { LEGAL_VERSION } from '../../src/legal.ts';
/** A finished setup: terms accepted, every optional feature left off. */
const SETUP_DONE = {version:2,skippedAt:1,choices:{course:false,preload:false,news:false,deadlines:false,mensa:false},accepted:{version:LEGAL_VERSION,at:1}};
/** Mensa is opt-in; tests that read meals put the widget on the dashboard. */
const WITH_MENSA = {opalDashboardLayout_v4:[{widgetId:'mensa',x:0,y:0,w:6,h:4,hidden:false}]};
/** First run opens on the terms; "Später" closes the setup without storing anything. */
const dismissSetup = async p => { await p.locator('#opal-onboarding [data-choice="no"]').click(); await expect(p.locator('#opal-onboarding')).toHaveCount(0); };
const course = 'https://bildungsportal.sachsen.de/opal/auth/RepositoryEntry/123';
const suite = test.extend({ app: async ({}, use, info) => {
    const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'opal-pw-'));
    const context = await chromium.launchPersistentContext(profile, { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${repo}`, `--load-extension=${repo}`] });
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).host;
    // The suite asserts German copy; the headless browser's UI language is English, so pin it unless a test sets one.
    const storage = values => worker.evaluate(async values => { await chrome.storage.local.clear(); await chrome.storage.local.set({ opalLanguage: 'de', ...values }); }, values);
    await storage({});
    try { await interceptOpal(context, info, shared => use({ context, id, storage, ...shared })); }
    finally { await context.close(); await fs.rm(profile, { recursive: true, force: true }); }
} });
async function dashboard(app) { const p = await app.context.newPage(); await p.goto(START_URL); await expect(p.locator('#opal-modern-ui')).toBeVisible(); return p; }
suite('first run only exposes available portlets', async ({app}) => {
    const p = await dashboard(app);
    await expect(p.locator('.grid-stack-item[gs-id]')).toHaveCount(4);
    expect(await p.locator('.grid-stack-item[gs-id]').evaluateAll(es => es.map(e => e.getAttribute('gs-id')).sort())).toEqual(['calendar','favorites','neuigkeiten','quickaccess']);
    for(const id of ['courses','performance','groups','recent','institution','stats']) await expect(p.locator(`[data-widget-id="${id}"]`)).toHaveCount(0);
});
suite('setup asks for the terms first and switches on only what the user picks', async ({app}) => {
    const p = await dashboard(app); await p.emulateMedia({ reducedMotion: 'reduce' });
    const setup = p.locator('#opal-onboarding'), accept = setup.locator('[data-choice="yes"]'), title = setup.locator('h2');
    await expect(title).toHaveText('Bevor es losgeht');
    await expect(setup.locator('[data-consent]:checked')).toHaveCount(0);
    await expect(setup.locator('[data-skip]')).toBeHidden();
    await setup.locator('[data-consent="terms"]').check(); await expect(accept).toBeDisabled();
    await setup.locator('[data-consent="privacy"]').check(); await accept.click();
    for (const step of ['Schneller zu deinen Kursdateien', 'Dateien finden, bevor du den Kurs öffnest?', 'Neue Kursdateien auf der Startseite sehen?', 'Fristen aus OPAL übernehmen?']) {
        await expect(title).toHaveText(step); await setup.locator('[data-choice="no"]').click();
    }
    await expect(title).toHaveText('Mensa-Speiseplan auf der Startseite?'); await accept.click();
    await expect(setup).toHaveCount(0);
    const stored = await app.context.serviceWorkers()[0].evaluate(async () => chrome.storage.local.get(['opalOnboarding', 'opalActiveIndexSettings', 'opalScrapedDeadlinesEnabled']));
    expect(stored.opalOnboarding.accepted.version).toBe(LEGAL_VERSION);
    expect(stored.opalOnboarding.choices).toEqual({course:false,preload:false,news:false,deadlines:false,mensa:true});
    expect(stored.opalActiveIndexSettings).toEqual({enabled:false}); expect(stored.opalScrapedDeadlinesEnabled).toBe(false);
    await expect(p.locator('[gs-id="mensa"]')).toContainText(/test pasta/i);
    await p.reload(); await expect(p.locator('#opal-modern-ui')).toBeVisible(); await p.waitForTimeout(500);
    await expect(setup).toHaveCount(0);
});
suite('returning user keeps saved layout', async ({app}) => {
    const saved = [{widgetId:'favorites', x:0,y:0,w:4,h:6,hidden:false},{widgetId:'mensa',x:4,y:0,w:8,h:4,hidden:true}];
    await app.storage({opalDashboardLayout_v4:saved}); const p = await dashboard(app);
    await expect(p.locator('[gs-id="favorites"]')).toHaveAttribute('gs-w','4'); await expect(p.locator('[gs-id="mensa"]')).toHaveCount(0);
});
suite('avatar opens extension options tab', async ({app}) => {
    const p = await dashboard(app); await dismissSetup(p); await p.locator('#opal-user-btn').click();
    const opened = app.context.waitForEvent('page'); await p.locator('[data-action="extension-options"]').click();
    const options = await opened; await expect(options).toHaveURL(`chrome-extension://${app.id}/options/options.html`);
    await expect(options.locator('#enabledToggle')).toBeChecked();
    await options.locator('#enabledToggle').uncheck();
    await expect.poll(() => options.evaluate(async () => (await chrome.storage.local.get('opalRedesignEnabled')).opalRedesignEnabled)).toBe(false);
    await options.locator('#enabledToggle').check();
    await expect.poll(() => options.evaluate(async () => (await chrome.storage.local.get('opalRedesignEnabled')).opalRedesignEnabled)).toBe(true);

});
for(const slow of [false,true]) suite(`course finishes without reload${slow?' with slow nodes':''}`, async ({app}) => {
    await app.storage({opalCourseViewEnabled:true}); if(slow) app.slow();
    const p = await app.context.newPage(); let navigations = 0;
    p.on('framenavigated', f => {if(f === p.mainFrame()) navigations++;}); await p.goto(course);
    await expect(p.getByRole('button', {name:'TUfast',exact:true})).toBeVisible();
    await expect(p.locator('#opal-course-progress')).toBeAttached(); await expect(p.locator('#opal-course-progress')).toBeHidden({timeout:30000});
    await expect(p.locator('[data-nav="sec:2"]')).toBeAttached(); await expect(p.locator('[data-nav="sec:3"]')).toBeAttached();
    await p.locator('[data-nav="sec:3"]').click(); await expect(p.locator('#opal-modern-ui')).toContainText('Die Vorlesung beginnt am Montag.');
    await p.waitForTimeout(1500); expect(navigations).toBe(1);
    expect(app.seen.some(u => u.includes('/CourseNode/2?'))).toBe(true); expect(app.seen.some(u => u.includes('/FolderResource/123/start.html'))).toBe(true);
});
suite('Mensa renders current German prices', async ({app}) => {await app.storage(WITH_MENSA); const p = await dashboard(app); const m=p.locator('[gs-id="mensa"]'); await expect(m).toContainText(/test pasta/i); await expect(m).toContainText('2,34');});
suite('English interface: dashboard, search footer and options page follow the language setting', async ({app}) => {
    await app.storage({ opalLanguage: 'en', ...WITH_MENSA });
    const p = await dashboard(app);
    await expect(p.locator('[gs-id="mensa"]')).toContainText('€2.34');
    await p.keyboard.press('Control+k');
    await expect(p.locator('.opal-cmd-footer')).toContainText('select');
    await expect(p.locator('.opal-cmd-footer')).not.toContainText('auswählen');
    const options = await app.context.newPage(); await options.goto(`chrome-extension://${app.id}/options/options.html`);
    await expect(options.locator('html')).toHaveAttribute('lang', /^en/);
    await expect(options.locator('h1')).toHaveText('Settings');
});
suite('popup resolves every module without errors', async ({app}) => {const p = await app.context.newPage(); await p.goto(`chrome-extension://${app.id}/popup/popup.html`); await expect(p.locator('body')).not.toBeEmpty(); await p.waitForTimeout(500);});

suite('background course indexing uses HTML only and search opens the exact solution', async ({app}) => {
    await app.storage({opalScrapedDeadlinesEnabled:true});
    const p = await dashboard(app);
    await dismissSetup(p);
    const worker=app.context.serviceWorkers()[0];
    await worker.evaluate(async course => {await chrome.storage.local.set({opalFavoriteSnapshot:[{href:course,title:'Mathe'}]});},course);
    await p.evaluate(() => { globalThis.courseFrames=[]; new MutationObserver(records => { for(const r of records) for(const node of r.addedNodes) if(node.nodeName==='IFRAME') globalThis.courseFrames.push(node.src); }).observe(document.body,{childList:true,subtree:true}); });
    await p.keyboard.press('Control+k');
    await p.locator('#opal-cmd-input').fill('> Kursdateien aktualisieren');
    await p.locator('#opal-cmd-results').getByText('Kursdateien aktualisieren',{exact:true}).click();
    await expect.poll(() => worker.evaluate(async () => Boolean((await chrome.storage.local.get('opalCourseSnapshot2_123')).opalCourseSnapshot2_123?.fetchedAt))).toBe(true);
    expect(await p.evaluate(() => globalThis.courseFrames)).toEqual([]);
    const visits=await worker.evaluate(async()=> (await chrome.storage.local.get('opalCourseSnapshotIndex')).opalCourseSnapshotIndex);
    expect(visits?.['123']).toBeUndefined();
    await expect.poll(() => worker.evaluate(async()=> (await chrome.storage.local.get('opalScrapedDeadlines')).opalScrapedDeadlines?.some(d=>d.pageUrl.endsWith('/CourseNode/3')))).toBe(true);
    await p.keyboard.press('Control+k');
    await p.locator('#opal-cmd-input').fill('\u00fcbung 3');
    const hit=p.locator('.opal-cmd-result').filter({hasText:'Aufgabe 3'});
    await expect(hit).toBeVisible();
    // "L\u00f6sung" opens the folder that holds the solution in a new tab and marks the file there.
    // Tabs the extension opens itself bypass context.route, so record them instead of letting them reach the network.
    await worker.evaluate(() => { globalThis.openedTabs = []; chrome.tabs.create = (options, done) => { globalThis.openedTabs.push(options.url); done?.(); }; });
    await hit.getByRole('button',{name:'L\u00f6sung',exact:true}).click();
    await expect.poll(() => worker.evaluate(() => globalThis.openedTabs)).toEqual([`${course}/CourseNode/2`]);
    expect((await worker.evaluate(async () => (await chrome.storage.local.get('opalHighlightFile')).opalHighlightFile))?.url).toMatch(/\/l3\.pdf$/);
    const requests=app.seen.filter(u=>u.startsWith(course) && !u.endsWith('.pdf'));
    expect(requests.length).toBe(4);
});

suite('TUfast actions mirror native listeners, disabled updates and banner ownership', async ({app}) => {
    const p = await dashboard(app);
    await dismissSetup(p);
    await p.evaluate(() => {
        document.querySelector('#openAllCoursesButton').addEventListener('click', () => document.body.dataset.tufastClicked = 'yes');
        const banner = document.createElement('div'); banner.id='TUfastBanner';
        banner.innerHTML='<span>Hinweis von TUfast</span><span class="closeLink">Schließen</span>';
        banner.querySelector('.closeLink').onclick=()=>document.body.removeChild(banner);
        document.body.prepend(banner);
    });
    await p.getByRole('button',{name:'TUfast',exact:true}).click();
    await expect(p.locator('#opal-tufast-menu button').last()).toBeDisabled();
    await p.evaluate(() => document.querySelector('#closeAllTabsButton').removeAttribute('style'));
    await expect(p.locator('#opal-tufast-menu button').last()).toBeEnabled();
    await p.locator('#opal-tufast-menu button').first().click();
    await expect(p.locator('body')).toHaveAttribute('data-tufast-clicked','yes');
    await expect(p.locator('#TUfastBanner')).toBeVisible();
    await p.locator('#TUfastBanner .closeLink').click();
    await expect(p.locator('#TUfastBanner')).toHaveCount(0);
    await p.evaluate(() => document.querySelector('.tufast-opal-header').remove());
    await expect(p.getByRole('button',{name:'TUfast',exact:true})).toHaveCount(0);
});

suite('logout fires the native Abmelden anchor listener', async ({app}) => {
    const p = await dashboard(app); await dismissSetup(p);
    await p.evaluate(() => document.querySelector('a[title="Abmelden"]').addEventListener('click', e => { e.preventDefault(); document.body.dataset.nativeLogout='yes'; }));
    await p.locator('#opal-user-btn').click();
    await p.locator('#opal-user-dropdown [data-opal-action="Abmelden"]').click();
    await expect(p.locator('body')).toHaveAttribute('data-native-logout','yes');
});

suite('avatar menu is a keyboard menu and the options request key opens edit mode with the Darstellung panel', async ({app}) => {
    const p = await dashboard(app); await dismissSetup(p);
    await p.locator('#opal-user-btn').focus(); await p.keyboard.press('Enter');
    await expect(p.locator('#opal-user-dropdown [role="menuitem"]').first()).toBeFocused();
    await p.keyboard.press('End'); await expect(p.locator('#opal-user-dropdown [data-opal-action="Abmelden"]')).toBeFocused();
    await p.keyboard.press('Escape');
    await expect(p.locator('#opal-user-btn')).toBeFocused();
    await app.storage({opalCustomizeRequested:{request:'appearance',at:Date.now()}, opalOnboarding:SETUP_DONE});
    await expect(p.locator('#opal-edit-toggle')).toBeVisible();
    await expect(p.locator('#opal-theme-editor')).toBeVisible();
    await expect.poll(() => app.context.serviceWorkers()[0].evaluate(async () => (await chrome.storage.local.get('opalCustomizeRequested')).opalCustomizeRequested)).toBeFalsy();
});

suite('the options page puts exactly one of several open dashboards into edit mode', async ({app}) => {
    await app.storage({opalOnboarding:SETUP_DONE});
    const first = await dashboard(app), second = await dashboard(app);
    const options = await app.context.newPage(); await options.goto(`chrome-extension://${app.id}/options/options.html`);
    await options.locator('#customizeBtn').click();
    await expect.poll(async () => (await first.locator('#opal-edit-toggle').count()) + (await second.locator('#opal-edit-toggle').count())).toBe(1);
    await first.waitForTimeout(1000);
    expect((await first.locator('#opal-edit-toggle').count()) + (await second.locator('#opal-edit-toggle').count())).toBe(1);
    await expect.poll(() => app.context.serviceWorkers()[0].evaluate(async () => (await chrome.storage.local.get('opalCustomizeRequested')).opalCustomizeRequested)).toBeFalsy();
});
suite('Send to Goodtype: off by default, own consent, PDF rows only, downloads into Goodtype/ and fires the link', async ({app}) => {
    const worker = app.context.serviceWorkers()[0];
    const read = key => worker.evaluate(async key => (await chrome.storage.local.get(key))[key], key);
    const options = await app.context.newPage(); await options.goto(`chrome-extension://${app.id}/options/options.html`);
    const toggle = options.locator('#goodtypeToggle');
    await expect(toggle).not.toBeChecked();
    await toggle.click();
    const dialog = options.locator('dialog.opal-dialog');
    await expect(dialog).toContainText('OPAL Redesign: Übergabe an Goodtype einschalten?');
    await expect(dialog.locator('#opal-dialog-text p')).toHaveCount(3);
    await dialog.getByRole('button', {name:'Ausgeschaltet lassen'}).click();
    await expect(toggle).not.toBeChecked();
    expect(await read('opalGoodtypeConsent')).toBeUndefined(); expect(await read('opalGoodtypeHandoff')).toBeUndefined();

    // Off: the course view renders no send button at all.
    await app.storage({opalCourseViewEnabled:true});
    const p = await app.context.newPage();
    await p.addInitScript(() => { document.addEventListener('click', e => { const a = e.target instanceof Element ? e.target.closest('a') : null; if (a && a.href.startsWith('goodtype:')) { e.preventDefault(); window.__goodtype = a.href; window.__activated = navigator.userActivation.isActive; } }, true); });
    await p.goto(course);
    await expect(p.locator('#opal-course-progress')).toBeHidden({timeout:30000});
    await p.locator('[data-nav="sec:2"]').click();
    await expect(p.locator('.opal-course-row', {hasText:'Vorlesungsfolien'})).toBeVisible();
    await expect(p.locator('[data-goodtype]')).toHaveCount(0);

    await worker.evaluate(() => { self.__downloads = []; const original = chrome.downloads.download.bind(chrome.downloads); chrome.downloads.download = (options, cb) => { self.__downloads.push(options); return original({...options, url:'data:application/pdf;base64,JVBERi0xLjQKJSVFT0Y='}, cb); }; });
    await toggle.click();
    await dialog.getByRole('button', {name:'Zustimmen und einschalten'}).click();
    await expect(toggle).toBeChecked();
    expect(await read('opalGoodtypeHandoff')).toBe(true);
    // The open course view picks the change up without a reload; only the PDF row gets the button.
    const send = p.locator('.opal-course-row', {hasText:'Vorlesungsfolien'}).locator('[data-goodtype]');
    await expect(send).toHaveCount(1);
    await expect(send).toHaveAttribute('aria-label', 'Vorlesungsfolien an Goodtype senden');
    await send.focus(); await p.keyboard.press('Enter');
    await expect(p.locator('#opal-course-status')).toHaveText('Download gestartet, Goodtype wird geöffnet …');
    const link = await p.evaluate(() => window.__goodtype);
    expect(link).toMatch(/^goodtype:\/\/import\?v=1&file=[0-9a-f]{16}\.pdf&course=123&courseTitle=[^&]+&title=Vorlesungsfolien&category=[a-z]+/);
    expect(link).not.toContain('bildungsportal');
    // Intercept the protocol before it launches an installed desktop app.
    expect(await p.evaluate(() => window.__activated)).toBe(true);
    const id = /file=([0-9a-f]{16})\.pdf/.exec(link)[1];
    // Playwright stores downloads under its own names, so check what the extension asked the browser for.
    expect(await worker.evaluate(() => self.__downloads)).toEqual([{url:'https://bildungsportal.sachsen.de/opal/auth/RepositoryEntry/123/CourseNode/2/Kapitel/folien.pdf', filename:`Goodtype/${id}.pdf`, saveAs:false, conflictAction:'uniquify'}]);

    await expect(p.locator('.opal-course-row', {hasText:'Vorlesungsfolien'}).locator('.opal-course-opened')).toBeVisible();
    await p.locator('#opal-file-tools').click();
    const tools = p.locator('dialog.opal-actions');
    await tools.locator('select').selectOption('fileSent');
    await expect(tools.locator('.file-items label')).toHaveCount(1);
    await tools.locator('[data-all]').check();
    await tools.locator('[data-unread]').click();
    await expect(p.locator('.opal-course-row', {hasText:'Vorlesungsfolien'}).locator('.opal-course-opened')).toHaveCount(0);

    await p.keyboard.press('Alt+Shift+f');
    await expect(tools).toBeVisible();
    await tools.locator('[data-all]').check();
    await tools.locator('[data-send]').click();
    await expect.poll(() => worker.evaluate(() => self.__downloads.length)).toBe(4);
    await expect(tools.locator('output')).toContainText('3 gestartet');
    await tools.locator('[data-close]').click();
    await expect(p.locator('.opal-course-row.is-opened').first()).toBeVisible();

    // Consent to an older text no longer counts: the switch shows off and asks again.
    await worker.evaluate(async () => chrome.storage.local.set({opalGoodtypeConsent:{version:'2000-01-01',at:1}}));
    await expect(toggle).not.toBeChecked();
    await expect(p.locator('[data-goodtype]')).toHaveCount(0);
});

suite('manage a favourite, restore it from archive and open the inbox', async ({app}) => {
    const p = await dashboard(app);
    await dismissSetup(p);
    const card = p.locator('.fav-grid [data-manage]').first();
    const id = await card.getAttribute('data-manage');
    const trigger = p.locator(`[data-manage="${id}"]`).first();
    await trigger.click();
    const dialog = p.locator('dialog.opal-actions');
    await dialog.locator('[name=alias]').fill('My short name');
    await dialog.locator('[value=save]').click();
    await expect(p.locator('.fav-grid')).toContainText('My short name');
    await trigger.click();
    await dialog.locator('[value=archive]').click();
    await expect(p.locator('.opal-card-archive')).toContainText('My short name');
    await p.locator('.opal-card-archive summary').click();
    await trigger.click();
    await dialog.locator('[value=archive]').click();
    await expect(p.locator('.fav-grid')).toContainText('My short name');
    await p.locator('#opal-user-btn').click();
    await p.locator('[data-action=inbox]').click();
    await expect(p.locator('#opal-inbox h3')).toHaveCount(3);
    await p.keyboard.press('Escape');
    await expect(p.locator('#opal-inbox')).toHaveCount(0);
});
