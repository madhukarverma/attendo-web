import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ID_NAMESPACE,
  jsonb,
  num,
  quote,
  seedId,
  smallintArray,
  textArray,
  upsert,
  uuidV5,
} from './sql.ts';

// Vectors computed independently with Python: uuid.uuid5(uuid.UUID(ID_NAMESPACE), name).
test('4.4.3 UUID v5 matches Python uuid.uuid5 for the spec namespace', () => {
  assert.equal(ID_NAMESPACE, '6f9619ff-8b86-4d11-b42d-00c04fc964ff');
  assert.equal(uuidV5('seed|institutions|nitt'), '2eea8ec7-23f8-562b-8bbc-c02c3ef90622');
  assert.equal(uuidV5('seed|courses|nitt|MCA|CA711'), '44063df8-816d-563c-950f-1fe7e579ece9');
  assert.equal(
    uuidV5('seed|calendar_events|nitt|MCA|2026-07|2026-08-15|holiday|Independence Day'),
    '0eef885c-6a5a-58b1-b46c-08a9098199e8',
  );
  assert.equal(uuidV5('Tiruchirāppalli ✓'), 'ccd42b84-8298-5947-bfe6-8990e87b9504');
});

test('4.4.3 UUID v5 matches the RFC example and rejects a bad namespace', () => {
  // RFC 9562 appendix: v5 of "www.example.com" in the DNS namespace.
  assert.equal(
    uuidV5('www.example.com', '6ba7b810-9dad-11d1-80b4-00c04fd430c8'),
    '2ed6657d-e927-568b-95e1-2665a8aea6a2',
  );
  assert.throws(() => uuidV5('x', 'not-a-uuid'), /not a UUID/);
});

test('6.9 seedId joins the table and natural key with "|"', () => {
  assert.equal(seedId('institutions', 'nitt'), uuidV5('seed|institutions|nitt'));
  assert.equal(seedId('courses', 'nitt', 'MCA', 'CA711'), '44063df8-816d-563c-950f-1fe7e579ece9');
});

test('6.9 literals quote strings safely and write null, numbers, arrays and jsonb', () => {
  assert.equal(quote("Chomsky's'; drop table x; --"), "'Chomsky''s''; drop table x; --'");
  assert.equal(quote(null), 'null');
  assert.throws(() => quote('a\u0000b'), /NUL/);
  assert.equal(num(3.5), '3.5');
  assert.equal(num(null), 'null');
  assert.throws(() => num(Number.NaN), /finite/);
  assert.equal(smallintArray([6, 7]), 'array[6, 7]::smallint[]');
  assert.equal(smallintArray([]), "'{}'::smallint[]");
  assert.equal(smallintArray(null), 'null');
  assert.equal(textArray(["it's", 'b']), "array['it''s', 'b']::text[]");
  assert.equal(textArray([]), "'{}'::text[]");
  assert.equal(jsonb([{ letter: "S'", passing: true }]), `'[{"letter":"S''","passing":true}]'::jsonb`);
});

test('6.9 upsert writes an idempotent insert on the id', () => {
  assert.equal(
    upsert('terms', ['id', 'name', 'status'], [
      ["'1'", "'A'", "'published'"],
      ["'2'", "'B'", "'draft'"],
    ]),
    [
      'insert into public.terms (id, name, status)',
      'values',
      "  ('1', 'A', 'published'),",
      "  ('2', 'B', 'draft')",
      'on conflict (id) do update set',
      '  name = excluded.name,',
      '  status = excluded.status;',
    ].join('\n'),
  );
  assert.equal(upsert('terms', ['id', 'name'], []), '');
  assert.throws(() => upsert('terms', ['name', 'id'], []), /first column/);
  assert.throws(() => upsert('terms', ['id', 'name'], [["'1'"]]), /wrong width/);
});

test('SEC-S-008 upsert refuses a table or column name that is not a plain identifier', () => {
  assert.throws(() => upsert('terms; drop table x', ['id'], []), /plain SQL identifier/);
  assert.throws(() => upsert('terms', ['id', 'name) values (1'], []), /plain SQL identifier/);
  assert.throws(() => upsert('Terms', ['id'], []), /plain SQL identifier/);
});
