# Emails de autenticação da PeakON

A app envia dois emails de autenticação, através do Supabase:

| Email | Quando | Modelo | Assunto |
|---|---|---|---|
| Confirmação de registo (*Confirm sign up*) | Ao criar conta | `supabase/email-templates/confirm-signup.html` | Confirma o teu email na PeakON |
| Recuperação de palavra-passe (*Reset password*) | "Esqueceste a palavra-passe?" no login | `supabase/email-templates/recovery.html` | Repõe a tua palavra-passe da PeakON |

Os modelos estão em português, com o logótipo, um botão, o link por extenso como alternativa e uma nota de
segurança. Só usam a variável `{{ .ConfirmationURL }}`. Não a alteres nem lhe acrescentes variáveis.

**Os modelos ajudam, mas sozinhos não garantem a caixa de entrada.** O que mais pesa é o remetente (passo 4).
Sem domínio próprio, ficas só com os passos 1 a 3. Isso melhora o aspeto e o texto, mas não muda o remetente.

## Configuração (uma vez)

### 1. Publicar o logótipo

Faz commit e push de `public/email-logo.png` e espera pelo deploy do Netlify. Depois abre
https://peakon-app.netlify.app/email-logo.png e confirma que aparece o logótipo redondo, e não a página da app.
Faz isto **antes** do passo 2. Até ao deploy, esse endereço devolve a página da app (por causa da regra
`/* /index.html 200` em `public/_redirects`) e os emails chegam com a imagem partida.

### 2. Colar os modelos no Supabase

Na página [Email Templates](https://supabase.com/dashboard/project/dkmszwndjmachbkapnud/auth/templates) do Supabase:

1. **Confirm sign up**: escreve o assunto da tabela acima e cola o conteúdo de `confirm-signup.html` no corpo
   da mensagem (do `<!DOCTYPE html>` ao `</html>`). Guarda.
2. **Reset password**: o mesmo, com o assunto e o ficheiro `recovery.html`. Guarda.

Se o editor tiver vista visual e vista de código, cola na de código.

### 3. Nome do remetente

Authentication, Notifications, Email, SMTP Settings. Em *Sender name* põe `PeakON`.

### 4. Remetente com domínio próprio

No email de teste o remetente era `peakon.app@gmail.com`, por isso o Supabase deve estar a enviar pelo SMTP do
Gmail (confirma em SMTP Settings). Assim, o SPF, o DKIM e o DMARC pertencem ao Gmail e não a um domínio teu.
O Gmail avisou que a mensagem era "semelhante a mensagens identificadas anteriormente como spam" e não diz
porquê. O texto mudou com os modelos novos, mas o remetente continua o mesmo.

Há um caso a despistar primeiro. Se o remetente for `@gmail.com` e o envio não passar pelos servidores do Gmail, a
mensagem parece falsificada. O Google avisa que vai aplicar quarentena (DMARC) a remetentes Gmail falsificados e
que isso pode prejudicar a entrega. Para saber se é o teu caso, vê a linha do DMARC em "Mostrar original" (secção
"Testar"): `FAIL` com remetente `@gmail.com` aponta para aqui.

Para ter um remetente que não dependa do Gmail é preciso um domínio teu e um serviço de email transacional.
Exemplo com o Resend:

1. Regista um domínio (por exemplo `peakon.pt`). O `peakon-app.netlify.app` não serve, porque não controlas o DNS
   do netlify.app.
2. Cria conta no [Resend](https://resend.com). O plano gratuito dá 3.000 emails por mês, com um máximo de 100
   por dia.
3. Em *Domains*, adiciona o domínio (ou um subdomínio como `auth.peakon.pt`, que isola a reputação dos emails
   de autenticação). Copia os registos DNS que o Resend mostra (SPF e DKIM) para o DNS do domínio e espera pelo
   estado *Verified*.
4. Acrescenta um registo TXT em `_dmarc` com o valor `v=DMARC1; p=none; rua=mailto:UM-EMAIL-TEU;`. Começa em
   `p=none` e só endurece a política quando vires os emails a passar.
5. No Resend cria uma *API key* com permissão de envio.
6. No Supabase, em SMTP Settings:

| Campo | Valor |
|---|---|
| Sender email | um endereço do domínio, por exemplo `no-reply@auth.peakon.pt` |
| Sender name | `PeakON` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | a API key do Resend |

O Resend traz o rastreio de aberturas e de cliques desligado por defeito. Mantém assim: o próprio Resend avisa
que o rastreio de aberturas pode levar os filtros a tratar o email como publicidade.

Com SMTP próprio, o limite de emails por hora é configurável em Authentication, Rate Limits.

## Testar

1. Cria uma conta de teste com um endereço Gmail que nunca tenha recebido emails da PeakON.
2. Confirma que o email chega à caixa de entrada, que o logótipo aparece e que o botão funciona.
3. No Gmail, abre os três pontos, *Mostrar original*, e confirma `SPF: PASS`, `DKIM: PASS` e `DMARC: PASS`.
4. Repete com "Esqueceste a palavra-passe?".

Se um email cair em spam, abre-o e carrega em *Não é spam*. Isto ajuda a tua caixa, mas não resolve o problema
para os outros utilizadores.

## Limitações

- **Verificado**: aspeto no Chrome (640, 380 e 320 px), contraste do texto (mínimo 5,3:1), estrutura do HTML,
  ausência de palavras típicas de spam e execução dos dois modelos no motor de templates do Go 1.27.4 (o que o
  Supabase Auth usa, via `html/template`). Nesse teste os modelos compilam e executam sem erro, e o botão, o link
  de reserva e o texto do link ficam iguais ao endereço original em cinco formatos de endereço.
  **Não verificado**: Outlook, Apple Mail, app do Gmail e modo escuro. O envio real também não foi testado, porque
  não tenho acesso ao teu Supabase.
- Nenhum modelo nem domínio garante a caixa de entrada. Um domínio novo começa sem reputação. Envia com
  regularidade, porque o Supabase avisa que os serviços de envio não gostam de picos de mensagens.
- Alguns filtros de segurança de empresas abrem os links antes do utilizador e gastam o link de uso único. O
  utilizador vê "link inválido ou expirado". O Supabase descreve este caso
  [aqui](https://supabase.com/kb/troubleshooting/otp-verification-failures-token-has-expired-or-otp_expired-errors-5ee4d0).
  Corrigir exigiria uma página na app que confirme o `token_hash`. Não está feita.
- Os links apontam para `dkmszwndjmachbkapnud.supabase.co`, um domínio diferente do remetente. O Supabase
  recomenda um domínio personalizado para esses links.
- O texto "expira ao fim de 1 hora" (em `recovery.html`) acompanha a definição *Email OTP expiration*
  (Authentication, Sign In / Providers, Email). Se a alterares, ajusta o texto aqui e a mensagem em `Login.jsx`.
- Os modelos não levam o nome do utilizador, porque o Supabase aconselha a evitar dados do utilizador nos emails
  de autenticação.
- A assinatura "Até já, Equipa PeakON" dá um tom humano. O Supabase desaconselha assinaturas nestes emails, a
  não ser que sejam diferentes das de marketing (a app não envia emails de marketing). Se, depois do passo 4, os
  emails continuarem a cair em spam, retira-a primeiro.
