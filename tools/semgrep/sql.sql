-- Semgrep test cases for sql.yml (`semgrep --test tools/semgrep`). Never applied to a database:
-- the `#` annotation lines are Semgrep's, not SQL.
create function public.bad(p_table text) returns void language plpgsql as $$
declare
  v_sql text;
begin
  # ruleid: attendo-no-execute-with-input
  execute 'delete from ' || p_table;
  # ruleid: attendo-no-execute-with-input
  execute format('delete from %s', p_table);
  # ruleid: attendo-no-execute-with-input
  execute format('delete from %1$s', p_table);
  v_sql := 'delete from ' || p_table;
  # ruleid: attendo-no-execute-with-input
  execute v_sql;
  # ruleid: attendo-no-execute-with-input
  execute v_sql using p_table;
  # ok: attendo-no-execute-with-input
  execute format('delete from %I where id = %L', p_table, 'x');
  # ok: attendo-no-execute-with-input
  execute format('delete from %1$I where id = %2$L', p_table, 'x');
  # ok: attendo-no-execute-with-input
  execute 'delete from notes where id = $1' using p_table;
end;
$$;

# ok: attendo-no-execute-with-input
create trigger t before update on public.profiles for each row execute function public.set_updated_at();
# ok: attendo-no-execute-with-input
grant execute on function public.health() to anon;
