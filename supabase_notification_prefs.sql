-- ============================================================
-- PREFERÊNCIAS DE NOTIFICAÇÕES - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- Cada utilizador escolhe que tipos de aviso quer receber (Perfil → Notificações).
-- Guarda-se só o que foi desligado: sem escolha = ligado (por defeito tudo ligado).
-- O filtro corre antes de o aviso ser criado, por isso vale para a lista de
-- Notificações e para o push, em todos os dispositivos.
-- ============================================================

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS notification_prefs jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Tipo de aviso -> chave da preferência.
-- Tipos que não constam aqui (ex.: 'test') são sempre entregues.
CREATE OR REPLACE FUNCTION public.notification_pref_key(p_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_type
    WHEN 'booking_request'   THEN 'booking_request'
    WHEN 'client_workout'    THEN 'client_workout'
    WHEN 'client_weight'     THEN 'client_weight'
    WHEN 'client_photo'      THEN 'client_photo'
    WHEN 'new_plan'          THEN 'new_plan'
    WHEN 'booking_confirmed' THEN 'booking_decision'
    WHEN 'booking_rejected'  THEN 'booking_decision'
    ELSE NULL
  END;
$$;

-- Se o destinatário desligou este tipo, a linha não chega a ser criada
-- (devolver NULL num trigger BEFORE INSERT cancela a inserção, sem erro).
CREATE OR REPLACE FUNCTION public.filter_notification_by_prefs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_key text := public.notification_pref_key(NEW.type);
  v_off boolean := false;
BEGIN
  IF v_key IS NULL THEN
    RETURN NEW;
  END IF;

  BEGIN
    SELECT (notification_prefs ->> v_key) = 'false' INTO v_off
    FROM public.users WHERE id = NEW.user_id;
  EXCEPTION WHEN others THEN
    v_off := false; -- em caso de dúvida, entrega o aviso
  END;

  IF coalesce(v_off, false) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_filter_notification_by_prefs ON public.notifications;
CREATE TRIGGER trg_filter_notification_by_prefs
  BEFORE INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.filter_notification_by_prefs();
