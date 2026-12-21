import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import Database from 'better-sqlite3';
import { NextResponse } from 'next/server';
import ts from 'typescript';
import { isManagerUser } from '../src/lib/permissions';

const admin = { id: 8, username: '晏术贤', role: 'admin' };
const tester = { id: 2, username: 'tester', role: 'user' };

function fixture() {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE users (id INTEGER, username TEXT);
    CREATE TABLE projects (id INTEGER, name TEXT, sort_order INTEGER, publish_status TEXT, is_archived INTEGER);
    CREATE TABLE modules (id INTEGER PRIMARY KEY, project_id INTEGER, name TEXT, sort_order INTEGER);
    CREATE TABLE cases (id INTEGER PRIMARY KEY, module_id INTEGER, case_name TEXT, case_no TEXT,
      test_result TEXT, sort_order INTEGER, test_log TEXT);
    CREATE TABLE assignments (level TEXT, target_id INTEGER, user_id INTEGER);
    INSERT INTO users VALUES (2, 'tester');
    INSERT INTO projects VALUES (1, 'draft', 1, 'draft', 0), (2, 'active', 2, 'published', 0),
      (3, 'archive', 3, 'archived', 1);
    INSERT INTO modules VALUES (1, 1, 'old empty', 1), (2, 2, 'history', 1),
      (3, 2, 'empty', 2), (4, 3, 'archived empty', 1);
    INSERT INTO cases VALUES (1, 2, 'old', 'TC1', 'Fail', 1, '<p>history</p>');
    INSERT INTO assignments VALUES ('project', 2, 2);
  `);

  // Execute the actual handlers with isolated authentication and storage.
  function route(path: string, user = admin) {
    const code = ts.transpileModule(readFileSync(`src/app/api/${path}/route.ts`, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    const exports: Record<string, (request: Request) => Promise<Response>> = {};
    runInNewContext(code, {
      exports, console, URL,
      require(name: string) {
        if (name === 'next/server') return { NextResponse };
        if (name === '@/lib/db') return { getDb: () => db };
        if (name === '@/lib/auth') return { getCurrentUser: async () => user, isManagerUser };
        if (name === '@/lib/jira-links') return {};
        throw new Error(name);
      },
    });
    return exports;
  }

  return {
    db,
    async tree(query: string, user = admin) {
      const res = await route('tree', user).GET(new Request('http://localhost/api/tree?' + query));
      assert.equal(res.status, 200);
      return (await res.json()).tree;
    },
    post(path: string, body: object, user = admin) {
      return route(path, user).POST(new Request('http://localhost/api/' + path, {
        method: 'POST', body: JSON.stringify(body),
      }));
    },
  };
}

test('admin can reopen old and new empty modules and add the first case', async () => {
  const { post, tree } = fixture();
  const created = await post('modules', { projectId: 1, name: 'new' });
  assert.equal(created.status, 200);
  const { id } = await created.json();
  const children = (await tree('archive=draft'))[0].children;
  assert.equal(children[0].type, 'project-space');
  assert.equal(children[1].name, 'old empty');
  assert.equal(children[2].dbId, id);
  assert.deepEqual(children[2].children, []);
  assert.equal((await post('cases', { moduleId: id, caseNo: 'TC2' })).status, 200);
  assert.equal((await tree('archive=all'))[0].children[2].children[0].caseNo, 'TC2');
});

test('preserve legacy managers, tester filtering, history and archive visibility', async () => {
  const { db, tree, post } = fixture();
  const before = db.serialize();
  for (const username of ['张宇慧', '刘济聪']) {
    const active = await tree('archive=active', { ...tester, username });
    assert.equal(active[0].children[2].name, 'empty');
  }
  const filtered = await tree('archive=all&testerId=2');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].children.length, 2);
  const previous = filtered[0].children[1].children[0];
  assert.equal(previous.testerName, 'tester');
  assert.equal(previous.testResult, 'Fail');
  assert.deepEqual(await tree('archive=all&testerId=8'), []);
  assert.equal((await tree('archive=archived'))[0].children.length, 1);
  assert.equal((await tree('archive=active', tester))[0].children.length, 2);
  assert.equal((await tree('archive=draft', tester))[0].dbId, 2);
  assert.equal((await post('modules', { projectId: 1, name: 'denied' }, tester)).status, 403);
  assert.equal(isManagerUser({ ...admin, role: 'user' }), false);
  assert.deepEqual(db.serialize(), before);
});
