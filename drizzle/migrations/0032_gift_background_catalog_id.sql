DO $m$ DECLARE src text; BEGIN
 SELECT pg_get_functiondef('public.gift_background(uuid,uuid,text,uuid)'::regprocedure) INTO src;
 IF position('id=''main''' in src)=0 THEN RAISE EXCEPTION 'pattern missing'; END IF;
 EXECUTE replace(src,'id=''main''','id=''original''');
END $m$;