'use client';

// Home = landing + quiz em 4 etapas (+ tela de carregamento).
// Visual da Minha Área desde nov/2026 (app/home.module.css). A lógica do quiz
// (estados, validação, sugestão de e-mail, /api/lead-parcial, /api/gerar-analise,
// eventos GA4/Meta/TikTok, pré-preenchimento, ?quiz=1, ?refazer=1,
// EVENTO_ABRIR_QUIZ) não mudou no redesign.
// Peso: é a página dos anúncios. Nada de OlhoCosmico nem lib/manualgenerator.js
// aqui; a prévia do Seu Dia (lib/seuDia.js) entra via next/dynamic.

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { TESTIMONIALS } from '@/lib/testimonials';
import { emailValido, sugestaoEmail } from '@/lib/emailValidacao';
import CidadeAutocomplete from '@/app/components/CidadeAutocomplete';
import { lerCeuDados, consumirAbrirQuiz, limparCeuDados } from '@/lib/ceuDados';
import { lerPerfil, salvarPerfil } from '@/lib/perfilLocal';
import { TESTE_SEU_DIA_ATIVO } from '@/lib/testeSeuDiaChave';
import SiteNav, { EVENTO_ABRIR_QUIZ } from '@/app/components/SiteNav';
import { coletarAtribuicao } from '@/app/components/CapturaAtribuicao';
import { contarEtapa } from '@/app/components/home/contarEtapa';
import h from './home.module.css';

const PreviaSeuDia = dynamic(() => import('@/app/components/home/PreviaSeuDia'), { ssr: false });

const ROTULO_CTA = 'Fazer meu mapa grátis — 1 min';

// Tira o #quiz da URL sem recarregar nem pular a página (some a tela de espera).
function tirarHashQuiz() {
  try {
    if (window.location.hash === '#quiz') window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  } catch {}
}

// ── Pergunta frequente (linha com divisor) ────────────────────────────────────
function FaqItem({ q, a, id }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`${h.faqItem} ${open ? h.faqAberto : ''}`}>
      <button type="button" className={h.faqBotao} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls={id}>
        <span className={h.faqPergunta}>{q}</span>
        <span className={h.faqMais} aria-hidden="true">+</span>
      </button>
      {/* Sempre no DOM (hidden quando fechada) pro aria-controls apontar para algo que existe */}
      <p id={id} className={h.faqResposta} hidden={!open}>{a}</p>
    </div>
  );
}

// Mensagens do envio do quiz: sempre em português e com o próximo passo.
// O detalhe técnico do servidor fica só no console.
const ERRO_SERVIDOR = 'Não conseguimos gerar seu mapa agora. Confira sua internet e toque em “Ver meu mapa agora” para tentar de novo. Se continuar, escreva para conceptintuitive@gmail.com.';
const ERRO_DADOS = 'Não conseguimos conferir seus dados. Revise nome, e-mail e data de nascimento e toque em “Ver meu mapa agora” de novo.';

// ── Quiz Overlay ──────────────────────────────────────────────────────────────
// Identificador estável de cada etapa, usado no tracking de funil (quiz_step_view).
const QUIZ_STEP_IDS = {
  1: 'area_vida_travada',
  2: 'repeticao_padrao',
  3: 'data_nascimento',
  4: 'nome_email',
};

function QuizOverlay({ onClose }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState('forward');
  const [areaTraada, setAreaTravada] = useState('');
  const [padrao, setPadrao] = useState('');
  const [dataNasc,   setDataNasc]   = useState('');
  const [horaNasc,   setHoraNasc]   = useState('');
  const [localNasc,  setLocalNasc]  = useState('');
  const [noSabeHora, setNoSabeHora] = useState(false);
  // Município escolhido no autocomplete (null = texto livre ou vazio)
  const [municipio, setMunicipio] = useState(null);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [erro, setErro] = useState('');
  const [nomeErro, setNomeErro] = useState('');
  const [emailErro, setEmailErro] = useState('');
  const [emailSugestao, setEmailSugestao] = useState('');
  // "Quero receber meu dia às 7h por e-mail": vem marcado. Marcado, o
  // gerar-analise cria o perfil do Seu Dia e começa o teste (lib/seuDiaQuiz.js).
  const [querSeuDia, setQuerSeuDia] = useState(true);

  // Acessibilidade do diálogo: foco entra no quiz ao abrir, fica preso nele
  // (Tab/Shift+Tab), Esc fecha e, ao fechar, volta pro botão que abriu.
  const dialogoRef = useRef(null);
  const tituloRef = useRef(null);
  const dataRef = useRef(null);
  const nomeRef = useRef(null);
  const emailRef = useRef(null);
  useEffect(() => {
    const quemAbriu = document.activeElement;
    return () => {
      try { if (quemAbriu && quemAbriu !== document.body && document.contains(quemAbriu)) quemAbriu.focus(); } catch {}
    };
  }, []);

  const tecladoDialogo = (e) => {
    if (e.key === 'Escape') {
      // Esc com a lista do autocomplete aberta só fecha a lista (CidadeAutocomplete)
      if (e.target?.getAttribute?.('aria-expanded') === 'true') return;
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !dialogoRef.current) return;
    const focaveis = [...dialogoRef.current.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    )].filter(el => el.offsetParent !== null);
    if (!focaveis.length) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (e.shiftKey && (document.activeElement === primeiro || !dialogoRef.current.contains(document.activeElement))) {
      e.preventDefault(); ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault(); primeiro.focus();
    }
  };

  // Veio do /ceu (Olho Cósmico)? Pré-preenche nome, data, hora e cidade para
  // pessoa não responder de novo. Dados no localStorage, validade de 24h.
  // Sem repasse do /ceu, usa o perfil salvo neste aparelho (lib/perfilLocal.js).
  useEffect(() => {
    const d = lerCeuDados() || lerPerfil();
    if (!d) return;
    if (d.nome) setNome(d.nome);
    if (d.dataNascimento) setDataNasc(d.dataNascimento);
    if (d.hora) setHoraNasc(d.hora);
    else setNoSabeHora(true);
    if (d.cidade) {
      setMunicipio(d.cidade);
      setLocalNasc(`${d.cidade.nome}, ${d.cidade.uf}`);
    }
  }, []);

  useEffect(() => {
    if (!loading) { setLoadingStep(0); return; }
    setLoadingStep(1);
    const t = setInterval(() => setLoadingStep(s => Math.min(s + 1, 4)), 3000);
    return () => clearInterval(t);
  }, [loading]);

  // Dispara a cada mudança de etapa (abertura inicial na Etapa 1, avanço via
  // goNext, retorno via goBack) — cobre as 4 etapas para dar visibilidade de
  // onde o funil está perdendo gente.
  useEffect(() => {
    try {
      window?.gtag?.('event', 'quiz_step_view', {
        event_category: 'quiz',
        step_number: step,
        step_id: QUIZ_STEP_IDS[step] || `step_${step}`,
        timestamp: new Date().toISOString(),
      });
    } catch {}
    // Contador anônimo (todo mundo, com ou sem aceite de cookies; migração 0034)
    contarEtapa(step);
  }, [step]);

  // Cada etapa é recriada (key={step}): o botão clicado some e o foco se perde.
  // Leva o foco para a pergunta nova (o leitor de tela lê a pergunta) ou, se a
  // pessoa voltou para a etapa 3 por falta da data, direto pro campo da data.
  const carregandoRef = useRef(null);
  const erroCaixaRef = useRef(null);
  useEffect(() => {
    if (loading) { carregandoRef.current?.focus(); return; }
    if (step === 3 && !dataNasc && erro) { dataRef.current?.focus(); return; }
    // Envio falhou: o foco vai para a caixa do erro (o role="alert" já anuncia)
    if (step === 4 && erro) { erroCaixaRef.current?.focus(); return; }
    tituloRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, loading]);

  const goNext = (newStep) => {
    setDirection('forward');
    setErro('');
    setStep(newStep);
  };
  const goBack = (newStep) => {
    setDirection('back');
    setErro('');
    setStep(newStep);
  };

  const handleSubmit = async () => {
    const nomeTrimmed = nome.trim();
    const emailTrimmed = email.trim();
    setNomeErro('');
    setEmailErro('');
    const nomePalavras = nomeTrimmed.split(/\s+/).filter(Boolean);
    // Erro de campo: mensagem ao lado do campo e o foco vai para ele
    if (nomePalavras.length < 2) { setNomeErro('Digite seu nome completo para um resultado mais preciso.'); nomeRef.current?.focus(); return; }
    if (!emailValido(emailTrimmed)) { setEmailErro('Digite um e-mail válido.'); emailRef.current?.focus(); return; }
    // A data mora na etapa 3: volta para lá com o erro ao lado do campo
    if (!dataNasc) { goBack(3); setErro('Selecione sua data de nascimento.'); return; }

    setLoading(true);
    setErro('');

    const payload = {
      nome: nomeTrimmed,
      email: emailTrimmed,
      data_nascimento: dataNasc,
      hora_nascimento: noSabeHora ? '' : horaNasc,
      local_nascimento: localNasc,
      noTime: noSabeHora || !horaNasc,
      // Só quando a pessoa escolheu uma sugestão — texto livre segue pro geocoding
      ...(municipio ? {
        municipio_ibge: municipio.ibge,
        latitude: municipio.lat,
        longitude: municipio.lon,
        fuso_iana: municipio.tz,
      } : {}),
      objetivo_principal: areaTraada,
      relacao_status: '',
      trabalho_status: '',
      seu_dia: querSeuDia,
    };

    try {
      try { window?.gtag?.('event', 'lead_submit', { event_category: 'lead', event_label: 'quiz_overlay', seu_dia: querSeuDia }); } catch {}

      const res = await fetch('/api/gerar-analise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // atribuicao: client_id/session_id do GA4 e gclid da visita, só com
        // aceite de cookies (lib/atribuicao.js); o servidor guarda na análise.
        body: JSON.stringify({ ...payload, atribuicao: await coletarAtribuicao() }),
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('application/json')
        ? await res.json()
        : { error: 'Resposta inesperada do servidor.', rawText: await res.text() };

      // O detalhe técnico (data.details/error) vai só pro console, nunca para a tela
      if (!res.ok) {
        console.error('[quiz] gerar-analise falhou', res.status, data);
        setErro(res.status === 400 ? ERRO_DADOS : ERRO_SERVIDOR);
        setLoading(false);
        return;
      }
      if (data?.id) {
        // Lead do Pixel só com a análise criada e com o mesmo id do Lead da
        // Conversions API (lib/meta.js: "lead-<id>"): a Meta junta os dois.
        try { window?.fbq?.('track', 'Lead', {}, { eventID: `lead-${data.id}` }); } catch {}
        contarEtapa(5); // concluiu (contador anônimo)
        // O /resultado troca "Receber meu dia às 7h" por "já está chegando".
        if (querSeuDia) { try { window.localStorage.setItem(`ic_sd_quiz_${data.id}`, '1'); } catch {} }
        limparCeuDados();
        salvarPerfil({ nome: nome.trim().split(' ')[0], dataNascimento: dataNasc, hora: noSabeHora ? null : horaNasc, cidade: municipio || null });
        router.push(`/resultado/${data.id}`);
        return;
      }
      console.error('[quiz] gerar-analise respondeu sem id', data);
      setErro(ERRO_SERVIDOR);
      setLoading(false);
    } catch (err) {
      // Sem conexão (fetch falhou) ou resposta que não deu para ler
      console.error('[quiz] gerar-analise: falha de rede ou resposta ilegível', err);
      setErro(ERRO_SERVIDOR);
      setLoading(false);
    }
  };

  // Lead parcial: captura silenciosa do e-mail da Etapa 4 ao perder foco, mesmo
  // sem clicar em "Ver meu padrão agora". capturedPartialEmailRef evita reenviar
  // o mesmo e-mail a cada blur repetido no mesmo campo.
  const capturedPartialEmailRef = useRef('');
  const handleEmailBlur = () => {
    const trimmed = email.trim().toLowerCase();

    if (!trimmed) { setEmailErro(''); setEmailSugestao(''); return; }

    const sugestao = sugestaoEmail(trimmed);
    setEmailSugestao(sugestao || '');
    if (!emailValido(trimmed)) {
      setEmailErro(sugestao ? '' : 'Digite um e-mail válido.');
      return;
    }
    setEmailErro('');

    if (capturedPartialEmailRef.current === trimmed) return;
    capturedPartialEmailRef.current = trimmed;
    fetch('/api/lead-parcial', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: trimmed, nome: nome.trim() || null }),
    }).catch(() => {});
  };

  const aplicarSugestaoEmail = () => {
    if (!emailSugestao) return;
    setEmail(emailSugestao);
    setEmailErro('');
    setEmailSugestao('');
  };

  const AREAS = ['Amor e Relacionamentos', 'Carreira e Propósito', 'Dinheiro e Abundância', 'Autoconhecimento'];
  const PADROES = ['O tempo todo', 'Às vezes', 'Não tenho certeza'];

  const animClass = direction === 'forward' ? h.slideIn : h.slideBack;

  return (
    <div className={h.quiz} role="dialog" aria-modal="true" aria-label="Fazer meu mapa" ref={dialogoRef} onKeyDown={tecladoDialogo}>
      <button type="button" className={h.fechar} onClick={onClose} aria-label="Fechar">×</button>

      <div className={h.quizRolagem}>
        <div className={h.quizCaixa}>

          {/* Progresso */}
          <div className={h.topoQuiz}>
            <div className={h.progresso} aria-hidden="true">
              {[1, 2, 3, 4].map(s => <span key={s} className={s <= step ? h.on : ''} />)}
            </div>
            {step < 4 && !loading && (
              <p className={h.faltam}>
                {4 - step > 1 ? `Faltam só ${4 - step} perguntas.` : 'Falta só 1 pergunta.'} O que vem depois muda como você vê os próximos 12 meses.
              </p>
            )}
          </div>

          {loading ? (
            <div className={h.carregando} role="status" ref={carregandoRef} tabIndex={-1}>
              <div className={h.spinner} aria-hidden="true" />
              <h3 className={h.carregandoTitulo}>Gerando seu mapa…</h3>
              <ul className={h.passos}>
                {['Calculando seu mapa astral…', 'Analisando seus padrões…', 'Gerando seu diagnóstico…', 'Preparando seu resultado…'].map((text, i) => (
                  <li key={i} className={`${h.passo} ${loadingStep > i ? h.passoOn : ''}`}>{text}</li>
                ))}
              </ul>
              <p className={h.carregandoNota}>Isso leva de 10 a 20 segundos.</p>
            </div>
          ) : (
            <div className={animClass} key={step}>

              {/* STEP 1 — Área travada */}
              {step === 1 && (
                <div>
                  <p className={h.etapa}>Etapa 1<span className={h.srOnly}> de 4</span></p>
                  <h2 className={h.pergunta} ref={tituloRef} tabIndex={-1}>Qual área da sua vida está mais travada agora?</h2>
                  <p className={h.apoio}>Escolha a que mais ressoa com você neste momento.</p>
                  <p className={h.apoioMudo}>
                    Sua data entra daqui a pouco. Esta resposta diz onde o seu mapa vai se concentrar.
                  </p>
                  <div className={h.opcoes}>
                    {AREAS.map((label) => (
                      <button key={label} type="button"
                        className={`${h.opcao} ${areaTraada === label ? h.opcaoOn : ''}`}
                        onClick={() => { setAreaTravada(label); goNext(2); }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 2 — Padrão */}
              {step === 2 && (
                <div>
                  <p className={h.etapa}>Etapa 2<span className={h.srOnly}> de 4</span></p>
                  <h2 className={h.pergunta} ref={tituloRef} tabIndex={-1}>Você sente que repete os mesmos padrões, mesmo tentando mudar?</h2>
                  <p className={h.apoio}>Seja honesto — não existe resposta errada.</p>
                  <div className={h.opcoes}>
                    {PADROES.map((label) => (
                      <button key={label} type="button"
                        className={`${h.opcao} ${padrao === label ? h.opcaoOn : ''}`}
                        onClick={() => { setPadrao(label); goNext(3); }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button type="button" className={h.voltar} onClick={() => goBack(1)}>← Voltar</button>
                </div>
              )}

              {/* STEP 3 — Dados de nascimento */}
              {step === 3 && (
                <div>
                  <p className={h.etapa}>Etapa 3<span className={h.srOnly}> de 4</span></p>
                  <h2 className={h.pergunta} ref={tituloRef} tabIndex={-1}>Qual é a sua data de nascimento?</h2>
                  <p className={h.apoio}>A data é obrigatória. Hora e cidade são opcionais.</p>

                  <div className={h.campos}>
                    {/* Data */}
                    <div>
                      <label className={h.rotulo} htmlFor="quiz-data">Data de nascimento</label>
                      <input
                        id="quiz-data"
                        ref={dataRef}
                        type="date"
                        name="bday"
                        autoComplete="bday"
                        className={`${h.campo} ${erro && !dataNasc ? h.campoErro : ''}`}
                        value={dataNasc}
                        onChange={e => { setDataNasc(e.target.value); if (e.target.value) setErro(''); }}
                        aria-invalid={erro && !dataNasc ? true : undefined}
                        aria-describedby={erro && !dataNasc ? 'quiz-erro-data' : undefined}
                      />
                      {erro && !dataNasc && <p id="quiz-erro-data" className={h.erro} role="alert">{erro}</p>}
                    </div>

                    {/* Hora */}
                    <div>
                      <label className={h.rotulo} htmlFor="quiz-hora">
                        Hora de nascimento <span className={h.dica}>(opcional)</span>
                      </label>
                      <input
                        id="quiz-hora"
                        type="time"
                        name="hora_nascimento"
                        autoComplete="off"
                        className={h.campo}
                        value={horaNasc}
                        onChange={e => setHoraNasc(e.target.value)}
                        disabled={noSabeHora}
                      />
                      <label className={h.check}>
                        <input
                          type="checkbox"
                          checked={noSabeHora}
                          onChange={e => { setNoSabeHora(e.target.checked); if (e.target.checked) setHoraNasc(''); }}
                        />
                        <span>Não sei minha hora de nascimento</span>
                      </label>
                    </div>

                    {/* Cidade: autocomplete com os municípios do IBGE; texto livre continua valendo */}
                    <div>
                      <label className={h.rotulo} htmlFor="quiz-cidade">
                        Cidade onde nasceu <span className={h.dica}>(opcional)</span>
                      </label>
                      <CidadeAutocomplete
                        id="quiz-cidade"
                        value={localNasc}
                        onChangeText={(t) => { setLocalNasc(t); setMunicipio(null); }}
                        onSelect={(m) => { setLocalNasc(`${m.nome}, ${m.uf}`); setMunicipio(m); }}
                        placeholder="Ex: São Paulo, SP"
                        inputClassName={h.campo}
                        tema="ma"
                      />
                      <p className={h.ajuda}>Com hora e cidade calculamos seu Ascendente com precisão — mas não são obrigatórios.</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`${h.btn} ${h.btnLargo}`}
                    style={dataNasc ? undefined : { opacity: .55, cursor: 'not-allowed' }}
                    aria-disabled={!dataNasc}
                    onClick={() => { if (!dataNasc) { setErro('Selecione sua data de nascimento.'); dataRef.current?.focus(); return; } goNext(4); }}
                  >
                    Continuar →
                  </button>
                  <button type="button" className={h.voltar} onClick={() => goBack(2)}>← Voltar</button>
                </div>
              )}

              {/* STEP 4 — Nome + Email */}
              {step === 4 && (
                <div>
                  <p className={h.etapa}>Etapa 4<span className={h.srOnly}> de 4</span></p>
                  <h2 className={h.pergunta} ref={tituloRef} tabIndex={-1}>Quase lá! Onde enviamos seu resultado?</h2>
                  <p className={h.apoio}>Seu mapa personalizado ficará pronto em instantes.</p>
                  <div className={h.campos}>
                    <div>
                      <label className={h.rotulo} htmlFor="quiz-nome">Seu nome completo (de nascimento)</label>
                      <input
                        id="quiz-nome"
                        ref={nomeRef}
                        type="text"
                        name="name"
                        className={`${h.campo} ${nomeErro ? h.campoErro : ''}`}
                        value={nome}
                        onChange={e => { setNome(e.target.value); if (nomeErro) setNomeErro(''); }}
                        placeholder="Ex: Maria da Silva Santos"
                        autoComplete="name"
                        aria-invalid={nomeErro ? true : undefined}
                        aria-describedby={nomeErro ? 'quiz-erro-nome' : undefined}
                      />
                      <p className={h.ajuda}>Use o nome que está na sua certidão de nascimento — ele é a base do seu mapa numerológico.</p>
                      {nomeErro && <p id="quiz-erro-nome" className={h.erro} role="alert">{nomeErro}</p>}
                    </div>
                    <div>
                      <label className={h.rotulo} htmlFor="quiz-email">Seu e-mail</label>
                      <input
                        id="quiz-email"
                        ref={emailRef}
                        type="email"
                        name="email"
                        inputMode="email"
                        spellCheck={false}
                        autoCapitalize="none"
                        aria-invalid={emailErro ? true : undefined}
                        aria-describedby={emailErro ? 'quiz-erro-email' : emailSugestao ? 'quiz-sugestao-email' : undefined}
                        className={`${h.campo} ${emailErro ? h.campoErro : ''}`}
                        value={email}
                        onChange={e => { setEmail(e.target.value.replace(/\s/g, '')); setEmailErro(''); setEmailSugestao(''); }}
                        onBlur={handleEmailBlur}
                        placeholder="seu@email.com"
                        autoComplete="email"
                      />
                      {emailSugestao && (
                        <p id="quiz-sugestao-email" className={h.sugestao} aria-live="polite">
                          Você quis dizer{' '}
                          <button type="button" onClick={aplicarSugestaoEmail}>{emailSugestao}</button>
                          ?
                        </p>
                      )}
                      {emailErro && <p id="quiz-erro-email" className={h.erro} role="alert">{emailErro}</p>}
                      <label className={h.check}>
                        <input type="checkbox" checked={querSeuDia} onChange={(e) => setQuerSeuDia(e.target.checked)} />
                        <span>
                          Quero receber meu dia às 7h por e-mail{TESTE_SEU_DIA_ATIVO ? ' (7 dias do Seu Dia Completo grátis)' : ''}
                        </span>
                      </label>
                    </div>
                  </div>
                  {erro && <div className={h.erroCaixa} role="alert" ref={erroCaixaRef} tabIndex={-1}>{erro}</div>}
                  <button type="button" className={`${h.btn} ${h.btnLargo}`} onClick={handleSubmit} disabled={loading}>
                    Ver meu mapa agora
                  </button>
                  <p className={h.seguro}>Dados seguros · Resultado imediato · Gratuito</p>
                  <button type="button" className={h.voltar} onClick={() => goBack(3)}>← Voltar</button>
                </div>
              )}

            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function Home() {
  const [quizOpen, setQuizOpen] = useState(false);
  const openQuiz = () => setQuizOpen(true);
  const closeQuiz = () => { setQuizOpen(false); tirarHashQuiz(); };
  // Os botões são links para #quiz: antes do JavaScript carregar, o toque não se
  // perde (o CSS mostra "Abrindo seu mapa…" pelo :target e o quiz abre assim
  // que a página fica pronta); depois, o clique abre o quiz direto.
  const abrirQuiz = (e) => { e.preventDefault(); openQuiz(); };

  // Vindo de "Refazer minha análise" no /resultado — abre o quiz já limpo
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    // ?quiz=1: botão "Fazer meu mapa grátis" do menu vindo de outra página
    if (params.get('refazer') === '1' || params.get('quiz') === '1') setQuizOpen(true);
    // Tocou num botão antes do JavaScript carregar (#quiz na URL)
    else if (window.location.hash === '#quiz') setQuizOpen(true);
    // Veio do CTA "Abrir meu mapa" do /ceu: abre o quiz já preenchido (uma vez)
    else if (consumirAbrirQuiz()) setQuizOpen(true);
    // O mesmo botão clicado aqui na home (o menu dispara um evento em vez de navegar)
    window.addEventListener(EVENTO_ABRIR_QUIZ, openQuiz);
    const porHash = () => { if (window.location.hash === '#quiz') setQuizOpen(true); };
    window.addEventListener('hashchange', porHash);
    return () => {
      window.removeEventListener(EVENTO_ABRIR_QUIZ, openQuiz);
      window.removeEventListener('hashchange', porHash);
    };
  }, []);

  // Com o quiz aberto, a tela de espera (:target) sai: o #quiz some da URL.
  useEffect(() => { if (quizOpen) tirarHashQuiz(); }, [quizOpen]);

  // Contador anônimo: esta sessão viu a home (etapa 0 do funil do quiz).
  useEffect(() => { contarEtapa(0); }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = quizOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [quizOpen]);

  const CARDS = [
    { n: '01', title: 'Seu Padrão Central', desc: 'O número que rege sua vida — e por que você repete os mesmos ciclos sem perceber.' },
    { n: '02', title: 'Seu Arquétipo', desc: 'O papel que você assume no mundo — como você funciona no eixo e o que acontece quando sai.' },
    { n: '03', title: 'Seus Bloqueios', desc: 'Os mecanismos invisíveis que te travam justamente quando você está prestes a avançar.' },
    { n: '04', title: 'Direção Prática', desc: 'Não só o diagnóstico — o que fazer agora, com plano de ação e rituais personalizados.' },
  ];

  // "O que eu recebo de graça?" bate com os Termos (seção 5): o teste de 7 dias
  // é sem cartão, começa quando a pessoa cria a Minha Área e não cobra sozinho.
  const GRATIS = 'Seu Mapa: seu padrão central, seu arquétipo, seus principais bloqueios e uma direção prática, tudo personalizado com sua data de nascimento.'
    + (TESTE_SEU_DIA_ATIVO
      ? ' E, ao criar sua Minha Área depois do mapa, 7 dias do Seu Dia Completo (o que fazer, o que evitar e as melhores horas de cada dia), sem cartão e sem cobrança automática. Depois dos 7 dias, o resumo do seu dia continua grátis.'
      : ' Depois do mapa, o resumo do seu dia na Minha Área também é grátis.');

  const FAQS = [
    { q: 'Como funciona o mapa espiritual?', a: 'Seu mapa junta astrologia, numerologia, astrologia chinesa, anjo e Kin Maia, calculados com a sua data (e com hora e cidade, se você souber). Nós procuramos onde esses sistemas concordam e lemos isso como padrão: o que você repete, onde trava e o que fazer. Os símbolos vêm das tradições; a parte de hábito e comportamento vem da psicologia e da neurociência.' },
    { q: 'O que eu recebo de graça?', a: GRATIS },
    { q: 'Preciso saber minha hora de nascimento?', a: 'Não. A análise funciona perfeitamente só com sua data de nascimento. A hora é opcional e, quando informada, aprofunda a leitura astrológica.' },
    { q: 'Meus dados estão seguros?', a: 'Sim. Seus dados são usados exclusivamente para gerar seu mapa e nunca são compartilhados com terceiros. Você pode cancelar comunicações a qualquer momento.' },
    { q: 'Quanto tempo demora?', a: 'Menos de 1 minuto para preencher o quiz. O resultado aparece na tela imediatamente após a análise.' },
  ];

  return (
    <>
      <style jsx global>{`
        html, body { background: #07040d; max-width: 100%; overflow-x: hidden; }
      `}</style>

      {/* Toque antes do JavaScript: o link vai para #quiz e esta tela aparece
          só com CSS (:target) até o quiz de verdade abrir por cima. */}
      <div id="quiz" className={h.quizEspera} aria-hidden="true">
        <div className={h.spinner} aria-hidden="true" />
        <p className={h.quizEsperaTexto}>Abrindo seu mapa…</p>
      </div>

      {/* Quiz overlay */}
      {quizOpen && <QuizOverlay onClose={closeQuiz} />}

      {/* Menu do site (mesmo de todas as páginas) */}
      <SiteNav />

      <div className={h.home}>

        {/* ═══════════════ HERO ═══════════════════════════════════════════════ */}
        <section className={h.hero}>
          <div className={h.heroCeu} aria-hidden="true">
            {/* Estrela: e4 no celular, e4w (16:9) a partir de 700px. Prioridade
                alta: é o maior elemento da primeira tela (LCP). */}
            <picture>
              <source media="(min-width: 700px)" srcSet="/olho/e4w.webp" />
              <img src="/olho/e4.webp" alt="" width={941} height={1672} fetchPriority="high" loading="eager" decoding="async" />
            </picture>
            <div className={h.heroVeu} />
          </div>

          <div className={`${h.ctr} ${h.heroConteudo}`}>
            <span className={h.eyebrow}>5 sistemas · 1 mapa</span>
            <h1 className={h.titulo}>
              Onde 5 sistemas <em>concordam sobre você</em>
            </h1>
            <p className={h.sub}>
              Astrologia, numerologia, astrologia chinesa, anjo e Kin Maia, cruzados num mapa só. O{'\u00a0'}que se repete é o que mais define você.{' '}
              <strong>Grátis, em 1 minuto.</strong>
            </p>
            <div className={h.heroAcoes}>
              <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
              <p className={h.monoLinha}>Funciona sem a hora de nascimento</p>
            </div>
          </div>
        </section>

        {/* ═══════════════ O QUE VOCÊ VAI DESCOBRIR ══════════════════════════ */}
        <section className={h.secao} aria-labelledby="home-descobrir">
          <div className={h.ctr}>
            <div className={h.secaoTopo}>
              <span className={h.eyebrow}>No seu mapa</span>
              <h2 id="home-descobrir" className={h.h2}>O que você vai descobrir</h2>
              <p className={h.h2Sub}>Quatro dimensões que revelam quem você é — e o que está te impedindo de avançar.</p>
            </div>
            <ol className={h.linhas}>
              {CARDS.map(({ n, title, desc }) => (
                <li key={n} className={h.linha}>
                  <span className={h.linhaNum}>{n}</span>
                  <h3 className={h.linhaTitulo}>{title}</h3>
                  <p className={h.linhaTexto}>{desc}</p>
                </li>
              ))}
            </ol>
            <div className={h.acao}>
              <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
            </div>
          </div>
        </section>

        {/* ═══════════════ DEPOIS DO MAPA: SEU DIA ═══════════════════════════ */}
        <section className={h.secao} aria-labelledby="home-seu-dia">
          <div className={`${h.ctr} ${h.seuDia}`}>
            <div className={h.seuDiaTexto}>
              <span className={h.eyebrow}>Minha Área</span>
              <h2 id="home-seu-dia" className={h.h2}>Depois do mapa: <em>seu dia, todo dia</em></h2>
              <p className={h.frase}>O que fazer, o que evitar e as melhores horas, lido pelo seu mapa.</p>
              {TESTE_SEU_DIA_ATIVO && <p className={h.teste}>7 dias do Seu Dia Completo grátis, sem cartão</p>}
            </div>
            <div className={h.previaCaixa}>
              <span className={h.exemplo}>exemplo</span>
              <PreviaSeuDia />
            </div>
            {/* O caminho é mapa → Minha Área, então o botão abre o quiz. */}
            <div className={h.acao}>
              <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
            </div>
          </div>
        </section>

        {/* ═══════════════ DEPOIMENTOS — só aparece com conteúdo real em
            lib/testimonials.js. Nunca inventar um depoimento aqui. ════════════ */}
        {TESTIMONIALS.length > 0 && (
          <section className={h.secao} aria-labelledby="home-relatos">
            <div className={h.ctr}>
              <div className={h.secaoTopo}>
                <h2 id="home-relatos" className={h.h2}>Relatos de quem já fez o mapa</h2>
                <p className={h.h2Sub}>Pessoas reais. Clareza real.</p>
              </div>
              <div className={h.relatos}>
                {TESTIMONIALS.map(({ nome, cidade, texto }) => (
                  <figure key={nome} className={h.relato} style={{ margin: 0 }}>
                    <blockquote className={h.relatoTexto} style={{ margin: 0 }}>&ldquo;{texto}&rdquo;</blockquote>
                    <figcaption className={h.relatoQuem}>{nome}{cidade ? ` · ${cidade}` : ''}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ═══════════════ FAQ ════════════════════════════════════════════════ */}
        <section className={h.secao} aria-labelledby="home-faq">
          <div className={`${h.ctr} ${h.ctrSm}`}>
            <div className={h.secaoTopo}>
              <h2 id="home-faq" className={h.h2}>Perguntas frequentes</h2>
              <p className={h.h2Sub}>Transparência total — sem pegadinhas.</p>
            </div>
            <div className={h.faq}>
              {FAQS.map((item, i) => <FaqItem key={i} id={`faq-${i}`} q={item.q} a={item.a} />)}
            </div>
          </div>
        </section>

        {/* ═══════════════ CTA FINAL ══════════════════════════════════════════ */}
        <section className={h.secao} style={{ paddingTop: 0, paddingBottom: 0 }}>
          <div className={`${h.ctr} ${h.cta}`}>
            <h2 className={h.ctaTitulo}>
              O padrão que te trava não precisa continuar.{' '}
              <em>Descubra o que está por trás.</em>
            </h2>
            <p className={h.ctaSub}>Quiz de 1 minuto. Resultado imediato. Gratuito.</p>
            <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
            <p className={h.nota}>Seus dados são protegidos e usados apenas para gerar seu mapa.</p>
          </div>
        </section>

      </div>
    </>
  );
}
