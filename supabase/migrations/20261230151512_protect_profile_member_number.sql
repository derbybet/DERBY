-- Keep generated member numbers immutable for regular users.
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF (
    OLD.role IS DISTINCT FROM NEW.role
    OR OLD.member_number IS DISTINCT FROM NEW.member_number
  ) AND COALESCE(public.current_user_role(), '') <> 'super_admin' THEN
    RAISE EXCEPTION 'Changing account role or member number is not allowed';
  END IF;
  RETURN NEW;
END;
$function$;
