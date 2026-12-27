select cron.schedule('aop-court-sync-daily','30,35,40,50 13 * * *',$job$
 select net.http_post(
   url:='https://bucwzyettrqfudcmmzlt.supabase.co/functions/v1/automatic-court-sync',
   headers:=jsonb_build_object('Content-Type','application/json','x-court-sync-token',(select decrypted_secret from vault.decrypted_secrets where name='aop_court_sync_scheduler_token')),
   body:='{}'::jsonb,timeout_milliseconds:=120000
 );
$job$);