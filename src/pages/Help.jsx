import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const CONTACT_EMAIL = 'peakon.app@gmail.com';
const APP_URL       = 'https://peakon-app.netlify.app';

// ─── Botão de instalação PWA ──────────────────────────────────
function InstallCard() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled]           = useState(false);
  const [installing, setInstalling]         = useState(false);

  useEffect(() => {
    // Captura o evento beforeinstallprompt (Chrome/Android)
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);

    // Detecta se já está instalado como PWA
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setInstalled(true);
    }

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setDeferredPrompt(null);
    setInstalling(false);
  };

  const canInstall = !!deferredPrompt && !installed;

  return (
    <div className={`rounded-[2rem] p-6 text-center flex flex-col items-center gap-4 border-2 ${
      installed
        ? 'bg-[#1a7f64]/10 border-[#1a7f64]/30'
        : canInstall
          ? 'bg-primary border-primary shadow-lg shadow-primary/20'
          : 'bg-surface-container-low border-outline-variant/20'
    }`}>
      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
        installed ? 'bg-[#1a7f64]/20' : canInstall ? 'bg-on-primary/10' : 'bg-primary/10'
      }`}>
        <span className={`material-symbols-outlined text-3xl ${
          installed ? 'text-[#1a7f64]' : canInstall ? 'text-on-primary' : 'text-primary'
        }`}>
          {installed ? 'check_circle' : 'install_mobile'}
        </span>
      </div>

      <div>
        <h3 className={`text-lg font-black font-headline tracking-tighter ${
          canInstall ? 'text-on-primary' : 'text-primary'
        }`}>
          {installed ? 'App Instalada!' : 'Instalar Aplicação'}
        </h3>
        <p className={`text-sm mt-1 leading-relaxed ${
          canInstall ? 'text-on-primary/80' : 'text-on-surface-variant'
        }`}>
          {installed
            ? 'A PeakON já está instalada no teu dispositivo.'
            : 'Instala a app no teu telemóvel para um acesso mais rápido.'}
        </p>
      </div>

      {canInstall && (
        <button
          onClick={handleInstall}
          disabled={installing}
          className="w-full bg-on-primary text-primary rounded-2xl py-3 font-black text-sm uppercase tracking-widest active:scale-95 transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-md"
        >
          <span className="material-symbols-outlined text-xl">download</span>
          {installing ? 'A instalar...' : 'Instalar Agora'}
        </button>
      )}

      {!canInstall && !installed && (
        <p className="text-on-surface-variant/60 text-xs text-center leading-relaxed">
          Já podes instalar através do menu do teu navegador (Chrome/Safari).
          Vê as instruções abaixo para o teu dispositivo.
        </p>
      )}
    </div>
  );
}

// ─── Secção expansível ────────────────────────────────────────
function Section({ icon, title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-surface-container-low rounded-[2rem] border border-outline-variant/10 overflow-hidden">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-5 text-left active:bg-surface-container transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-primary text-lg">{icon}</span>
          </div>
          <h3 className="font-black text-primary text-sm uppercase tracking-widest">{title}</h3>
        </div>
        <span className={`material-symbols-outlined text-outline transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>expand_more</span>
      </button>
      {open && (
        <div className="px-5 pb-5 pt-2 border-t border-outline-variant/10 space-y-3 text-on-surface-variant text-sm leading-relaxed">
          {children}
        </div>
      )}
    </div>
  );
}

function Step({ n, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-6 h-6 rounded-full bg-primary text-on-primary font-black text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{n}</span>
      <span>{children}</span>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────
export default function Help() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)}
          className="w-12 h-12 bg-surface-container rounded-full flex items-center justify-center text-primary active:scale-90 transition-transform flex-shrink-0">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div>
          <p className="text-on-surface-variant text-sm font-black uppercase tracking-widest opacity-70">Suporte</p>
          <h2 className="text-primary font-headline font-black text-3xl tracking-tighter leading-tight">Ajuda &amp; Suporte</h2>
        </div>
      </div>

      <p className="text-on-surface-variant text-sm">Tudo o que precisas de saber sobre a aplicação PeakON.</p>

      {/* 3 cards principais */}
      <div className="space-y-4">
        {/* Apoio ao utilizador */}
        <div className="bg-surface-container-low rounded-[2rem] p-6 border border-outline-variant/10 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <span className="material-symbols-outlined text-primary text-3xl">mail</span>
          </div>
          <div>
            <h3 className="text-lg font-black text-primary font-headline tracking-tighter">Apoio ao Utilizador</h3>
            <p className="text-on-surface-variant text-sm mt-1">
              Tens alguma dúvida ou encontraste um problema? Envia-nos um email:
            </p>
          </div>
          <a href={`mailto:${CONTACT_EMAIL}`}
            className="bg-primary/10 text-primary font-black text-sm px-5 py-2.5 rounded-2xl hover:bg-primary/20 transition-colors active:scale-95">
            {CONTACT_EMAIL}
          </a>
        </div>

        {/* Instalar app — card de destaque com botão automático */}
        <InstallCard />

        {/* Como instalar no telemóvel */}
        <div className="bg-surface-container-low rounded-[2rem] p-6 border border-outline-variant/10 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-primary text-3xl">smartphone</span>
            </div>
            <h3 className="text-lg font-black text-primary font-headline tracking-tighter">Como Instalar no Telemóvel</h3>
          </div>

          {/* Android */}
          <div>
            <p className="font-black text-primary text-xs uppercase tracking-widest mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">android</span>
              Android (Chrome)
            </p>
            <div className="space-y-2">
              <Step n="1">Abre o <strong>Chrome</strong> e acede ao site <span className="text-primary font-bold">{APP_URL}</span></Step>
              <Step n="2">Clica nos <strong>3 pontos verticais</strong> no topo direito.</Step>
              <Step n="3">Seleciona <strong>"Instalar aplicação"</strong> ou <strong>"Adicionar ao ecrã principal"</strong>.</Step>
              <Step n="4">Confirma a instalação. A app aparece no teu ecrã como qualquer outra aplicação.</Step>
            </div>
          </div>

          <div className="h-px bg-outline-variant/20" />

          {/* iPhone */}
          <div>
            <p className="font-black text-primary text-xs uppercase tracking-widest mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">phone_iphone</span>
              iPhone / iOS (Safari)
            </p>
            <div className="space-y-2">
              <Step n="1">Abre o <strong>Safari</strong> e acede ao site <span className="text-primary font-bold">{APP_URL}</span></Step>
              <Step n="2">Clica no botão de <strong>Partilha</strong> (ícone com seta para cima, na barra inferior).</Step>
              <Step n="3">Desliza para baixo e clica em <strong>"Adicionar ao Ecrã Principal"</strong>.</Step>
              <Step n="4">Confirma o nome e clica em <strong>"Adicionar"</strong>. A app fica no teu ecrã inicial.</Step>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="space-y-3">
        <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-60">Perguntas Frequentes</p>

        <Section icon="lock_reset" title="Esqueci a minha palavra-passe">
          <p>Na página de login, clica em <strong className="text-primary">"Esqueceste a palavra-passe?"</strong> e insere o teu email. Receberás um link para criar uma nova palavra-passe.</p>
          <p>Se não receberes o email, verifica a pasta de spam ou contacta-nos em <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary font-bold">{CONTACT_EMAIL}</a>.</p>
        </Section>

        <Section icon="history" title="O que posso fazer na Timeline (aluno)">
          <p>A <strong className="text-primary">Timeline</strong> é a tua página inicial. Mostra por ordem cronológica os treinos, pesos, fotos, medidas e planos que ficaram registados.</p>
          <p>Podes registar tu próprio:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-primary">Treino:</strong> escolhe um dos teus planos e indica séries, repetições (ou tempo) e carga de cada exercício, ou faz um treino livre só com título e notas.</li>
            <li><strong className="text-primary">Peso:</strong> com notas opcionais.</li>
            <li><strong className="text-primary">Foto de evolução:</strong> da galeria ou da câmara.</li>
          </ul>
          <p>O teu PT recebe um aviso sempre que registas um treino, peso ou foto. As <strong className="text-primary">medidas corporais</strong> e a <strong className="text-primary">composição avançada</strong> são registadas só pelo teu PT. Tu consegues vê-las no histórico.</p>
        </Section>

        <Section icon="health_and_safety" title="Questionário de saúde (aluno)">
          <p>Depois de criares a conta e aceitares os Termos, aparece um <strong className="text-primary">questionário de saúde</strong> (patologias, lesões, cirurgias, medicação, tabaco, sono, objetivos e motivações). É <strong className="text-primary">opcional</strong>: podes saltar e responder só ao que quiseres.</p>
          <p>Para ver, editar ou apagar as respostas, vai a <strong className="text-primary">Perfil → Questionário de Saúde</strong>. Só tu e o teu PT as vêem. O teu PT consulta-as no separador <strong className="text-primary">Saúde</strong> da tua ficha.</p>
        </Section>

        <Section icon="trending_up" title="Onde vejo o histórico de evolução">
          <p>Na Timeline, toca em <strong className="text-primary">"Ver Histórico Completo"</strong>. Tens três separadores: Peso (com gráfico de evolução), Medidas e Composição, com a diferença face ao registo anterior.</p>
          <p>O PT vê o mesmo histórico na ficha de cada aluno e também pode registar peso, medidas, composição, fotos e treinos por ti.</p>
        </Section>

        <Section icon="folder_managed" title="Organizar a lista de alunos (PT)">
          <p>No <strong className="text-primary">Dashboard</strong> podes pesquisar um aluno pelo nome ou objetivo, e escolher entre a vista confortável e a <strong className="text-primary">vista compacta</strong>, que mostra mais alunos no ecrã. A escolha fica guardada neste dispositivo.</p>
          <p>Com o botão das pastas crias <strong className="text-primary">grupos</strong> com o nome que quiseres (por exemplo "Manhã" ou "Online"). Depois filtras a lista por grupo. Para pôr vários alunos em grupos de uma só vez, toca em <strong className="text-primary">Organizar</strong> e escolhe o grupo de cada aluno. Também podes mudar o grupo na ficha do aluno (definições). Apagar um grupo não apaga alunos: ficam sem grupo.</p>
          <p>A foto de perfil do aluno aparece na lista, na ficha e na agenda. Se o aluno usa na conta um nome diferente do da ficha, vês o nome da conta por baixo e podes escolher usá-lo nas definições do aluno. O nome da ficha é o que o PT define.</p>
        </Section>

        <Section icon="event_repeat" title="Lembretes de avaliação física">
          <p><strong className="text-primary">PT:</strong> na ficha de cada aluno, toca em <strong className="text-primary">Programar lembrete</strong>, escolhe a frequência (semanal, de 2 em 2 semanas, mensal, ou outra) e a data da próxima avaliação. Cada aluno tem a sua frequência.</p>
          <p>Depois de fazeres a avaliação, toca em <strong className="text-primary">Avaliação realizada</strong>. A app calcula a data seguinte mantendo o ritmo (se estiver muito atrasada, conta a partir de hoje). O botão de editar permite mudar a frequência ou a data, e remover o lembrete.</p>
          <p>As avaliações em atraso ou dos próximos 7 dias aparecem no topo do <strong className="text-primary">Dashboard</strong>. No dia da avaliação recebes uma notificação (e push, se estiver ativo). Podes desligá-la em Perfil → Notificações.</p>
          <p><strong className="text-primary">Aluno:</strong> vês o lembrete no topo da Timeline, com a data, o estado (hoje, em atraso...) e as indicações do teu PT. Também recebes uma notificação no dia.</p>
        </Section>

        <Section icon="picture_as_pdf" title="Como exporto os meus dados em PDF">
          <p>Na Timeline (aluno) ou na ficha do aluno (PT), toca em <strong className="text-primary">"Exportar PDF"</strong>. O ficheiro é descarregado para o teu dispositivo.</p>
          <p>O PDF inclui os dados do aluno, o histórico de evolução (peso, medidas e composição), o pack ativo com todos os movimentos e os planos de treino com os pesos atingidos. As fotos só entram se marcares <strong className="text-primary">"Incluir fotos (antes e depois)"</strong>: vão a primeira e a mais recente. Se incluíres fotos, guarda o ficheiro com cuidado.</p>
        </Section>

        <Section icon="confirmation_number" title="Como funcionam os packs de aulas">
          <p>O teu PT cria um pack com um número de aulas definido. Cada vez que realizas uma sessão, o PT desconta uma aula do teu saldo.</p>
          <p>O saldo, o plano e o histórico de movimentos estão na página <strong className="text-primary">Pack</strong> (barra inferior).</p>
          <p>Se o pack estiver com renovação automática (semanal ou mensal), as aulas que sobrarem acumulam para o ciclo seguinte.</p>
        </Section>

        <Section icon="calendar_month" title="Como peço uma sessão na Agenda (aluno)">
          <p>Na <strong className="text-primary">Agenda</strong>, escolhe um horário livre e envia o pedido. O PT recebe um aviso e aprova ou recusa. Quando decidir, recebes uma notificação com o resultado.</p>
        </Section>

        <Section icon="notifications_off" title="Não estou a receber notificações">
          <p>Os avisos no telemóvel têm de ser ativados em cada dispositivo. Abre o <strong className="text-primary">menu (canto superior esquerdo) → Notificações</strong> e toca em <strong>"Ativar neste dispositivo"</strong>. Depois usa <strong>"Enviar teste"</strong> para confirmar.</p>
          <p>Se não funcionar, verifica:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-primary">Bloqueadas:</strong> se aparecer "Notificações bloqueadas", ativa-as nas definições do browser ou do telemóvel para este site e volta a abrir a app.</li>
            <li><strong className="text-primary">iPhone:</strong> só funcionam com a app instalada. Em Safari, usa Partilhar → "Adicionar ao Ecrã Principal", abre a app a partir desse ícone e ativa as notificações.</li>
            <li><strong className="text-primary">Outro dispositivo:</strong> se entraste com outra conta no mesmo telemóvel, ativa de novo, porque os avisos seguem a conta com sessão iniciada.</li>
            <li><strong className="text-primary">Poupança de bateria:</strong> alguns telemóveis Android restringem apps em segundo plano. Retira essa restrição para o browser ou para a PeakON.</li>
          </ul>
          <p>Mesmo sem push, os avisos ficam sempre guardados na lista de Notificações dentro da app.</p>
          <p>Recebes demasiados avisos? Em <strong className="text-primary">Perfil → Notificações</strong> escolhes que tipos queres receber (por exemplo, o PT pode desligar os avisos de peso ou foto dos alunos e manter só os pedidos de marcação). Os avisos desligados não chegam à lista nem ao telemóvel.</p>
        </Section>
        <Section icon="delete_forever" title="Como elimino a minha conta">
          <p>Vai a <strong className="text-primary">Perfil → Definições → Zona de Perigo</strong> e clica em <strong>"Eliminar Conta Permanentemente"</strong>.</p>
          <p>Terás de escrever <strong className="text-primary">ELIMINAR</strong> para confirmar. Esta ação é irreversível e apaga todos os teus dados, incluindo as fotos.</p>
          <p><strong className="text-primary">Aluno:</strong> são apagados a conta, a ficha e todos os registos (peso, medidas, fotos, treinos e pack). O teu PT recebe um aviso.</p>
          <p><strong className="text-primary">Personal Trainer:</strong> se tiveres alunos com conta na app não podes eliminar a conta sozinho. Contacta <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary font-bold">{CONTACT_EMAIL}</a>.</p>
          <p>A conta de administrador não pode ser eliminada pela app.</p>
        </Section>
      </div>

      {/* Rodapé */}
      <div className="bg-primary rounded-[2rem] p-6 text-center space-y-2">
        <span className="material-symbols-outlined text-on-primary text-3xl block">support_agent</span>
        <p className="text-on-primary font-black text-sm uppercase tracking-widest">Ainda precisas de ajuda?</p>
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-on-primary/80 text-sm font-bold underline">
          {CONTACT_EMAIL}
        </a>
        <p className="text-on-primary/50 text-[10px] mt-2">© {new Date().getFullYear()} PeakON · Todos os direitos reservados</p>
      </div>
    </div>
  );
}
