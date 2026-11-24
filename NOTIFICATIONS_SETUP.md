# Notificações da PeakON

Há dois níveis:

- **Dentro da app** (sino, bolinha vermelha no menu, página Notificações). Funciona com a app aberta.
- **No telemóvel** (push). Funciona com a app fechada. Precisa dos passos de configuração abaixo.

## O que gera notificações

| Evento | Quem recebe | Abre |
|---|---|---|
| PT atribui um plano de treino a um aluno | o aluno | `/` |
| Aluno faz um pedido de marcação | o PT | `/agenda?tab=bookings` (separador Pedidos) |
| Botão "Enviar teste" na página Notificações | o próprio utilizador | `/notifications` |

As notificações são criadas por triggers na base de dados. O browser não consegue inserir notificações.

## Configuração (uma vez)

Ordem importa. Todos os SQL podem ser executados mais de uma vez.

### 1. Base de dados

No Supabase SQL Editor, por esta ordem:

1. `supabase_auth_logging_fix.sql`
2. `supabase_notifications_update.sql`

O primeiro fecha as vistas `auth_security_summary` e `auth_suspicious_activity` (que guardam emails e IPs) e
cria a função que regista as tentativas de login. O segundo corrige a segurança das notificações, ativa o
tempo real, cria o aviso ao PT e a tabela dos dispositivos com push.

### 2. Chaves VAPID

No teu computador, na pasta do projeto:

```
npx web-push generate-vapid-keys
```

Guarda os dois valores. **A chave privada não vai para o git nem para o chat.**

- Chave **pública**: variável `VITE_VAPID_PUBLIC_KEY` no `.env` local e no Netlify
  (Site configuration, Environment variables). Depois faz um novo deploy.
- Chave **privada**: só nos segredos da função (passo 3).

### 3. Função `send-push`

Dashboard, Edge Functions, criar função com o nome `send-push` e colar o conteúdo de
`supabase/functions/send-push/index.ts`. Ou, com a CLI: `supabase functions deploy send-push --no-verify-jwt`.

Desativa a verificação de JWT desta função (nas definições da função no painel, ou com `--no-verify-jwt`).
A função autentica o webhook pelo cabeçalho `x-webhook-secret`, e a Supabase recomenda esta combinação
para chamadas entre serviços. Se preferires deixar a verificação ligada, o webhook tem de enviar também a chave
secreta do projeto (passo 4, "Add secret key").

Em Edge Functions, Secrets, adicionar:

| Nome | Valor |
|---|---|
| `VAPID_PUBLIC_KEY` | a chave pública do passo 2 |
| `VAPID_PRIVATE_KEY` | a chave privada do passo 2 |
| `PUSH_WEBHOOK_SECRET` | um texto aleatório longo (inventa um; é preciso no passo 4) |
| `VAPID_SUBJECT` | opcional. Por defeito `mailto:peakon.app@gmail.com` |

A função aceita a chave de serviço antiga (`SUPABASE_SERVICE_ROLE_KEY`) e a nova (`SUPABASE_SECRET_KEYS`).
Ambas já existem por defeito nas Edge Functions.

### 4. Webhook da base de dados

Dashboard, Integrations, Database Webhooks, criar:

- Nome: `push_on_notification`
- Tabela: `public.notifications`, evento **Insert**
- Tipo: **Supabase Edge Functions**, função `send-push`
- Em HTTP Headers, acrescentar um cabeçalho novo: nome `x-webhook-secret`, valor igual a `PUSH_WEBHOOK_SECRET`.

O cabeçalho `x-webhook-secret` é o que autentica o pedido: a função recusa (401) tudo o que não o traga certo.

### 5. Em cada telemóvel

Página Notificações, "Ativar neste dispositivo". Depois "Enviar teste": deve chegar uma notificação em poucos
segundos, mesmo com a app fechada.

**iPhone:** só funciona com a app instalada. No Safari: Partilhar, "Adicionar ao ecrã principal", e abrir a
partir desse ícone. A app avisa disto na própria página.

## Como funciona o push

```
trigger cria linha em notifications
  -> webhook chama a função send-push (com x-webhook-secret)
  -> a função lê os dispositivos do utilizador (push_subscriptions) e envia o push cifrado
  -> o service worker (public/sw.js) mostra a notificação; clicar abre o destino
```

- Os dispositivos ficam na tabela `push_subscriptions`, sem acesso direto do browser (guarda chaves de cifra).
  O browser usa as funções `register_push_subscription` e `unregister_push_subscription`.
- Ao fazer logout o dispositivo sai da conta. Ao entrar com outra conta no mesmo telemóvel, passa para ela.
- Dispositivos que já não existem (resposta 404/410 do serviço de push) são apagados automaticamente.

## Se não chegar

1. Página Notificações mostra o cartão? Se não aparece, falta `VITE_VAPID_PUBLIC_KEY` no deploy.
2. "Enviar teste" aparece na lista da app mas não chega ao telemóvel: ver Edge Functions, `send-push`, Logs.
   - `401 Invalid JWT` e a função nem chega a correr: a verificação de JWT está ligada. Ver passo 3.
   - `401 não autorizado` nos logs da função: o `x-webhook-secret` do webhook não é igual a `PUSH_WEBHOOK_SECRET`.
   - `função mal configurada`: faltam segredos. A mensagem nos logs diz quais.
3. Webhooks: o histórico de pedidos está em `net._http_response` (SQL Editor).
4. Tabela `push_subscriptions` (SQL Editor) deve ter uma linha por dispositivo ativo.

## Limpeza de notificações antigas

Não há tarefa automática (decisão tomada). Para limpar à mão, no SQL Editor:
`SELECT cleanup_old_notifications();` (apaga as de mais de 30 dias).
