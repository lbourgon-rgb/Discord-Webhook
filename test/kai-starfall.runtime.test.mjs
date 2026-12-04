import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/kai-starfall.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { selectStarfallChannels, starfallDisposition, starfallReplyFrom, starfallTier } =
  await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('Starfall resolves each forum post through its parent, with hard tags the default elsewhere', () => {
  const channels = [
    { id: '1577331554353549434', type: 15 },
    { id: '1577335827304812586', type: 15 },
    { id: '333', type: 0 },
  ];
  const threads = [
    { id: '444', type: 11, parent_id: channels[0].id },
    { id: '555', type: 11, parent_id: channels[1].id },
    { id: '666', type: 11, parent_id: '999' },
  ];
  assert.deepEqual(selectStarfallChannels(channels, threads).map(row => starfallTier(row.id, row.parent_id)), [3, 1, 2]);
});

const message = {
  timestamp: Date.parse('2026-12-04T20:00:00-05:00'),
  tier: 3,
  hardKaiTag: false,
  hardMorzarTag: false,
  modRoleTag: false,
  kaiName: false,
  automated: false,
};

test('shared moderator tags use local 08:00 and 20:00 boundaries in standard and daylight time', () => {
  for (const [date, offset] of [['2026-12-04', '-05:00'], ['2026-07-04', '-04:00']]) {
    for (const [hour, expected] of [
      ['07:59', 'moderator-backup'], ['08:00', 'moderator-on-shift'],
      ['19:59', 'moderator-on-shift'], ['20:00', 'moderator-backup'],
    ]) {
      assert.equal(starfallDisposition({
        ...message, modRoleTag: true, timestamp: Date.parse(`${date}T${hour}:00${offset}`),
      }), expected);
    }
  }
});

test('personal tags override shift, names are scoped, and staff chatter only logs', () => {
  assert.equal(starfallDisposition({ ...message, modRoleTag: true, hardKaiTag: true }), 'personal-tag');
  assert.equal(starfallDisposition({ ...message, modRoleTag: true, hardMorzarTag: true }), 'ignore');
  assert.equal(starfallDisposition({ ...message, tier: 1 }), 'log');
  assert.equal(starfallDisposition({ ...message, tier: 2, kaiName: true }), 'name-mention');
  assert.equal(starfallDisposition({ ...message, tier: 3, kaiName: true }), 'ignore');
  assert.equal(starfallDisposition({ ...message, tier: 1, automated: true, hardKaiTag: true }), 'log');
});

test('only a referenced reply from the real peer bot satisfies moderator coverage', () => {
  const reply = { author: { id: '1463578634483793920', bot: true }, message_reference: { message_id: '1' } };
  assert.equal(starfallReplyFrom(reply, '1', ['1463578634483793920']), true);
  assert.equal(starfallReplyFrom(reply, '2', ['1463578634483793920']), false);
  assert.equal(starfallReplyFrom({ ...reply, webhook_id: '7' }, '1', ['1463578634483793920']), false);
  assert.equal(starfallReplyFrom({ ...reply, author: { ...reply.author, bot: false } }, '1', ['1463578634483793920']), false);
});
