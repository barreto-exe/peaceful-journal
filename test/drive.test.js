import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { buildMonthlyDocs, signatureOf } from '../src/data/driveExport.js';
import { createDriveClient, DriveAuthError, syncDocs, trashDocs } from '../src/data/googleDrive.js';
import { createFakeDrive } from './fakeDrive.js';

globalThis.window = new JSDOM('', { url: 'https://journal.test/' }).window;

const UID = 'user1';
const labels = {
  notice: 'Copia automática',
  untitled: 'Sin título',
  mood: 'Ánimo',
  tags: 'Etiquetas',
  moods: { good: 'Bien' },
};
const at = (y, m, d, h = 9) => new Date(y, m - 1, d, h).getTime();

const build = (tree, locale = 'es') => buildMonthlyDocs(tree, { locale, labels });
const sampleTree = () => ({
  '2026-11-30': { a: { title: 'Noviembre', body: '<p>uno</p>', createdAt: at(2026, 11, 30) } },
  '2026-12-01': {
    late: { title: 'Tarde', body: '<p>tres</p>', createdAt: at(2026, 12, 1, 20) },
    early: {
      title: 'Temprano', body: '<p>dos</p>', tags: ['#familia', 'paz'], mood: 'good', createdAt: at(2026, 12, 1, 8),
    },
  },
});

let drive;
let client;
const sync = async (tree) => syncDocs(client, { uid: UID, docs: await build(tree) });

beforeEach(() => {
  drive = createFakeDrive();
  client = createDriveClient('token', { fetchImpl: drive.fetchImpl, retryDelayMs: 0 });
});

test('groups entries by month, in order, with mood and tags', async () => {
  const docs = await build(sampleTree());
  assert.deepEqual(docs.map((d) => d.name), ['Peaceful Journal 2026-11', 'Peaceful Journal 2026-12']);
  const { html } = docs[1];
  assert.match(html, /2026-12-01 · martes, 1 de diciembre de 2026/u);
  assert.match(html, /Ánimo: Bien · Etiquetas: familia, paz/u);
  assert.ok(html.indexOf('Temprano') < html.indexOf('Tarde'));
});

test('never exports drafts, autosaves or entries that were not saved', async () => {
  const docs = await build({
    '2026-12-01': {
      saved: {
        title: 'Guardada', body: '<p>texto guardado</p>', createdAt: 1,
        draft: { title: 'SECRETO', body: '<p>SECRETO</p>' },
        autosaves: { s1: { body: '<p>SECRETO</p>' } },
      },
    },
    '2027-01-01': { onlyDraft: { title: '', body: '<p></p>', createdAt: 1, draft: { body: 'SECRETO' } } },
  });
  assert.equal(docs.length, 1);
  assert.match(docs[0].html, /texto guardado/u);
  assert.doesNotMatch(docs[0].html, /SECRETO/u);
});

test('neutralizes unsafe HTML and keeps line breaks and formatting', async () => {
  const [{ html }] = await build({
    '2026-12-01': {
      a: {
        title: '<img src=x onerror=alert(1)>',
        body: '<p>a <strong>b</strong>\nc</p><p><a href="javascript:alert(1)">x</a><img src="https://evil.test/p.png"></p>',
        tags: ['<script>'],
        createdAt: 1,
      },
    },
  });
  assert.doesNotMatch(html, /<img|<script|javascript:|evil\.test/u);
  assert.match(html, /a <strong>b<\/strong><br \/>c/u);
});

test('empty or malformed trees produce no documents', async () => {
  assert.deepEqual(await build(null), []);
  assert.deepEqual(await build({ 'not-a-date': { a: { title: 'x' } }, '2026-12-01': null }), []);
});

test('first sync creates the folder and one document per month', async () => {
  const { folderUrl } = await sync(sampleTree());
  assert.match(folderUrl, /^https:/u);
  assert.equal(drive.docs().length, 2);
  const folder = [...drive.files.values()].find((f) => f.mimeType.endsWith('.folder'));
  for (const doc of drive.docs()) {
    assert.deepEqual(doc.parents, [folder.id]);
    assert.equal(doc.mimeType, 'application/vnd.google-apps.document');
  }
});

test('syncing again without changes writes nothing', async () => {
  await sync(sampleTree());
  drive.takeWrites();
  await sync(sampleTree());
  assert.deepEqual(drive.takeWrites(), []);
});

test('editing an entry updates only its month', async () => {
  await sync(sampleTree());
  drive.takeWrites();
  const tree = sampleTree();
  tree['2026-11-30'].a.body = '<p>cambiado</p>';
  await sync(tree);
  assert.equal(drive.takeWrites().length, 1);
  assert.match(drive.docs().find((d) => d.appProperties.pjMonth === '2026-11').html, /cambiado/u);
});

test('deleting entries removes them from the copy', async () => {
  await sync(sampleTree());
  const tree = sampleTree();
  delete tree['2026-11-30'];
  delete tree['2026-12-01'].late;
  await sync(tree);
  assert.deepEqual(drive.docs().map((d) => d.appProperties.pjMonth), ['2026-12']);
  assert.doesNotMatch(drive.docs()[0].html, /Tarde/u);
});

test('duplicated months are reduced to one', async () => {
  await sync(sampleTree());
  const [doc] = drive.docs();
  drive.files.set('dup', { ...doc, id: 'dup', appProperties: { ...doc.appProperties } });
  await sync(sampleTree());
  assert.equal(drive.docs().length, 2);
  assert.equal(drive.files.get('dup').trashed, true);
});

test('two journal users sharing a Google account do not touch each other', async () => {
  await sync(sampleTree());
  await syncDocs(client, { uid: 'user2', docs: [] });
  assert.equal(drive.docs().length, 2);
});

test('trashing the copy keeps the folder', async () => {
  await sync(sampleTree());
  await trashDocs(client, UID);
  assert.equal(drive.docs().length, 0);
  assert.equal([...drive.files.values()].filter((f) => !f.trashed).length, 1);
});

test('401 asks for authorization, temporary errors are retried, others surface', async () => {
  drive.failNext(401);
  await assert.rejects(sync(sampleTree()), DriveAuthError);

  drive.failNext(503);
  drive.failNext(403, 'userRateLimitExceeded');
  await sync(sampleTree());
  assert.equal(drive.docs().length, 2);

  drive.failNext(403, 'accessNotConfigured');
  await assert.rejects(sync(sampleTree()), /fail 403/u);
});

test('the signature changes only when the content does', async () => {
  const base = await signatureOf(await build(sampleTree()));
  assert.equal(await signatureOf(await build(sampleTree())), base);
  const tree = sampleTree();
  tree['2026-12-01'].early.mood = '';
  assert.notEqual(await signatureOf(await build(tree)), base);
});
