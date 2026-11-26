-- ============================================================
-- MARCAÇÕES EM TEMPO REAL + AVISO AO ALUNO - PeakON
-- Executa este script no Supabase SQL Editor (pode ser executado mais de uma vez).
--
-- 1) Põe a tabela bookings no Realtime, para a agenda do aluno e do PT atualizar sozinha.
-- 2) Quando o PT aprova ou rejeita um pedido, o aluno recebe uma notificação
--    (e push, se o telemóvel tiver push ativo).
-- ============================================================

-- 1) Realtime
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
                     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bookings') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  END IF;
END $$;

-- 2) Aviso ao aluno quando o pedido é decidido
CREATE OR REPLACE FUNCTION public.notify_client_booking_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
  v_ok   boolean := (NEW.status = 'approved');
BEGIN
  BEGIN
    FOR v_user IN SELECT id FROM public.users WHERE linked_client_id = NEW.client_id LOOP
      INSERT INTO public.notifications (user_id, type, title, message, data)
      VALUES (
        v_user,
        CASE WHEN v_ok THEN 'booking_confirmed' ELSE 'booking_rejected' END,
        CASE WHEN v_ok THEN 'Marcação aprovada' ELSE 'Marcação recusada' END,
        CASE WHEN v_ok THEN 'A tua sessão de ' ELSE 'O teu pedido para ' END
          || to_char(NEW.booking_date, 'DD/MM') || ' das ' || left(NEW.start_time::text, 5)
          || ' às ' || left(NEW.end_time::text, 5)
          || CASE WHEN v_ok THEN ' foi aprovada.' ELSE ' foi recusado.' END,
        jsonb_build_object(
          'booking_id', NEW.id,
          'date',       NEW.booking_date,
          'start_time', left(NEW.start_time::text, 5),
          'end_time',   left(NEW.end_time::text, 5),
          'url',        '/agenda'
        )
      );
    END LOOP;
  EXCEPTION WHEN others THEN
    -- Um aviso que falha nunca pode impedir o PT de aprovar ou recusar.
    RAISE WARNING 'notify_client_booking_decision falhou: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_client_booking_decision ON public.bookings;
CREATE TRIGGER trigger_notify_client_booking_decision
  AFTER UPDATE OF status ON public.bookings
  FOR EACH ROW
  WHEN (OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected'))
  EXECUTE FUNCTION public.notify_client_booking_decision();
