import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoodtypeLink, newHandoffId, goodtypeCategory, goodtypeCourseId, isPdfFile, GOODTYPE_MAX_LINK } from '../src/core/goodtype-link.ts';

import { materialTitle } from '../src/course/material-title.ts';

test('Goodtype and the course overview keep topic titles and concise sheet numbers', () => {
    assert.equal(materialTitle('aero1_A07.pdf','exercise',7,['Aufgaben']), 'Übung 7');
    assert.equal(materialTitle('VL03_Profiltheorie.pdf','lecture',3), 'Vorlesung 3 – Profiltheorie');
    assert.equal(materialTitle('slides.pdf','lecture',undefined,['Folien','Profiltheorie']), 'Vorlesung – Profiltheorie');
    assert.equal(materialTitle('Grenzschichten.pdf','exercise'), 'Übung – Grenzschichten');
    assert.equal(materialTitle('Vorlesung 4: Profiltheorie','lecture',4), 'Vorlesung 4: Profiltheorie');
    assert.equal(materialTitle('Vorlesungsfolien','lecture'), 'Vorlesungsfolien');
});

const id = '0123456789abcdef';
const base = { id, courseId: '10968662020', courseTitle: 'Aerodynamik', title: 'Kapitel 1' };
const params = link => {
    assert.ok(link.startsWith('goodtype://import?'));
    return new URLSearchParams(link.slice('goodtype://import?'.length));
};

test('minimal link carries exactly the contract fields in order', () => {
    assert.equal(buildGoodtypeLink(base), `goodtype://import?v=1&file=${id}.pdf&course=10968662020&courseTitle=Aerodynamik&title=Kapitel%201`);
});

test('umlauts, spaces, &, #, / are percent-encoded and round-trip', () => {
    const title = 'Übung & Lösung #3 / Teil ä ß';
    const link = buildGoodtypeLink({ ...base, courseTitle: 'Strömungslehre a/b', title });
    for (const raw of ['&', '#', '/', ' ', 'Ü', 'ö']) assert.ok(!link.slice(link.indexOf('title=')).includes(raw), `raw ${raw} leaked`);
    assert.ok(link.includes('title=%C3%9Cbung%20%26%20L%C3%B6sung%20%233%20%2F%20Teil'));
    const p = params(link);
    assert.equal(p.get('title'), title);
    assert.equal(p.get('courseTitle'), 'Strömungslehre a/b');
});

test('titles are truncated to 200 characters', () => {
    const p = params(buildGoodtypeLink({ ...base, courseTitle: 'K'.repeat(300), title: 'T'.repeat(250) }));
    assert.equal(p.get('courseTitle').length, 200);
    assert.equal(p.get('title').length, 200);
});

test('category mapping keeps known categories and omits video and unknown', () => {
    for (const c of ['lecture', 'exercise', 'solution', 'exam', 'other']) {
        assert.equal(goodtypeCategory(c), c);
        assert.equal(params(buildGoodtypeLink({ ...base, category: c })).get('category'), c);
    }
    assert.equal(goodtypeCategory('video'), undefined);
    assert.ok(!buildGoodtypeLink({ ...base, category: 'video' }).includes('category='));
    assert.ok(!buildGoodtypeLink({ ...base, category: 'nonsense' }).includes('category='));
});

test('item is an integer 0-9999, otherwise omitted', () => {
    assert.equal(params(buildGoodtypeLink({ ...base, item: 0 })).get('item'), '0');
    assert.equal(params(buildGoodtypeLink({ ...base, item: 9999 })).get('item'), '9999');
    for (const item of [-1, 10000, 2.5, NaN, Infinity, undefined]) assert.ok(!buildGoodtypeLink({ ...base, item }).includes('item='), String(item));
});

test('optional params are dropped instead of sent empty', () => {
    const link = buildGoodtypeLink({ ...base, courseTitle: '   ', title: '' });
    assert.equal(link, `goodtype://import?v=1&file=${id}.pdf&course=10968662020`);
});

test('invalid id or course id throws', () => {
    assert.throws(() => buildGoodtypeLink({ ...base, id: 'ABCDEF0123456789' }));
    assert.throws(() => buildGoodtypeLink({ ...base, id: '0123' }));
    assert.throws(() => buildGoodtypeLink({ ...base, courseId: '/opal/auth/RepositoryEntry/1' }));
});

test('hand-off id is 16 lowercase hex chars and new each time', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newHandoffId()));
    assert.equal(ids.size, 50);
    for (const value of ids) assert.match(value, /^[0-9a-f]{16}$/);
    assert.equal(newHandoffId(b => b.fill(0xab)), 'abababababababab');
});

test('whole link stays within 2000 characters even for heavily encoded titles', () => {
    const link = buildGoodtypeLink({ ...base, courseTitle: '€'.repeat(200), title: '漢'.repeat(200), category: 'lecture', item: 12 });
    assert.ok(link.length <= GOODTYPE_MAX_LINK, String(link.length));
    const p = params(link);
    assert.ok(p.get('courseTitle').length > 0 && p.get('title').length > 0);
    assert.equal(p.get('item'), '12');
    assert.ok(buildGoodtypeLink({ ...base, courseTitle: 'x'.repeat(200), title: 'y'.repeat(200) }).length < GOODTYPE_MAX_LINK);
});

test('course id is reduced to digits; PDFs are told by extension or path', () => {
    assert.equal(goodtypeCourseId('/opal/auth/RepositoryEntry/10968662020'), '10968662020');
    assert.equal(goodtypeCourseId('10968662020'), '10968662020');
    assert.equal(goodtypeCourseId('/opal/home'), null);
    assert.ok(isPdfFile('PDF', 'https://x/a'));
    assert.ok(isPdfFile(undefined, 'https://bildungsportal.sachsen.de/opal/FolderResource/1/a.pdf'));
    assert.ok(!isPdfFile('zip', 'https://bildungsportal.sachsen.de/opal/FolderResource/1/a.zip'));
});

/* ── Background download handler (src/core/file-opening.ts) ── */
import { buildSync } from 'esbuild';
import { runInNewContext } from 'node:vm';
import { GOODTYPE_CONSENT_VERSION } from '../src/i18n/messages/pages.ts';

const handlerCode = buildSync({ entryPoints: ['src/core/file-opening.ts'], bundle: true, write: false, format: 'iife', globalName: 'subject' }).outputFiles[0].text;
const pdf = 'https://bildungsportal.sachsen.de/opal/FolderResource/123/aero1_A03.pdf';
function background(stored) {
    let listener;
    const downloads = [];
    const chrome = {
        runtime: { id: 'extension', onMessage: { addListener: fn => { listener = fn; } } },
        storage: { local: { get: async () => stored, set: async () => undefined }, onChanged: { addListener() { } } },
        downloads: { download(options, cb) { downloads.push(options); cb(42); } },
    };
    const context = { chrome, URL, console, navigator: { language: 'de' } };
    runInNewContext(handlerCode, context);
    context.subject.installGoodtypeDownload();
    const send = (url = pdf, sender = 'extension', id = id16) => new Promise(resolve => {
        if (!listener({ type: 'opal-goodtype-download', url, id }, { id: sender }, resolve)) resolve(null);
    });
    return { downloads, send };
}
const id16 = 'a1b2c3d4e5f60718';
const consent = { version: GOODTYPE_CONSENT_VERSION, at: 1 };

test('background downloads one PDF into Goodtype/<id>.pdf only while enabled with current consent', async () => {
    const on = background({ opalGoodtypeHandoff: true, opalGoodtypeConsent: consent });
    assert.deepEqual({ ...await on.send() }, { ok: true, downloadId: 42 });
    assert.deepEqual({ ...on.downloads[0] }, { url: pdf, filename: `Goodtype/${id16}.pdf`, saveAs: false, conflictAction: 'uniquify' });

    for (const stored of [{}, { opalGoodtypeHandoff: true }, { opalGoodtypeHandoff: true, opalGoodtypeConsent: { version: '2000-01-01', at: 1 } }, { opalGoodtypeHandoff: false, opalGoodtypeConsent: consent }]) {
        const off = background(stored);
        assert.equal((await off.send()).ok, false);
        assert.equal(off.downloads.length, 0);
    }
});

test('background refuses foreign senders, non-PDF, unstable URLs and malformed ids', async () => {
    const on = background({ opalGoodtypeHandoff: true, opalGoodtypeConsent: consent });
    assert.equal(await on.send(pdf, 'other-extension'), null);
    assert.equal(await on.send('https://example.com/a.pdf'), null);
    assert.equal(await on.send(`${pdf}?x=1`), null);
    assert.equal(await on.send(pdf, 'extension', 'NOT-AN-ID'), null);
    assert.equal((await on.send('https://bildungsportal.sachsen.de/opal/FolderResource/123/a.zip')).ok, false);
    assert.equal(on.downloads.length, 0);
});

test('setup and accepting the terms never touch the Goodtype switch or consent', async () => {
    const { readFile } = await import('node:fs/promises');
    for (const file of ['src/onboarding.ts', 'src/onboarding-steps.ts', 'src/features.ts', 'src/legal.ts', 'src/storage/feature-keys.ts', 'src/storage/import-validation.ts']) {
        const source = await readFile(file, 'utf8');
        assert.doesNotMatch(source, /goodtype/i, `${file} must not reference Goodtype`);
    }
});
