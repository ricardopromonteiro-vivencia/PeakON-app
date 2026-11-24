-- ============================================================
-- NOTIFICAÇÕES: segurança, tempo real, aviso ao PT e push no telemóvel
-- Executa no Supabase SQL Editor, depois de supabase_notifications_schema.sql.
-- Pode ser executado mais de uma vez.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Segurança da tabela notifications
-- ------------------------------------------------------------
-- A policy "System can insert notifications" (WITH CHECK (true)) deixava qualquer
-- utilizador criar notificações para outros. Os triggers abaixo são SECURITY DEFINER
-- e inserem sem precisar dela.
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;

-- Não havia policy de DELETE: o "x" da app parecia apagar mas a linha ficava na base de dados.
DROP POLICY IF EXISTS "Users can delete own notifications" ON public.notifications;
CREATE POLICY "Users can delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);

-- Estas funções são SECURITY DEFINER e podiam ser chamadas por qualquer utilizador
-- (marcar como lidas as notificações de outros, apagar notificações antigas).
-- A app não as usa. Ficam disponíveis apenas para uso manual no SQL Editor.
DO $$
BEGIN
  IF to_regprocedure('public.mark_all_notifications_read(uuid)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.mark_all_notifications_read(uuid) FROM PUBLIC, anon, authenticated;
  END IF;
  IF to_regprocedure('public.cleanup_old_notifications()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.cleanup_old_notifications() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 2) Tempo real
-- ------------------------------------------------------------
-- Sem isto a tabela não emite eventos e a bolinha só atualiza ao recarregar a página.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
                     WHERE pubname = 'supabase_realtime'
                       AND schemaname = 'public' AND tablename = 'notifications') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 3) Novo plano de treino -> aluno (mesma regra de antes, mais robusta)
-- ------------------------------------------------------------
-- Mudanças: search_path fixo, data.url para a app e para o push saberem onde abrir,
-- e uma falha ao notificar nunca impede o PT de atribuir o plano.
CREATE OR REPLACE FUNCTION public.notify_new_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  client_user_id uuid;
  plan_name      text;
BEGIN
  BEGIN
    SELECT u.id INTO client_user_id
    FROM public.clients c
    JOIN public.users u ON u.linked_client_id = c.id
    WHERE c.id = NEW.client_id
    LIMIT 1;

    SELECT name INTO plan_name
    FROM public.workout_plans
    WHERE id = NEW.plan_id
    LIMIT 1;

    IF client_user_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, title, message, data)
      VALUES (
        client_user_id,
        'new_plan',
        '🏋️ Novo Plano de Treino!',
        'O teu Personal Trainer atribuiu-te um novo plano de treino'
          || CASE WHEN plan_name IS NOT NULL THEN ': ' || plan_name ELSE '' END
          || '. Vê os detalhes e começa já!',
        jsonb_build_object(
          'plan_id',     NEW.plan_id,
          'client_id',   NEW.client_id,
          'label',       NEW.label,
          'assigned_by', NEW.assigned_by,
          'url',         '/'
        )
      );
    END IF;
  EXCEPTION WHEN others THEN
    RAISE WARNING 'notify_new_plan falhou: %', SQLERRM;
  END;

  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 4) Pedido de marcação de um aluno -> aviso ao PT
-- ------------------------------------------------------------
-- Só pedidos feitos pelo aluno (pendentes). Marcações criadas pelo próprio PT não geram aviso.
-- (Coluna criada por supabase_agenda_update.sql; repetida aqui para o trigger não depender da ordem.)
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS booked_by_pt boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.notify_pt_booking_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
BEGIN
  BEGIN
    SELECT name INTO v_name FROM public.clients WHERE id = NEW.client_id;

    INSERT INTO public.notifications (user_id, type, title, message, data)
    VALUES (
      NEW.pt_id,
      'booking_request',
      'Novo pedido de marcação',
      coalesce(v_name, 'Um aluno') || ' pediu uma sessão a ' || to_char(NEW.booking_date, 'DD/MM')
        || ' das ' || left(NEW.start_time::text, 5) || ' às ' || left(NEW.end_time::text, 5) || '.',
      jsonb_build_object(
        'booking_id', NEW.id,
        'client_id',  NEW.client_id,
        'date',       NEW.booking_date,
        'start_time', left(NEW.start_time::text, 5),
        'end_time',   left(NEW.end_time::text, 5),
        'url',        '/agenda?tab=bookings'
      )
    );
  EXCEPTION WHEN others THEN
    -- Um aviso que falha nunca pode impedir o aluno de fazer o pedido.
    RAISE WARNING 'notify_pt_booking_request falhou: %', SQLERRM;
  END;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_pt_booking_request ON public.bookings;
CREATE TRIGGER trigger_notify_pt_booking_request
  AFTER INSERT ON public.bookings
  FOR EACH ROW
  WHEN (NEW.status = 'pending' AND NEW.booked_by_pt IS NOT TRUE)
  EXECUTE FUNCTION public.notify_pt_booking_request();

-- ------------------------------------------------------------
-- 5) Push no telemóvel: dispositivos subscritos
-- ------------------------------------------------------------
-- O browser nunca lê nem escreve nesta tabela diretamente (guarda chaves de cifra).
-- Escreve através das duas funções abaixo; a Edge Function lê com a service role.
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint   text NOT NULL UNIQUE,
  p256dh     text NOT NULL,
  auth_key   text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON public.push_subscriptions(user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;  -- sem policies: nenhum acesso direto
REVOKE ALL ON public.push_subscriptions FROM PUBLIC, anon, authenticated;

-- Regista (ou transfere para o utilizador atual) a subscrição deste dispositivo.
-- Transferir é necessário quando duas contas usam o mesmo telemóvel.
CREATE OR REPLACE FUNCTION public.register_push_subscription(
  p_endpoint   text,
  p_p256dh     text,
  p_auth       text,
  p_user_agent text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE = '28000';
  END IF;

  -- Endpoints de serviços de push são sempre https com nome DNS (nunca IP nem localhost).
  IF p_endpoint IS NULL
     OR length(p_endpoint) > 2048
     OR p_endpoint !~* '^https://[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:[0-9]{1,5})?/'
     OR coalesce(p_p256dh, '') = '' OR length(p_p256dh) > 200
     OR coalesce(p_auth, '')   = '' OR length(p_auth)   > 100 THEN
    RAISE EXCEPTION 'Subscrição de push inválida' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth_key, user_agent)
  VALUES (v_uid, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  ON CONFLICT (endpoint) DO UPDATE
    SET user_id    = EXCLUDED.user_id,
        p256dh     = EXCLUDED.p256dh,
        auth_key   = EXCLUDED.auth_key,
        user_agent = EXCLUDED.user_agent,
        updated_at = now();

  -- No máximo 10 dispositivos por utilizador (mantém os mais recentes).
  DELETE FROM public.push_subscriptions
  WHERE user_id = v_uid
    AND id NOT IN (
      SELECT id FROM public.push_subscriptions
      WHERE user_id = v_uid
      ORDER BY updated_at DESC
      LIMIT 10
    );
END;
$$;

-- Remove a subscrição deste dispositivo (logout ou desativar notificações).
CREATE OR REPLACE FUNCTION public.unregister_push_subscription(p_endpoint text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.push_subscriptions
  WHERE endpoint = p_endpoint AND user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.register_push_subscription(text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unregister_push_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_subscription(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unregister_push_subscription(text) TO authenticated;

COMMENT ON TABLE public.push_subscriptions IS
  'Dispositivos com push ativo. Acesso apenas via register/unregister_push_subscription e service role.';

-- ------------------------------------------------------------
-- 6) Notificação de teste (botão "Enviar teste" na página de notificações)
-- ------------------------------------------------------------
-- Cria uma notificação para o próprio utilizador. Serve para confirmar, a partir do
-- telemóvel, que a cadeia toda funciona (base de dados -> webhook -> função -> push).
CREATE OR REPLACE FUNCTION public.send_test_notification()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE = '28000';
  END IF;

  IF (SELECT count(*) FROM public.notifications
      WHERE user_id = v_uid AND type = 'test' AND created_at > now() - interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'Demasiados testes seguidos. Tenta daqui a pouco.' USING ERRCODE = '54000';
  END IF;

  INSERT INTO public.notifications (user_id, type, title, message, data)
  VALUES (
    v_uid, 'test', 'Notificação de teste',
    'Se estás a ver isto no telemóvel, as notificações estão a funcionar.',
    jsonb_build_object('url', '/notifications')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.send_test_notification() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_test_notification() TO authenticated;

-- Verificação
SELECT policyname, cmd FROM pg_policies WHERE tablename = 'notifications' ORDER BY cmd, policyname;
