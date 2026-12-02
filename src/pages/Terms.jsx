import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const LAST_UPDATED = '27 de novembro de 2026';
const APP_NAME     = 'PeakON';
const CONTACT_EMAIL = 'peakon.app@gmail.com';

// ─── Secção reutilizável ─────────────────────────────────────
function Section({ icon, title, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="bg-surface-container-low rounded-[2rem] border border-outline-variant/10 overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-5 text-left active:bg-surface-container transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-primary text-lg">{icon}</span>
          </div>
          <h3 className="font-black text-primary text-sm uppercase tracking-widest leading-tight">{title}</h3>
        </div>
        <span className={`material-symbols-outlined text-outline transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
          expand_more
        </span>
      </button>
      {open && (
        <div className="px-5 pb-5 space-y-3 text-on-surface-variant text-sm leading-relaxed border-t border-outline-variant/10 pt-4">
          {children}
        </div>
      )}
    </div>
  );
}

function P({ children }) {
  return <p className="text-on-surface-variant text-sm leading-relaxed">{children}</p>;
}

function Li({ children }) {
  return (
    <li className="flex items-start gap-2">
      <span className="material-symbols-outlined text-primary text-sm mt-0.5 flex-shrink-0">arrow_right</span>
      <span>{children}</span>
    </li>
  );
}

// ─── Página principal ─────────────────────────────────────────
export default function Terms() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="w-12 h-12 bg-surface-container rounded-full flex items-center justify-center text-primary active:scale-90 transition-transform flex-shrink-0"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div>
          <p className="text-on-surface-variant text-sm font-black uppercase tracking-widest opacity-70">Legal</p>
          <h2 className="text-primary font-headline font-black text-3xl tracking-tighter leading-tight">
            Termos & Privacidade
          </h2>
        </div>
      </div>

      {/* Aviso de versão */}
      <div className="bg-primary/5 rounded-2xl px-4 py-3 flex items-center gap-3 border border-primary/10">
        <span className="material-symbols-outlined text-primary">info</span>
        <div>
          <p className="text-primary font-bold text-xs">Última atualização: {LAST_UPDATED}</p>
          <p className="text-on-surface-variant text-xs mt-0.5">
            Ao utilizar a app {APP_NAME} aceitas os termos aqui descritos.
          </p>
        </div>
      </div>

      {/* ── 1. Identificação ─────────────────────────────────── */}
      <Section icon="business" title="1. Identificação da Aplicação">
        <P>
          <strong className="text-primary">PeakON</strong> é uma aplicação web de gestão de treino pessoal,
          destinada a Personal Trainers (PT) e seus clientes, que permite registar sessões de treino,
          acompanhar a evolução física e gerir pacotes de aulas.
        </P>
        <P>
          Para questões legais ou de privacidade, contacta-nos através de{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary font-bold underline">{CONTACT_EMAIL}</a>.
        </P>
      </Section>

      {/* ── 2. Condições de Uso ───────────────────────────────── */}
      <Section icon="gavel" title="2. Condições de Utilização">
        <P>Ao criar uma conta na {APP_NAME}, confirmas que:</P>
        <ul className="space-y-2 mt-2">
          <Li>Tens 16 anos ou mais, ou tens autorização de um responsável legal.</Li>
          <Li>Os dados fornecidos são verdadeiros e atuais.</Li>
          <Li>Não utilizarás a app para fins ilegais ou que prejudiquem terceiros.</Li>
          <Li>Não tentarás aceder a dados de outros utilizadores sem autorização.</Li>
        </ul>
        <P>
          A {APP_NAME} reserva o direito de suspender contas que violem estes termos, sem aviso prévio.
        </P>
      </Section>

      {/* ── 3. Isenção de responsabilidade — atividade física ── */}
      <Section icon="warning" title="3. Isenção de Responsabilidade — Atividade Física">
        <div className="bg-error/5 border border-error/20 rounded-2xl p-4">
          <p className="text-error font-black text-xs uppercase tracking-widest mb-2 flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">priority_high</span>
            Aviso Importante
          </p>
          <P>
            A {APP_NAME} é uma plataforma de gestão e registo. <strong className="text-primary">Não substitui
            aconselhamento médico, fisioterapêutico ou nutricional.</strong>
          </P>
        </div>
        <P>
          A {APP_NAME} <strong className="text-primary">não se responsabiliza</strong> por quaisquer lesões,
          danos físicos, problemas de saúde ou outros prejuízos resultantes, direta ou indiretamente, da
          prática de exercício físico com base em planos ou registos feitos na plataforma.
        </P>
        <P>
          É da exclusiva responsabilidade do utilizador e do seu Personal Trainer:
        </P>
        <ul className="space-y-2">
          <Li>Avaliar a aptidão física antes de iniciar qualquer programa de treino.</Li>
          <Li>Consultar um médico em caso de condições de saúde pré-existentes.</Li>
          <Li>Ajustar a intensidade do treino de acordo com o estado de saúde.</Li>
          <Li>Parar imediatamente o exercício se sentir dores ou mal-estar.</Li>
        </ul>
        <P>
          O Personal Trainer é um profissional independente e autónomo. A {APP_NAME} não é responsável pela
          qualidade, adequação ou segurança dos planos de treino criados pelos PTs na plataforma.
        </P>
      </Section>

      {/* ── 4. Propriedade dos dados ──────────────────────────── */}
      <Section icon="database" title="4. Propriedade dos Dados">
        <P>
          Os dados introduzidos na {APP_NAME} (treinos, medidas, fotos, etc.) pertencem ao utilizador que
          os criou. A {APP_NAME} não vende nem partilha estes dados com terceiros para fins comerciais.
        </P>
        <P>
          Os dados são armazenados de forma segura na infraestrutura da{' '}
          <strong className="text-primary">Supabase</strong>, com servidores localizados na União Europeia,
          em conformidade com o RGPD.
        </P>
      </Section>

      {/* ── 5. RGPD / Privacidade ─────────────────────────────── */}
      <Section icon="shield" title="5. Proteção de Dados (RGPD)">
        <P>
          A {APP_NAME} cumpre o <strong className="text-primary">Regulamento Geral sobre a Proteção de Dados
          (RGPD — Regulamento UE 2016/679)</strong>. O Personal Trainer que gere os teus dados e a {APP_NAME}
          tratam-nos para as finalidades indicadas abaixo.
        </P>

        <p className="font-black text-primary text-xs uppercase tracking-widest mt-2">Dados que recolhemos</p>
        <ul className="space-y-2">
          <Li><strong>Conta:</strong> email, palavra-passe (guardada de forma protegida), nome, foto de perfil (opcional) e função (aluno, PT ou administrador).</Li>
          <Li><strong>Evolução física:</strong> peso, medidas corporais, composição corporal (massa gorda, massa magra, hidratação, pregas cutâneas, metabolismo) e fotos de progresso. Estes dados podem ser registados por ti ou pelo teu PT.</Li>
          <Li><strong>Questionário de saúde (opcional, só alunos):</strong> nome e idade, patologias, lesões ou dores articulares, cirurgias, medicação e para que efeito, hábito de fumar e cigarros por dia, qualidade do sono, objetivos, o que queres melhorar na vida e porquê, e grupos musculares que queres desenvolver.</Li>
          <Li><strong>Treino:</strong> sessões registadas (com os exercícios, séries, repetições ou tempo e cargas que indicares), planos atribuídos, cargas de referência e cargas atingidas em cada exercício.</Li>
          <Li><strong>Packs de aulas:</strong> saldo, renovações e histórico de movimentos.</Li>
          <Li><strong>Agenda:</strong> pedidos de marcação, horários e respetivas decisões.</Li>
          <Li><strong>Notificações:</strong> avisos enviados dentro da app (por exemplo, o teu PT é avisado quando registas um treino, peso ou foto) e, se ativares, os dados técnicos do dispositivo necessários para o push (endereço do serviço de push do teu browser, chaves de cifragem e tipo de browser).</Li>
          <Li><strong>Aceitação destes termos:</strong> a data e a versão dos Termos que aceitaste.</Li>
          <Li><strong>Segurança:</strong> registo de tentativas de início de sessão (email, endereço IP e tipo de browser) para detetar acessos suspeitos.</Li>
        </ul>

        <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4">
          <p className="text-primary font-black text-xs uppercase tracking-widest mb-2 flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">health_and_safety</span>
            Dados relacionados com a saúde
          </p>
          <P>
            Peso, medidas, composição corporal, fotos de progresso e, sobretudo, as respostas ao questionário
            de saúde (patologias, lesões, cirurgias, medicação, tabaco e sono) são dados de saúde e tratam-se
            com especial cuidado. Só os registas, ou aceitas que o teu PT os registe, para acompanhar a tua
            evolução, e podes deixar de o fazer a qualquer momento.
          </P>
          <P>
            <strong className="text-primary">O questionário de saúde é opcional.</strong> Só o guardamos se
            marcares expressamente que autorizas o tratamento dessas respostas. Podes ver, editar ou apagar as
            respostas quando quiseres (Perfil → Questionário de Saúde). Apagá-las retira a autorização, e podes
            deixar sem resposta as perguntas que não queiras responder.
          </P>
        </div>

        <p className="font-black text-primary text-xs uppercase tracking-widest mt-4">Quem pode ver os teus dados</p>
        <ul className="space-y-2">
          <Li><strong>Tu:</strong> vês todos os teus registos na Timeline, no histórico de evolução, no pack e nos planos.</Li>
          <Li><strong>O teu Personal Trainer:</strong> vê e gere os dados dos alunos que lhe estão associados, incluindo o nome e a foto da conta do aluno e as respostas ao questionário de saúde, que só deve usar para adaptar o treino. Não vê os de outros PTs.</Li>
          <Li><strong>Administração da {APP_NAME}:</strong> pode consultar dados para suporte, gestão de contas e segurança. As respostas ao questionário de saúde não ficam acessíveis ao administrador na app.</Li>
          <Li><strong>Outros alunos:</strong> não vêem os teus dados dentro da app. As fotos de progresso ficam num armazenamento privado e só abrem dentro da tua conta e da do teu PT, através de ligações temporárias (expiram em cerca de 1 hora). Se exportares um PDF com fotos, ele fica guardado no teu dispositivo e é da tua responsabilidade.</Li>
        </ul>
        <P>
          O que podes registar depende da tua função. Como aluno, registas treinos, peso e fotos. As medidas
          corporais e a composição avançada são registadas pelo teu PT.
        </P>

        <p className="font-black text-primary text-xs uppercase tracking-widest mt-4">Finalidade e fundamento do tratamento</p>
        <ul className="space-y-2">
          <Li><strong>Execução do serviço</strong> de gestão de treino, packs e agenda entre PT e aluno.</Li>
          <Li><strong>Consentimento explícito</strong> para o questionário de saúde (pedido no momento em que o preenches, com a data guardada) e para as notificações push. Podes retirá-lo quando quiseres, sem afetar o tratamento anterior.</Li>
          <Li><strong>Interesse legítimo</strong> na segurança da plataforma (registo de tentativas de acesso).</Li>
        </ul>

        <p className="font-black text-primary text-xs uppercase tracking-widest mt-4">Subcontratantes e transferências</p>
        <P>
          Os dados são alojados na <strong className="text-primary">Supabase</strong> (base de dados,
          autenticação e armazenamento de ficheiros). As notificações push passam pelo serviço de push do teu
          browser ou sistema (por exemplo Google, Apple ou Mozilla), que recebe apenas o aviso a entregar.
          Não vendemos os teus dados nem os usamos para publicidade.
        </P>

        <p className="font-black text-primary text-xs uppercase tracking-widest mt-4">Os teus direitos</p>
        <ul className="space-y-2">
          <Li><strong>Acesso:</strong> consultas os teus dados na app, a qualquer momento.</Li>
          <Li><strong>Portabilidade:</strong> podes exportar em PDF os dados do aluno, o histórico de evolução, o histórico de pack e os planos, com o botão <em>Exportar PDF</em> na Timeline (aluno) ou na ficha do aluno (PT). Se precisares dos dados noutro formato legível por máquina, pede-nos por email.</Li>
          <Li><strong>Retificação:</strong> podes corrigir dados incorretos ou incompletos, diretamente ou pedindo ao teu PT.</Li>
          <Li><strong>Eliminação:</strong> podes eliminar a tua conta em Perfil → Zona de Perigo, ou pedir-nos que o façamos ("direito ao esquecimento"). Como aluno, a conta, a ficha e todos os registos e fotos são apagados e o teu PT é avisado. Um PT com alunos com conta na app tem de nos contactar para eliminar a conta.</Li>
          <Li><strong>Oposição e limitação:</strong> podes opor-te ao tratamento ou pedir que seja limitado.</Li>
          <Li><strong>Retirar o consentimento:</strong> podes apagar as respostas do questionário de saúde no teu Perfil, desativar as notificações push no menu Notificações e pedir que deixemos de tratar outros dados de saúde, o que pode impedir o acompanhamento da tua evolução.</Li>
        </ul>

        <P>
          Para exercer qualquer destes direitos, envia um email para{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary font-bold underline">{CONTACT_EMAIL}</a>.
          Podes também apresentar queixa à CNPD (ver ponto 8).
        </P>

        <p className="font-black text-primary text-xs uppercase tracking-widest mt-4">Retenção de dados</p>
        <P>
          Os dados são mantidos enquanto a conta estiver ativa. Após eliminação da conta, os dados pessoais
          são apagados num prazo máximo de 30 dias, exceto quando exigido por obrigação legal. Se o teu PT
          eliminar a tua ficha antes de teres conta, os dados associados a essa ficha também são apagados.
          O PDF que exportares fica guardado no teu dispositivo e passa a ser da tua responsabilidade.
        </P>
      </Section>
      {/* ── 6. Cookies e rastreamento ─────────────────────────── */}
      <Section icon="cookie" title="6. Cookies e Rastreamento">
        <P>
          A {APP_NAME} utiliza apenas cookies técnicos essenciais para o funcionamento da autenticação
          (sessão de utilizador). <strong className="text-primary">Não utilizamos cookies de rastreamento,
          publicidade ou analytics de terceiros.</strong>
        </P>
      </Section>

      {/* ── 7. Alterações aos termos ──────────────────────────── */}
      <Section icon="edit_document" title="7. Alterações aos Termos">
        <P>
          A {APP_NAME} pode atualizar estes termos a qualquer momento. Alterações significativas serão
          comunicadas através da app. A continuação da utilização após notificação constitui aceitação dos
          novos termos.
        </P>
      </Section>

      {/* ── 8. Legislação aplicável ───────────────────────────── */}
      <Section icon="account_balance" title="8. Legislação Aplicável">
        <P>
          Estes termos são regidos pela lei portuguesa. Em caso de litígio, é competente o tribunal da
          comarca de Portugal. O utilizador pode ainda recorrer à{' '}
          <strong className="text-primary">CNPD — Comissão Nacional de Proteção de Dados</strong>{' '}
          (<a href="https://www.cnpd.pt" target="_blank" rel="noopener noreferrer" className="text-primary underline">www.cnpd.pt</a>)
          para apresentar queixa relativa ao tratamento dos seus dados pessoais.
        </P>
      </Section>

      {/* Contacto */}
      <div className="bg-primary rounded-[2rem] p-6 text-center">
        <span className="material-symbols-outlined text-on-primary text-3xl mb-2 block">mail</span>
        <p className="text-on-primary font-black text-sm uppercase tracking-widest mb-1">Questões ou pedidos</p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="text-on-primary/80 text-sm font-bold underline"
        >
          {CONTACT_EMAIL}
        </a>
      </div>
    </div>
  );
}
