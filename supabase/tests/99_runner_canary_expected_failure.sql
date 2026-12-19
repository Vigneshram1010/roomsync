-- Intentionally fails. Use once to prove the remote SQL runner executes DO blocks
-- and propagates errors instead of returning only the final SELECT result.
do $$ begin
  raise exception 'ROOMSYNC_EXPECTED_TEST_RUNNER_FAILURE';
end $$;
select 'CANARY DID NOT EXECUTE CORRECTLY' as verification;
