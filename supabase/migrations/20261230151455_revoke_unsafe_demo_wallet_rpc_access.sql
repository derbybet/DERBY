-- Keep legacy wallet mutation RPCs inaccessible to regular signed-in users.
-- The active wallet flows use admin-approved wallet requests and server-side settlement.
REVOKE EXECUTE ON FUNCTION public.demo_wallet_settle_bet(text, bigint) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.demo_wallet_transaction(text, bigint) FROM authenticated;
