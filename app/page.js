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
import FaixaPresenteNatal from '@/app/components/FaixaPresenteNatal';
import { intencaoPresenteAtiva, limparIntencaoPresente } from '@/lib/presenteNatal';
import { reveillonAtivo } from '@/lib/reveillon2027';
import { coletarAtribuicao } from '@/app/components/CapturaAtribuicao';
import { contarEtapa } from '@/app/components/home/contarEtapa';
import { emModoGravacao } from '@/lib/gravacaoMapaVivo';
import { INSTAGRAM_URL, INSTAGRAM_HANDLE } from '@/lib/instagramPublico';
import { ROTULO_CTA, NO_MAPA_GRATIS, noManual, SEU_DIA, faqsDaHome, FAQ_SUB, CTA_FINAL, textoMapasHome } from '@/lib/homeTextos';
import h from './home.module.css';

const PreviaSeuDia = dynamic(() => import('@/app/components/home/PreviaSeuDia'), { ssr: false });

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
      {open && <p id={id} className={h.faqResposta}>{a}</p>}
    </div>
  );
}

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
  // Modo presente (faixa de Natal): capturado 1x na abertura — o resto do
  // quiz não lê o localStorage de novo, pra não sumir se a intenção expirar
  // (validade de 1h) no meio do preenchimento. Além do aviso no topo, muda as
  // perguntas das etapas 1 e 2 pra falar de quem vai ganhar, não de quem
  // preenche (as etapas 3 e 4 continuam iguais: dados de nascimento de quem
  // ganha, e-mail de quem compra).
  const [modoPresente] = useState(() => intencaoPresenteAtiva());

  // Veio do /ceu (Olho Cósmico)? Pré-preenche nome, data, hora e cidade pra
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
  // goNext, retorno via goBack) — cobre as 4 etapas pra dar visibilidade de
  // onde o funil está perdendo gente.
  useEffect(() => {
    // Gravação do Reels "Mapa ao vivo" (?gravacao=1, lib/gravacaoMapaVivo.js):
    // digita nas 4 etapas de verdade, mas não deve sujar GA4/funil.
    if (emModoGravacao()) return;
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
    if (nomePalavras.length < 2) { setNomeErro('Digite seu nome completo para um resultado mais preciso.'); return; }
    if (!emailValido(emailTrimmed)) { setEmailErro('Digite um e-mail válido.'); return; }
    if (!dataNasc) { setErro('Selecione sua data de nascimento.'); return; }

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
      // Nunca alcançado pela gravação do Mapa ao vivo (ela não envia a etapa
      // 4), mas o guarda-chuva fica por consistência — ver emModoGravacao().
      if (!emModoGravacao()) try { window?.gtag?.('event', 'lead_submit', { event_category: 'lead', event_label: 'quiz_overlay', seu_dia: querSeuDia }); } catch {}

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

      if (!res.ok) {
        const msg = data?.details || data?.error || 'Falha ao gerar análise.';
        throw new Error(msg);
      }
      if (data?.id) {
        // Lead do Pixel só com a análise criada e com o mesmo id do Lead da
        // Conversions API (lib/meta.js: "lead-<id>"): a Meta junta os dois.
        if (!emModoGravacao()) try { window?.fbq?.('track', 'Lead', {}, { eventID: `lead-${data.id}` }); } catch {}
        contarEtapa(5); // concluiu (contador anônimo)
        // O /resultado troca "Receber meu dia às 7h" por "já está chegando".
        if (querSeuDia) { try { window.localStorage.setItem(`ic_sd_quiz_${data.id}`, '1'); } catch {} }
        limparCeuDados();
        salvarPerfil({ nome: nome.trim().split(' ')[0], dataNascimento: dataNasc, hora: noSabeHora ? null : horaNasc, cidade: municipio || null });
        router.push(`/resultado/${data.id}`);
        return;
      }
      throw new Error('A API não retornou um ID.');
    } catch (err) {
      setErro(err?.message || 'Ops! Tivemos uma instabilidade. Tente novamente em instantes.');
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
    <div className={h.quiz} role="dialog" aria-modal="true" aria-label="Fazer meu mapa">
      <button type="button" className={h.fechar} onClick={onClose} aria-label="Fechar">×</button>

      <div className={h.quizCaixa}>

        {/* Progresso */}
        <div className={h.topoQuiz}>
          {modoPresente && (
            <p className={h.avisoPresente}>
              <strong>Presente:</strong> preencha com o nome e a data de nascimento de quem vai ganhar. A hora é opcional.
            </p>
          )}
          <div className={h.progresso} aria-hidden="true">
            {[1, 2, 3, 4].map(s => <span key={s} className={s <= step ? h.on : ''} />)}
          </div>
          {step < 4 && !loading && (
            <p className={h.faltam}>
              {4 - step > 1 ? `Faltam só ${4 - step} perguntas.` : 'Falta só 1 pergunta.'}
              {!modoPresente && ' O que vem depois muda como você vê os próximos 12 meses.'}
            </p>
          )}
        </div>

        {loading ? (
          <div className={h.carregando} role="status">
            <div className={h.spinner} />
            <h3 className={h.carregandoTitulo}>Gerando seu mapa...</h3>
            <ul className={h.passos}>
              {['Calculando o seu céu…', 'Calculando os seus 5 sistemas…', 'Cruzando o que se repete…', 'Preparando o seu mapa…'].map((text, i) => (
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
                <p className={h.etapa}>Etapa 1</p>
                <h2 className={h.pergunta}>{modoPresente ? 'Qual área da vida dessa pessoa está mais travada agora?' : 'Qual área da sua vida está mais travada agora?'}</h2>
                <p className={h.apoio}>{modoPresente ? 'Escolha a que mais ressoa com essa pessoa neste momento.' : 'Escolha a que mais ressoa com você neste momento.'}</p>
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
                <p className={h.etapa}>Etapa 2</p>
                <h2 className={h.pergunta}>{modoPresente ? 'Essa pessoa sente que repete os mesmos padrões, mesmo tentando mudar?' : 'Você sente que repete os mesmos padrões, mesmo tentando mudar?'}</h2>
                <p className={h.apoio}>Não existe resposta errada.</p>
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
                <p className={h.etapa}>Etapa 3</p>
                <h2 className={h.pergunta}>Qual é a sua data de nascimento?</h2>
                <p className={h.apoio}>A data é obrigatória. Hora e cidade são opcionais.</p>

                <div className={h.campos}>
                  {/* Data */}
                  <div>
                    <label className={h.rotulo} htmlFor="quiz-data">Data de nascimento</label>
                    <input
                      id="quiz-data"
                      type="date"
                      className={h.campo}
                      value={dataNasc}
                      onChange={e => setDataNasc(e.target.value)}
                    />
                  </div>

                  {/* Hora */}
                  <div>
                    <label className={h.rotulo} htmlFor="quiz-hora">
                      Hora de nascimento <span className={h.dica}>(opcional)</span>
                    </label>
                    <input
                      id="quiz-hora"
                      type="time"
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
                    <p className={h.ajuda}>Com hora e cidade, a gente calcula o seu Ascendente com precisão. Os dois são opcionais.</p>
                  </div>
                </div>

                <button
                  type="button"
                  className={`${h.btn} ${h.btnLargo}`}
                  style={dataNasc ? undefined : { opacity: .55, cursor: 'not-allowed' }}
                  onClick={() => { if (!dataNasc) { setErro('Selecione sua data de nascimento.'); return; } goNext(4); }}
                >
                  Continuar →
                </button>
                {erro && <p className={h.erro} style={{ textAlign: 'center' }}>{erro}</p>}
                <button type="button" className={h.voltar} onClick={() => goBack(2)}>← Voltar</button>
              </div>
            )}

            {/* STEP 4 — Nome + Email */}
            {step === 4 && (
              <div>
                <p className={h.etapa}>Etapa 4</p>
                <h2 className={h.pergunta}>Quase lá! Onde enviamos seu resultado?</h2>
                <p className={h.apoio}>Seu mapa personalizado ficará pronto em instantes.</p>
                <div className={h.campos}>
                  <div>
                    <label className={h.rotulo} htmlFor="quiz-nome">Seu nome completo (de nascimento)</label>
                    <input
                      id="quiz-nome"
                      type="text"
                      className={h.campo}
                      value={nome}
                      onChange={e => setNome(e.target.value)}
                      placeholder="Ex: Maria da Silva Santos"
                      autoComplete="name"
                    />
                    <p className={h.ajuda}>Use o nome da sua certidão de nascimento: ele é a base do seu número.</p>
                    {nomeErro && <p className={h.erro}>{nomeErro}</p>}
                  </div>
                  <div>
                    <label className={h.rotulo} htmlFor="quiz-email">Seu e-mail</label>
                    <input
                      id="quiz-email"
                      type="email"
                      className={`${h.campo} ${emailErro ? h.campoErro : ''}`}
                      value={email}
                      onChange={e => { setEmail(e.target.value.replace(/\s/g, '')); setEmailErro(''); setEmailSugestao(''); }}
                      onBlur={handleEmailBlur}
                      placeholder="seu@email.com"
                      autoComplete="email"
                    />
                    {emailSugestao && (
                      <p className={h.sugestao}>
                        Você quis dizer{' '}
                        <button type="button" onClick={aplicarSugestaoEmail}>{emailSugestao}</button>
                        ?
                      </p>
                    )}
                    {emailErro && <p className={h.erro}>{emailErro}</p>}
                    <label className={h.check}>
                      <input type="checkbox" checked={querSeuDia} onChange={(e) => setQuerSeuDia(e.target.checked)} />
                      <span>
                        Quero receber meu dia às 7h por e-mail{TESTE_SEU_DIA_ATIVO ? ' (7 dias do Seu Dia Completo grátis)' : ''}
                      </span>
                    </label>
                  </div>
                </div>
                {erro && <div className={h.erroCaixa}>{erro}</div>}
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
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function Home() {
  const [quizOpen, setQuizOpen] = useState(false);
  const openQuiz = () => setQuizOpen(true);
  const closeQuiz = () => { setQuizOpen(false); tirarHashQuiz(); limparIntencaoPresente(); };
  // Os botões são links pra #quiz: antes do JavaScript carregar, o toque não se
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

  // Textos em lib/homeTextos.js (testados contra as regras da marca).
  const MANUAL = noManual();
  const FAQS = faqsDaHome({ teste: TESTE_SEU_DIA_ATIVO });

  // Prova social real perto do 1º botão: o mesmo número da oferta do
  // /resultado (/api/stats, sem os mapas de teste, cache de 1h), arredondado
  // pra baixo na centena. Sem número, a linha fica vazia (sem inventar).
  const [mapasFeitos, setMapasFeitos] = useState(null);
  useEffect(() => {
    let vivo = true;
    fetch('/api/stats').then((r) => r.json()).then((d) => { if (vivo) setMapasFeitos(textoMapasHome(d?.count)); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  return (
    <>
      <style jsx global>{`
        html, body { background: #07040d; max-width: 100%; overflow-x: hidden; }
      `}</style>

      {/* Toque antes do JavaScript: o link vai pra #quiz e esta tela aparece
          só com CSS (:target) até o quiz de verdade abrir por cima. */}
      <div id="quiz" className={h.quizEspera} aria-hidden="true">
        <div className={h.spinner} />
        <p className={h.quizEsperaTexto}>Abrindo seu mapa…</p>
      </div>

      {/* Quiz overlay */}
      {quizOpen && <QuizOverlay onClose={closeQuiz} />}

      {/* Menu do site (mesmo de todas as páginas) */}
      <SiteNav />

      <div className={h.home}>
        {/* Faixa temporária do presente de Natal (urgente, até 25/12 23h59 de
            Brasília): some sozinha (presenteNatalAtivo, lib/presenteNatal.js),
            sem deploy. */}
        <FaixaPresenteNatal onAbrirQuizAqui={openQuiz} />

        {/* Faixa temporária do Réveillon (dez/2026–jan/2027): some sozinha
            depois do corte (reveillonAtivo, lib/reveillon2027.js), sem deploy. */}
        {reveillonAtivo() && (
          <a href="/cor-do-reveillon-2027" className={h.faixaReveillon} onClick={() => { if (!emModoGravacao()) try { window?.gtag?.('event', 'reveillon_faixa_clique'); } catch {} }}>
            Qual a sua cor pra virada de 2027? Calcule em 10 segundos →
          </a>
        )}

        {/* ═══════════════ HERO ═══════════════════════════════════════════════ */}
        <section className={h.hero}>
          <div className={h.heroCeu} aria-hidden="true">
            {/* Estrela: e4 no celular, e4w (16:9) a partir de 700px. Prioridade
                alta: é o maior elemento da primeira tela (LCP). */}
            <picture>
              <source media="(min-width: 700px)" srcSet="/olho/e4w.webp" />
              <img src="/olho/e4.webp" alt="" fetchPriority="high" loading="eager" decoding="async" />
            </picture>
            <div className={h.heroVeu} />
          </div>

          <div className={`${h.ctr} ${h.heroConteudo}`}>
            <span className={h.eyebrow}>5 sistemas · 1 mapa</span>
            <h1 className={h.titulo}>
              Onde 5 sistemas <em>concordam sobre você</em>
            </h1>
            <p className={h.sub}>
              Astrologia, numerologia, astrologia chinesa, anjo e Kin Maia, cruzados num mapa só. O{'\u00a0'}que se repete é o que mais aparece em você.{' '}
              <strong>Grátis, em 1 minuto.</strong>
            </p>
            <div className={h.heroAcoes}>
              <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
              <p className={h.monoLinha}>Funciona sem a hora de nascimento</p>
              {/* Espaço reservado: a linha chega depois (fetch) sem empurrar nada */}
              <p className={h.provaMapas} aria-live="polite">{mapasFeitos || '\u00a0'}</p>
            </div>
          </div>
        </section>

        {/* ═══════════════ NO SEU MAPA GRÁTIS ═══════════════════════════════
            Promessa honesta: só o que o /resultado mostra de graça. */}
        <section className={h.secao} aria-labelledby="home-gratis">
          <div className={h.ctr}>
            <div className={h.secaoTopo}>
              <span className={h.eyebrow}>{NO_MAPA_GRATIS.eyebrow}</span>
              <h2 id="home-gratis" className={h.h2}>{NO_MAPA_GRATIS.titulo}</h2>
              <p className={h.h2Sub}>{NO_MAPA_GRATIS.sub}</p>
            </div>
            <ol className={h.linhas}>
              {NO_MAPA_GRATIS.itens.map(({ n, titulo, texto }) => (
                <li key={n} className={h.linha}>
                  <span className={h.linhaNum}>{n}</span>
                  <h3 className={h.linhaTitulo}>{titulo}</h3>
                  <p className={h.linhaTexto}>{texto}</p>
                </li>
              ))}
            </ol>
            <div className={h.acao}>
              <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
            </div>
          </div>
        </section>

        {/* ═══════════════ NO MANUAL DO SEU MAPA (pago, opcional) ═══════════ */}
        <section className={h.secao} aria-labelledby="home-manual">
          <div className={h.ctr}>
            <div className={h.secaoTopo}>
              <span className={h.eyebrow}>{MANUAL.eyebrow}</span>
              <h2 id="home-manual" className={h.h2}>{MANUAL.titulo}</h2>
              <p className={h.h2Sub}>{MANUAL.sub}</p>
            </div>
            <ul className={h.manualLista}>
              {MANUAL.itens.map(({ titulo, texto }) => (
                <li key={titulo} className={h.manualItem}>
                  <h3 className={h.manualTitulo}>{titulo}</h3>
                  <p className={h.linhaTexto}>{texto}</p>
                </li>
              ))}
            </ul>
            <p className={h.manualPreco}>{MANUAL.preco}</p>
            <p className={h.manualNota}>{MANUAL.nota}</p>
            <div className={h.acao}>
              <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
            </div>
          </div>
        </section>

        {/* ═══════════════ DEPOIS DO MAPA: SEU DIA ═══════════════════════════ */}
        <section className={h.secao} aria-labelledby="home-seu-dia">
          <div className={`${h.ctr} ${h.seuDia}`}>
            <div className={h.seuDiaTexto}>
              <span className={h.eyebrow}>{SEU_DIA.eyebrow}</span>
              <h2 id="home-seu-dia" className={h.h2}>Depois do mapa: <em>seu dia, todo dia</em></h2>
              <p className={h.frase}>{SEU_DIA.frase}</p>
              {TESTE_SEU_DIA_ATIVO && <p className={h.teste}>{SEU_DIA.teste}</p>}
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
              <p className={h.h2Sub}>{FAQ_SUB}</p>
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
              {CTA_FINAL.titulo}{' '}
              <em>{CTA_FINAL.destaque}</em>
            </h2>
            <p className={h.ctaSub}>{CTA_FINAL.sub}</p>
            <a href="#quiz" className={h.btn} onClick={abrirQuiz}>{ROTULO_CTA}</a>
            <p className={h.nota}>{CTA_FINAL.nota}</p>
          </div>
        </section>

        {/* ═══════════════ RODAPÉ ═════════════════════════════════════════════ */}
        <footer className={h.rodape}>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={h.rodapeLink}>Instagram {INSTAGRAM_HANDLE}</a>
        </footer>

      </div>
    </>
  );
}
