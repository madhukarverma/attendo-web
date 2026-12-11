// Semgrep test cases for sql.yml (`semgrep --test tools/semgrep`). Not compiled or linted.
declare const db: {
  query: (sql: string) => unknown;
  from: (t: string) => { select: (c: string) => unknown };
};
declare const userId: string;
declare const table: string;

// ruleid: attendo-no-string-built-sql
db.query(`select * from profiles where id = '${userId}'`);

// ruleid: attendo-no-string-built-sql
db.query(`DELETE FROM subjects WHERE id = ${userId}`);

// ruleid: attendo-no-string-built-sql
db.query('update ' + table + ' set name = 1');

// ruleid: attendo-no-string-built-sql
db.query("insert into notes (body) values ('" + userId + "')");

// ok: attendo-no-string-built-sql
db.from('profiles').select('id, display_name');

// ok: attendo-no-string-built-sql
const message = `Selected ${userId} subjects`;

// ok: attendo-no-string-built-sql
db.query('select 1');
