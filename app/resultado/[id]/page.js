'use client';

// /resultado/[id] — o Mapa grátis (prévia) + a venda do Manual do seu Mapa.
// Visual da Minha Área desde nov/2026 (resultado.module.css). Oferta única
// (dez/2026, decisão: menos telas e menos coisa concorrendo com a compra
// antes dela — ver CLAUDE.md). Ordem:
//   1. Topo compacto: céu numa faixa pequena (não a tela toda), nome,
//      arquétipo + convergência e tensão do mapa (SinteseMapa compacto)
//   2. Leitura grátis: só a citação (preview_gerado)
//   3. "O que o seu Manual revela": ponto cego, amor e dinheiro — começo
//      real (amor já tem texto da IA desde o quiz) + resto borrado
//      (secoesReveladas, lib/resultadoManual.js)
//   4. A oferta (#comprar), uma só: preço + contador de 24h, Pix na página
//      (PixManual.js, 1 toque) e cartão pelo checkout de sempre, garantia
//   5. Compartilhar, Você também é…, FAQ
//   Rodapé: compatibilidade, presente e refazer o mapa (discretos). O
//   Intuitive Completo anual e o Seu Dia saíram da página — já vêm com o
//   Manual (Complementos.js) e o Seu Dia continua em /seu-dia e nos e-mails
//   (o checkbox do quiz não muda).
// GA4 do funil, igual antes pra comparar conversão: visualizou_resultado →
// resultado_leitura_fim → resultado_oferta_vista (bloco sempre 'completo'
// agora) → clique_comprar (metodo: pix|cartao) → checkout_pix_gerado →
// purchase (servidor). Continua no contador anônimo do quiz (migração 0039,
// lib/quizEtapas.js, contarEtapa): 6 = viu a oferta, 7 = clicou em comprar
// (cartão aqui, Pix em PixManual.js), 8 = Pix gerado (PixManual.js).
// Cartão: o checkout de sempre (/api/criar-checkout-mp, modal de e-mail
// inválido, ?pagamento=recusado, ?pending=true); preço de lib/preco.js +
// contador de 24h. Peso: nada de lib/manualgenerator.js; céu, anjo, Kin,
// ChatAssistente e VoceTambem entram via next/dynamic.
// Oráculo: só abre com ?chat=1 (link do /oraculo); sem o balão flutuante nem
// a abertura automática no fim da página. Exit-intent: removido.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { buscarAnalise } from '@/lib/buscarAnalise';
import { getTopMatches } from '@/lib/compatibilidade';
import { getArquetipoPrincipal } from '@/lib/arquetipoCard';
import BotaoCompartilharStory from '@/app/components/BotaoCompartilharStory';
import { PRECO_MANUAL_JANELA, PRECO_MANUAL_PADRAO, PRECO_MANUAL_INDICACAO } from '@/lib/preco';
import { BONUS_MANUAL, brl } from '@/lib/planos';
import { emailValido } from '@/lib/emailValidacao';
import SiteNav from '@/app/components/SiteNav';
import FaixaPresenteNatal from '@/app/components/FaixaPresenteNatal';
import { consumirIntencaoPresente } from '@/lib/presenteNatal';
import { salvarSeForMeu } from '@/lib/perfilLocal';
import { TESTE_SEU_DIA_ATIVO } from '@/lib/testeSeuDia';
import { rotuloContador, faqResultado, secoesReveladas } from '@/lib/resultadoManual';
import { linkIndicacao } from '@/lib/indicacao';
import { textoMapasFeitos } from '@/lib/mapasFeitos';
import { coletarAtribuicao } from '@/app/components/CapturaAtribuicao';
import { contarEtapa } from '@/app/components/home/contarEtapa';
import { emModoGravacao } from '@/lib/gravacaoMapaVivo';
import { INSTAGRAM_URL, INSTAGRAM_HANDLE } from '@/lib/instagramPublico';
import r from './resultado.module.css';

// Fora do pacote inicial: o céu e a linha anjo/Kin do topo, o Oráculo (só com
// ?chat=1) e o "Você também é…". O "Seu dia de hoje" (lib/seuDia.js) saiu da
// página (dez/2026, oferta única): continua em /seu-dia e no Manual pago.
const CeuFundo = dynamic(() => import('./TopoCeu').then((m) => m.CeuFundo), { ssr: false });
const ExtrasTopo = dynamic(() => import('./TopoCeu').then((m) => m.ExtrasTopo), { ssr: false });
const ChatAssistente = dynamic(() => import('@/app/components/ChatAssistente'), { ssr: false });
const VoceTambem = dynamic(() => import('@/app/components/VoceTambem'), { ssr: false });
const PixManual = dynamic(() => import('./PixManual'), { ssr: false });
// Altura reservada enquanto o bloco carrega, pra leitura não pular pra baixo
// (menor desde o topo compacto, dez/2026).
const SinteseMapa = dynamic(() => import('./SinteseMapa'), { ssr: false, loading: () => <div style={{ minHeight: 280 }} aria-hidden="true" /> });

// ── Helpers ───────────────────────────────────────────────────────────────────
/** Nascimento da análise no formato do perfil local (lib/perfilLocal.js). */
function dadosDaAnalise(a) {
  if (!a?.data_nascimento) return null;
  const temCidade = a.fuso_iana && typeof a.latitude === 'number' && typeof a.longitude === 'number';
  const [cidadeNome, uf] = String(a.local_nascimento || '').split(',').map((x) => x.trim());
  return {
    nome: String(a.nome || '').trim().split(' ')[0],
    dataNascimento: a.data_nascimento,
    hora: /^\d{2}:\d{2}/.test(a.hora_nascimento || '') ? a.hora_nascimento.slice(0, 5) : null,
    cidade: temCidade ? { ibge: a.municipio_ibge ?? null, nome: cidadeNome || '', uf: uf || '', lat: a.latitude, lon: a.longitude, tz: a.fuso_iana } : null,
  };
}

function parseISODate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const [y, m, d] = dateStr.split('-').map((x) => parseInt(x, 10));
  if (!y || !m || !d) return null;
  return { y, m, d };
}

function calcularSigno(dataISO) {
  const p = parseISODate(dataISO);
  if (!p) return '';
  const { m, d } = p;
  if ((m === 3 && d >= 21) || (m === 4 && d <= 19)) return 'Áries';
  if ((m === 4 && d >= 20) || (m === 5 && d <= 20)) return 'Touro';
  if ((m === 5 && d >= 21) || (m === 6 && d <= 20)) return 'Gêmeos';
  if ((m === 6 && d >= 21) || (m === 7 && d <= 22)) return 'Câncer';
  if ((m === 7 && d >= 23) || (m === 8 && d <= 22)) return 'Leão';
  if ((m === 8 && d >= 23) || (m === 9 && d <= 22)) return 'Virgem';
  if ((m === 9 && d >= 23) || (m === 10 && d <= 22)) return 'Libra';
  if ((m === 10 && d >= 23) || (m === 11 && d <= 21)) return 'Escorpião';
  if ((m === 11 && d >= 22) || (m === 12 && d <= 21)) return 'Sagitário';
  if ((m === 12 && d >= 22) || (m === 1 && d <= 19)) return 'Capricórnio';
  if ((m === 1 && d >= 20) || (m === 2 && d <= 18)) return 'Aquário';
  if ((m === 2 && d >= 19) || (m === 3 && d <= 20)) return 'Peixes';
  return '';
}

function reduzirNumero(n) {
  n = Number(n);
  if (!Number.isFinite(n)) return 0;
  while (n > 9 && n !== 11 && n !== 22 && n !== 33) {
    n = String(n).split('').reduce((acc, ch) => acc + (parseInt(ch, 10) || 0), 0);
  }
  return n;
}

function calcularNumeroVida(dataISO) {
  const p = parseISODate(dataISO);
  if (!p) return 0;
  const { y, m, d } = p;
  const soma =
    String(y).split('').reduce((acc, ch) => acc + (parseInt(ch, 10) || 0), 0) +
    String(m).split('').reduce((acc, ch) => acc + (parseInt(ch, 10) || 0), 0) +
    String(d).split('').reduce((acc, ch) => acc + (parseInt(ch, 10) || 0), 0);
  return reduzirNumero(soma);
}

function pickFirstName(nome) {
  const t = (nome ?? '').toString().trim();
  if (!t) return '';
  const first = t.split(' ')[0];
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

const semAspas = (t) => String(t || '').trim().replace(/^["“”']+|["“”']+$/g, '').trim();

function parseJson(txt, montar) {
  if (!txt) return null;
  try { return montar(JSON.parse(txt)); } catch { return null; }
}

function Pagina({ children }) {
  return (
    <div className={r.pagina}>
      <style jsx global>{`html, body { background: #07040d; max-width: 100%; overflow-x: hidden; }`}</style>
      {children}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ResultadoPage() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPending = searchParams.get('pending') === 'true';
  const pagamentoRecusado = searchParams.get('pagamento') === 'recusado';
  const abrirChat = searchParams.get('chat') === '1';

  const [analise, setAnalise] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [processando, setProcessando] = useState(false);
  const [retryCount, setRetryCount]   = useState(0);
  const [retrying,   setRetrying]     = useState(false);
  const [pendingTimedOut, setPendingTimedOut] = useState(false);
  const [pendingRetryKey, setPendingRetryKey] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [statsCount, setStatsCount] = useState(null);
  const [ofertaExpirada, setOfertaExpirada] = useState(false);
  const [presenteAberto, setPresenteAberto] = useState(false);
  const [ehPresente, setEhPresente] = useState(false);
  const [presenteEmail, setPresenteEmail] = useState('');
  const [presenteDe, setPresenteDe] = useState('');
  // Faixa de Natal (dez/2026): quem preencheu o quiz em modo presente chega
  // aqui com o painel de presente já aberto sozinho, rolado até ele.
  const [scrollParaPresente, setScrollParaPresente] = useState(false);
  const presenteRef = useRef(null);
  // Barra fixa do celular: aparece depois do topo, some com o bloco do Manual na tela.
  const [passouTopo, setPassouTopo] = useState(false);
  const [manualNaTela, setManualNaTela] = useState(false);
  // Prova social real (/api/prova-social): "X de cada 10…".
  const [prova, setProva] = useState({ texto: null, depoimentos: [] });
  // Ainda dentro dos 7 dias de preço especial de uma parceira (/api/parceira-da-analise): { nome, preco } | null.
  const [parceira, setParceira] = useState(null);
  // Ainda dentro das 72h do preço especial da campanha "Comece 2027 com o seu
  // Manual" (/api/campanha2027-da-analise): { preco, expiraEm } | null.
  const [campanha2027, setCampanha2027] = useState(null);
  // Ainda dentro das 48h do preço reaberto pelo dia 6 da sequência de quem
  // fez o mapa e não comprou (/api/sequencia-da-analise): { preco, expiraEm } | null.
  const [sequencia, setSequencia] = useState(null);
  // Indicação (/api/indicacao-da-analise, atrás da flag INDICACAO): `ligada`
  // controla se mostra o bloco "Mande pra alguém…"; `indicacao` é
  // { preco, expiraEm } | null, ainda dentro dos 7 dias de preço especial por
  // ter indicado alguém.
  const [indicacaoLigada, setIndicacaoLigada] = useState(false);
  const [indicacao, setIndicacao] = useState(null);
  const [linkIndicacaoCopiado, setLinkIndicacaoCopiado] = useState(false);
  // Link manual de reserva: alguns navegadores internos (Instagram/Facebook)
  // bloqueiam o redirecionamento automático pro Mercado Pago sem gerar erro
  // de JS nenhum — a pessoa só fica parada na mesma página. Guardando a URL
  // aqui garante que sempre exista um link real e clicável como alternativa.
  const [checkoutUrl, setCheckoutUrl] = useState(null);
  const topoRef = useRef(null);
  const manualRef = useRef(null);
  const fimLeituraRef = useRef(null);
  // Modal de e-mail inválido: o Pix guarda aqui como tentar de novo.
  const tentarPixRef = useRef(null);

  // fetch
  useEffect(() => {
    let mounted = true;
    async function buscar() {
      setLoading(true); setErro('');
      try {
        const data = await buscarAnalise(id).catch(() => null);
        if (!data) throw new Error('Resultado não encontrado');
        if (!mounted) return;
        setAnalise(data);
        // Gravação do Reels "Mapa ao vivo" (?gravacao=1): abre esta página de
        // verdade todo domingo, mas não deve contar como visita no GA4/funil.
        if (!emModoGravacao()) try { window?.gtag?.('event', 'visualizou_resultado', { event_category: 'engagement', value: 1 }); } catch {}
        try { window.localStorage.setItem('ic_ultima_analise_id', id); } catch {}
        salvarSeForMeu(dadosDaAnalise(data));
      } catch (e) {
        if (!mounted) return;
        setErro(e?.message || 'Erro ao carregar');
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    }
    if (id) buscar();
    return () => { mounted = false; };
  }, [id]);

  // contador real de análises geradas (prova social) — arredondado pra baixo, sem inventar número
  useEffect(() => {
    let mounted = true;
    fetch('/api/stats')
      .then((res) => res.json())
      .then((data) => { if (mounted) setStatsCount(data?.count ?? null); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  // Preço especial de parceira (7 dias de R$27), se esta análise veio de um
  // link /p/<codigo> e ainda está dentro do prazo. Mesmo cálculo dos 3
  // checkouts (lib/parceiras.js) — nunca mostra um preço diferente do que
  // será cobrado.
  useEffect(() => {
    let mounted = true;
    if (!id) return;
    fetch(`/api/parceira-da-analise?id=${id}`)
      .then((res) => res.json())
      .then((data) => { if (mounted) setParceira(data?.parceira || null); })
      .catch(() => {});
    return () => { mounted = false; };
  }, [id]);

  // Preço especial da campanha "Comece 2027" (72h de R$27), se esta análise
  // recebeu o e-mail. Mesmo cálculo dos 3 checkouts (lib/campanha2027Email.js) —
  // nunca mostra um preço diferente do que será cobrado.
  useEffect(() => {
    let mounted = true;
    if (!id) return;
    fetch(`/api/campanha2027-da-analise?id=${id}`)
      .then((res) => res.json())
      .then((data) => { if (mounted) setCampanha2027(data?.campanha2027 || null); })
      .catch(() => {});
    return () => { mounted = false; };
  }, [id]);

  // Preço reaberto pelo dia 6 da sequência de quem fez o mapa e não comprou
  // (48h de R$27), se esta análise recebeu o e-mail. Mesmo cálculo dos 3
  // checkouts (lib/sequenciaMapa.js) — nunca mostra um preço diferente do
  // que será cobrado.
  useEffect(() => {
    let mounted = true;
    if (!id) return;
    fetch(`/api/sequencia-da-analise?id=${id}`)
      .then((res) => res.json())
      .then((data) => { if (mounted) setSequencia(data?.sequencia || null); })
      .catch(() => {});
    return () => { mounted = false; };
  }, [id]);

  // Indicação (lib/indicacao.js, atrás da flag INDICACAO): `ligada` mostra o
  // bloco de convite "Mande pra alguém…"; `indicacao` é o preço especial
  // enquanto a janela de 7 dias por ter indicado alguém estiver ativa. Mesmo
  // cálculo dos 3 checkouts — nunca mostra um preço diferente do cobrado.
  useEffect(() => {
    let mounted = true;
    if (!id) return;
    fetch(`/api/indicacao-da-analise?id=${id}`)
      .then((res) => res.json())
      .then((data) => { if (mounted) { setIndicacaoLigada(!!data?.ligada); setIndicacao(data?.indicacao || null); } })
      .catch(() => {});
    return () => { mounted = false; };
  }, [id]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/prova-social')
      .then((res) => res.json())
      .then((d) => { if (mounted && d) setProva({ texto: d.texto || null, depoimentos: Array.isArray(d.depoimentos) ? d.depoimentos : [] }); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  // polling de confirmação de pagamento — só ativa com ?pending=true (retorno do PIX/MP)
  useEffect(() => {
    if (!isPending || !id) return;
    setPendingTimedOut(false);
    let mounted = true;
    let timer = null;
    let attempts = 0;
    const maxAttempts = 30; // 30 x 4s ≈ 2 minutos

    async function checkPayment() {
      try {
        const data = await buscarAnalise(id);
        if (!mounted) return;
        if (data?.payment_status === 'paid') {
          router.replace(`/manual/${id}`);
          return;
        }
      } catch {}

      if (!mounted) return;
      attempts += 1;
      if (attempts >= maxAttempts) {
        setPendingTimedOut(true);
        return;
      }
      timer = setTimeout(checkPayment, 4000);
    }

    checkPayment();

    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [isPending, id, router, pendingRetryKey]);

  // derived
  const signoFinal = useMemo(() => {
    if (!analise) return '';
    return analise.signo || calcularSigno(analise.data_nascimento);
  }, [analise]);

  const numeroVidaFinal = useMemo(() => {
    if (!analise) return 0;
    return analise.numero_vida || calcularNumeroVida(analise.data_nascimento);
  }, [analise]);

  const amorParsed = useMemo(() => parseJson(analise?.amor_gerado, (p) => ({ headline: p?.headline || null, pattern: p?.pattern || null })), [analise]);

  // "O que o seu Manual revela" (abaixo) só usa amor_gerado de verdade — ponto
  // cego e dinheiro nunca têm texto da IA antes do pagamento (secoesReveladas,
  // lib/resultadoManual.js). diagnostico_gerado/arquetipos_gerado não entram
  // mais nesta página desde a oferta única (dez/2026): não faz sentido esperar
  // por eles aqui.
  const amorPronto = Boolean(analise?.amor_gerado);

  const compatTeaser = useMemo(() => {
    if (!signoFinal) return null;
    const matches = getTopMatches(signoFinal, 1);
    return matches[0] || null;
  }, [signoFinal]);

  const dados = useMemo(() => dadosDaAnalise(analise), [analise]);

  // polling — refetch até amor_gerado chegar (até 22 tentativas × 4s ≈ 90s;
  // dez/2026: chamarClaude pode regenerar 1x quando acha problema de estilo,
  // quase dobrando o tempo da seção mais lenta — ver REGRA_VOCABULARIO).
  const MAX_RETRIES_IA = 22;
  useEffect(() => {
    if (!analise || amorPronto || retryCount >= MAX_RETRIES_IA) return;
    setRetrying(true);
    const timer = setTimeout(async () => {
      try {
        const data = await buscarAnalise(id);
        if (data) setAnalise(data);
      } catch {}
      setRetryCount(c => c + 1);
      setRetrying(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, [analise, retryCount, id, amorPronto]);

  // Barra fixa do celular: topo fora da tela e o bloco do Manual fora da tela.
  useEffect(() => {
    if (!analise) return;
    const topo = topoRef.current, manual = manualRef.current;
    if (!topo || !manual) return;
    const obsTopo = new IntersectionObserver(([e]) => setPassouTopo(!e.isIntersecting), { threshold: 0 });
    const obsManual = new IntersectionObserver(([e]) => setManualNaTela(e.isIntersecting), { threshold: 0 });
    obsTopo.observe(topo);
    obsManual.observe(manual);
    return () => { obsTopo.disconnect(); obsManual.disconnect(); };
  }, [analise]);

  // Vindo do cadeado da Minha Área (/resultado/<id>#comprar): o conteúdo só
  // aparece depois do fetch, então o navegador não acha a âncora sozinho.
  useEffect(() => {
    if (!analise || typeof window === 'undefined' || window.location.hash !== '#comprar') return;
    const t = setTimeout(() => manualRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    return () => clearTimeout(t);
  }, [analise]);

  // Funil no GA4 (1x por visita cada), igual antes da oferta única (dez/2026)
  // pra comparar a conversão antes/depois sem perder o histórico:
  //   resultado_leitura_fim  — fim da leitura grátis (agora: logo depois do
  //                            parágrafo + "o que o Manual revela")
  //   resultado_oferta_vista — a oferta do Manual entrou na tela (bloco
  //                            sempre 'completo' agora — só existe uma)
  // Separa "não leu até o fim" de "leu e não viu a oferta" de "viu e não clicou".
  // (A análise é recarregada enquanto a IA termina; a ref segura o "1x por visita".)
  const funilRef = useRef({ leitura: false, oferta: false });
  useEffect(() => {
    if (!analise) return;
    // Gravação do Reels "Mapa ao vivo" (?gravacao=1): não monta os observers
    // deste funil, pra nunca contar leitura/oferta vista.
    if (emModoGravacao()) return;
    const obs = [];
    const fim = fimLeituraRef.current;
    if (fim && !funilRef.current.leitura) {
      const o = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting || funilRef.current.leitura) return;
        funilRef.current.leitura = true;
        try { window?.gtag?.('event', 'resultado_leitura_fim', { event_category: 'engagement' }); } catch {}
        o.disconnect();
      });
      o.observe(fim);
      obs.push(o);
    }
    const ofertas = [[manualRef.current, 'completo']].filter(([el]) => el);
    const o2 = new IntersectionObserver((entradas) => {
      const e = entradas.find((x) => x.isIntersecting);
      if (!e || funilRef.current.oferta) return;
      funilRef.current.oferta = true;
      const bloco = ofertas.find(([el]) => el === e.target)?.[1] || 'completo';
      const pago = analise.payment_status === 'paid';
      try { window?.gtag?.('event', 'resultado_oferta_vista', { event_category: 'engagement', bloco, pago }); } catch {}
      if (!pago) contarEtapa(6); // viu a oferta do Manual (funil do quiz, migração 0039)
      o2.disconnect();
    }, { threshold: 0.2 });
    ofertas.forEach(([el]) => o2.observe(el));
    obs.push(o2);
    return () => obs.forEach((o) => o.disconnect());
  }, [analise]);

  // Faixa de Natal: o quiz em modo presente (lib/presenteNatal.js) marca a
  // intenção antes de criar esta análise nova — abre o painel sozinho, sem
  // precisar caçar o botão no rodapé. Só faz sentido sem pagar ainda (quem já
  // pagou esta análise não pode mais presenteá-la).
  useEffect(() => {
    if (!analise || analise.payment_status === 'paid') return;
    if (!consumirIntencaoPresente()) return;
    setPresenteAberto(true);
    setEhPresente(true);
    setScrollParaPresente(true);
  }, [analise]);

  // Rola até o painel de presente algumas vezes num intervalo curto: a página
  // ainda está montando seções via next/dynamic (VoceTambem, PixManual…) quando
  // isso dispara, e cada uma que entra empurra o painel pra baixo — uma
  // chamada só de scrollIntoView vira "achismo" de onde ele vai estar.
  useEffect(() => {
    if (!scrollParaPresente || !presenteAberto) return;
    let tentativas = 0;
    const rolar = () => presenteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    rolar();
    // setScrollParaPresente(false) só depois das tentativas, não antes: mudar o
    // estado de cara re-roda este efeito e a limpeza (clearInterval) do run
    // anterior mata o intervalo quase na hora, antes de qualquer retry valer.
    const t = setInterval(() => {
      tentativas += 1;
      rolar();
      if (tentativas >= 5) { clearInterval(t); setScrollParaPresente(false); }
    }, 300);
    return () => clearInterval(t);
  }, [scrollParaPresente, presenteAberto]);

  // Instrumentação: profundidade de rolagem — pra saber até onde a pessoa lê
  // antes de desistir. Cada marco dispara só 1x por visita.
  const firedDepthRef = useRef(new Set());
  useEffect(() => {
    if (!analise) return;
    // Gravação do Reels "Mapa ao vivo" (?gravacao=1): sem listener de scroll.
    if (emModoGravacao()) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const doc = document.documentElement;
        const scrollable = (doc.scrollHeight || 0) - doc.clientHeight;
        const percent = scrollable > 0 ? Math.min(100, Math.round((window.scrollY / scrollable) * 100)) : 0;
        [25, 50, 75, 100].forEach((marco) => {
          if (percent >= marco && !firedDepthRef.current.has(marco)) {
            firedDepthRef.current.add(marco);
            try {
              window?.gtag?.('event', 'resultado_scroll_depth', { event_category: 'engagement', percent: marco });
            } catch {}
          }
        });
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [analise]);

  // contador de urgência — ancorado no created_at real da análise (igual em
  // qualquer aparelho/sessão) em vez de "15min a partir de quando abriu a
  // página", que resetava sozinho e nunca mudava o preço de verdade. Com a
  // campanha "Comece 2027" ativa, o prazo passa a ser o dela (72h a partir do
  // e-mail, campanha2027.expiraEm); sem ela, mas com o e-mail do dia 6 da
  // sequência (48h, sequencia.expiraEm); sem nenhum dos dois, as 24h normais
  // — e por isso ofertaExpirada agora pode voltar a false quando o prazo
  // certo chega (antes era só true, porque o prazo nunca mudava depois de
  // calculado).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let deadline;
    if (campanha2027?.expiraEm) {
      deadline = new Date(campanha2027.expiraEm).getTime();
    } else if (sequencia?.expiraEm) {
      deadline = new Date(sequencia.expiraEm).getTime();
    } else if (analise?.created_at) {
      const DURACAO_MS = 24 * 60 * 60 * 1000; // 24 horas — preço vale só no dia em que a análise foi gerada
      deadline = new Date(analise.created_at).getTime() + DURACAO_MS;
    } else {
      return;
    }
    const tick = () => {
      const rest = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setSecondsLeft(rest);
      setOfertaExpirada(rest <= 0);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [analise?.created_at, campanha2027?.expiraEm, sequencia?.expiraEm]);

  const countdownLabel = useMemo(() => rotuloContador(secondsLeft), [secondsLeft]);

  // compra
  const handleShareWhatsapp = () => {
    if (!emModoGravacao()) try { window?.gtag?.('event', 'compartilhar_whatsapp', { event_category: 'engagement' }); } catch {}
    const shareUrl = `${window.location.origin}/?utm_source=whatsapp_share&utm_medium=referral`;
    const text = `Acabei de fazer meu mapa (numerologia + astrologia) e o resultado foi certeiro ✨🔮 Faz o seu grátis aqui: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  // Indicação (lib/indicacao.js, atrás da flag INDICACAO): quando alguém faz
  // o próprio mapa por este link, você ganha o Manual por R$17 por 7 dias.
  const handleShareIndicacao = () => {
    if (!emModoGravacao()) try { window?.gtag?.('event', 'indicacao_compartilhar', { event_category: 'engagement' }); } catch {}
    const shareUrl = linkIndicacao(window.location.origin, id);
    const text = `Acabei de fazer meu mapa (numerologia + astrologia) na Intuitive Concept. Faz o seu grátis aqui: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleCopiarLinkIndicacao = async () => {
    if (!emModoGravacao()) try { window?.gtag?.('event', 'indicacao_copiar_link', { event_category: 'engagement' }); } catch {}
    const link = linkIndicacao(window.location.origin, id);
    try {
      await navigator.clipboard.writeText(link);
      setLinkIndicacaoCopiado(true);
      setTimeout(() => setLinkIndicacaoCopiado(false), 2000);
    } catch {}
  };

  // Quando criar-checkout-mp recusa por e-mail inválido salvo na análise
  // (ver app/api/criar-checkout-mp/route.js), guarda a mensagem aqui em vez
  // do alert() genérico — o modal abaixo deixa corrigir sem refazer o quiz.
  const [emailCorrecaoInfo, setEmailCorrecaoInfo] = useState(null);
  const [novoEmailInput, setNovoEmailInput] = useState('');

  const handleComprar = async (emailCorrigido) => {
    if (ehPresente && !emailValido(presenteEmail)) {
      alert('Digite um email válido pra quem vai receber o presente.');
      return;
    }
    setProcessando(true);
    // Antes era hardcoded (47/97) — divergia do preço real fora da janela.
    // precoAtual já é a fonte de verdade (lib/preco.js) usada no botão/CTA.
    const valorTotal = precoAtual;
    try {
      if (!emModoGravacao()) {
        try { window?.gtag?.('event', 'clique_comprar', { event_category: 'conversion', metodo: 'cartao', value: valorTotal, currency: 'BRL' }); } catch {}
        try { window?.fbq?.('track', 'InitiateCheckout', { value: valorTotal, currency: 'BRL' }); } catch {}
      }
      contarEtapa(7); // clicou em comprar (funil do quiz, migração 0039)
      const response = await fetch('/api/criar-checkout-mp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analiseId: id,
          ...(ehPresente && { presenteEmail: presenteEmail.trim(), presenteDe: presenteDe.trim() }),
          ...(emailCorrigido && { emailCorrigido }),
          // client_id + session_id desta sessão e gclid (só com aceite de cookies)
          atribuicao: await coletarAtribuicao(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data?.error === 'email_invalido') {
          setEmailCorrecaoInfo({ mensagem: data?.mensagem || 'O e-mail salvo parece inválido.' });
          setNovoEmailInput(emailCorrigido || data?.emailAtual || '');
          return;
        }
        throw new Error(data?.details || data?.error || 'Erro ao abrir checkout');
      }
      const url = data?.url || data?.sandbox_url;
      if (!url) throw new Error('Checkout sem URL');
      setEmailCorrecaoInfo(null);
      // Guarda a URL antes de tentar redirecionar: se o redirecionamento
      // automático for bloqueado silenciosamente (sem lançar erro nenhum),
      // o link manual abaixo continua disponível pra pessoa tocar.
      setCheckoutUrl(url);
      window.location.href = url;
      return;
    } catch (e) {
      console.error('Erro no checkout:', e);
      // 10 pessoas clicaram em comprar nos últimos 30 dias e nenhuma gerou
      // mp_preference_id no banco — sem acesso a log de produção, esse evento
      // é o único jeito de ver a mensagem de erro real na próxima vez que
      // isso acontecer.
      if (!emModoGravacao()) try { window?.gtag?.('event', 'erro_checkout', { event_category: 'error', erro: String(e?.message || e).slice(0, 100) }); } catch {}
      alert(e?.message || 'Erro. Tente novamente.');
    } finally { setProcessando(false); }
  };

  const handleConfirmarNovoEmail = () => {
    const trimmed = novoEmailInput.trim();
    if (!emailValido(trimmed)) {
      alert('Digite um e-mail válido.');
      return;
    }
    if (emailCorrecaoInfo?.metodo === 'pix' && tentarPixRef.current) {
      setEmailCorrecaoInfo(null);
      tentarPixRef.current(trimmed);
      return;
    }
    handleComprar(trimmed);
  };

  // PixManual: e-mail salvo inválido → mesmo modal; confirmar gera o Pix de novo.
  const pixEmailInvalido = (info, tentarDeNovo) => {
    tentarPixRef.current = tentarDeNovo;
    setEmailCorrecaoInfo({ mensagem: info?.mensagem || 'O e-mail salvo parece inválido.', metodo: 'pix' });
    setNovoEmailInput(info?.emailAtual || '');
  };

  // Previsão do Ano e Human Design não têm mais compra nenhuma (nov/2026): vêm
  // nos 30 dias do Intuitive Completo que acompanham o Manual, e depois com a
  // assinatura (lib/planos.js). Quem comprou antes continua com acesso.

  // loading / erro
  if (loading) {
    return (
      <Pagina>
        <div className={r.centro}>
          <div className={r.spinner} />
          <p className={r.texto}>Carregando seu Mapa…</p>
        </div>
      </Pagina>
    );
  }

  if (erro || !analise) {
    return (
      <Pagina>
        <div className={r.centro}>
          <h1 className={r.centroTitulo}>Ops…</h1>
          <p className={r.texto}>{erro || 'Erro ao carregar'}</p>
          <button className={r.btn} onClick={() => router.push('/')}>Voltar</button>
        </div>
      </Pagina>
    );
  }

  if (isPending && !pendingTimedOut) {
    return (
      <Pagina>
        <div className={r.centro}>
          <div className={r.spinner} />
          <p className={r.texto}>Confirmando seu pagamento…</p>
          <p className={r.rotulo}>Isso pode levar alguns instantes.</p>
        </div>
      </Pagina>
    );
  }

  if (isPending && pendingTimedOut) {
    return (
      <Pagina>
        <div className={r.centro}>
          <h1 className={r.centroTitulo}>Quase lá…</h1>
          <p className={r.texto} style={{ maxWidth: 460 }}>
            Ainda estamos confirmando seu pagamento — isso pode levar alguns minutos.
            Você também vai receber o link do seu Manual por e-mail assim que for confirmado.
          </p>
          <button className={r.btn} onClick={() => setPendingRetryKey((k) => k + 1)}>
            Verificar de novo
          </button>
          <Link href={`/resultado/${id}`} className={r.link}>Voltar para a oferta</Link>
        </div>
      </Pagina>
    );
  }

  const firstName = pickFirstName(analise.nome);
  const pago = analise.payment_status === 'paid';
  // Mesmo texto e arredondamento da home (dez/2026, lib/mapasFeitos.js):
  // "Mais de N mapas feitos", nunca um número inventado.
  const textoMapas = textoMapasFeitos(statsCount);
  // Preço de verdade, não só visual: depois que a janela de 24h expira, o
  // preço de lançamento acaba de fato — lib/preco.js é a fonte única dessa
  // regra, usada aqui e nos dois checkouts (MP e Stripe), então nunca fica
  // um valor exibido diferente do que é cobrado.
  // Com preço especial de parceira (7 dias de R$27 em vez de 24h), o preço
  // vem pronto do servidor — nunca mostra algo diferente do cobrado.
  const precoAtual = parceira ? parceira.preco : (campanha2027 ? campanha2027.preco : (sequencia ? sequencia.preco : (indicacao ? indicacao.preco : (ofertaExpirada ? PRECO_MANUAL_PADRAO : PRECO_MANUAL_JANELA))));
  const precoTotal = precoAtual;
  const rotuloComprar = `Desbloquear o Manual do seu Mapa · ${brl(precoAtual)}`;
  const arquetipo = signoFinal && numeroVidaFinal
    ? getArquetipoPrincipal({ signo: signoFinal, numeroVida: numeroVidaFinal, objetivoPrincipal: analise.objetivo_principal })
    : null;
  // Oferta única (dez/2026): 3 seções reveladas (ponto cego, amor, dinheiro)
  // em vez da lista das 15 — amor já tem texto real da IA desde o quiz
  // (amor_gerado); ponto cego e dinheiro só ganham o deles depois do
  // pagamento (gerar-manual-completo), então mostram a descrição real da
  // seção, sem fingir ser a frase final.
  const revela = !pago ? secoesReveladas({ signo: signoFinal, numero: numeroVidaFinal, amor: amorParsed }) : [];
  // Manual pago há menos de 30 dias = Seu Dia Completo de cortesia (Termos, seção 5).
  const cortesiaAtiva = pago && analise.paid_at && Date.now() - new Date(analise.paid_at).getTime() < 30 * 86400000;
  const mostrarBarra = !pago && passouTopo && !manualNaTela;

  return (
    <Pagina>
      <SiteNav active="meu-mapa" />
      <FaixaPresenteNatal />

      {/* Pagamento recusado no MP — volta aqui via back_urls.failure */}
      {pagamentoRecusado && (
        <div className={r.banner} role="alert">
          <strong>Seu pagamento não foi aprovado.</strong> Tente outro cartão ou pague com Pix — costuma ser mais rápido e sem recusa.
        </div>
      )}

      {/* ══ 1. TOPO COMPACTO (dez/2026, oferta única) — nome + convergência +
          tensão. O céu é só uma faixa pequena, não a tela toda; o card de
          compartilhar do SinteseMapa foi pro rodapé (compacto). ══ */}
      <header ref={topoRef} className={r.hero}>
        {dados && <CeuFundo dados={dados} />}
        <div className={r.heroVeu} aria-hidden="true" />
        <div className={r.heroConteudo}>
          <div className={r.heroTexto}>
            <span className={r.eyebrow}>Seu Mapa</span>
            <h1 className={`${r.nome} ${firstName.length > 7 ? r.nomeLongo : ''}`}>{firstName || 'Você'}</h1>
            {arquetipo && <p className={r.arquetipo}>{arquetipo.nome}</p>}
            {dados
              ? <ExtrasTopo dados={dados} signo={signoFinal} numero={numeroVidaFinal} />
              : <p className={r.chips}>{[signoFinal, numeroVidaFinal].filter(Boolean).join(' · ')}</p>}
          </div>
          {numeroVidaFinal ? (
            <div className={r.heroNumero} aria-hidden="true">
              <span className={r.numeroGrande}>{numeroVidaFinal}</span>
              <span className={r.rotulo}>Número de vida</span>
            </div>
          ) : null}
        </div>
      </header>

      <main className={r.corpo}>

        {dados && <SinteseMapa dados={dados} id={id} pago={pago} compacto />}

        {/* ══ 2. LEITURA GRÁTIS — 1 parágrafo (dez/2026, oferta única) ══ */}
        <section className={r.secao} aria-labelledby="leitura">
          <div className={r.secaoTopo}>
            <span className={r.eyebrow}>Sua leitura grátis</span>
            <h2 id="leitura" className={r.h2}>{firstName}, olha o que apareceu <em>no seu mapa</em></h2>
          </div>
          {analise.preview_gerado ? (
            <p className={r.citacao}>“{semAspas(analise.preview_gerado)}”</p>
          ) : (retrying || retryCount < MAX_RETRIES_IA) && (
            <div className={r.gerando}>
              <div className={r.spinner} />
              <span>Gerando a sua leitura… leva alguns segundos.</span>
            </div>
          )}
          <div ref={fimLeituraRef} aria-hidden="true" />
        </section>

        {/* ══ 3. O QUE O SEU MANUAL REVELA — 3 seções, começo real + resto borrado ══ */}
        {/* Espera o amor_gerado de verdade (até ~90s de polling) em vez de
            mostrar a descrição genérica da seção e trocar depois sem aviso —
            ninguém vê essa seção "errada" enquanto a IA ainda está terminando. */}
        {!pago && (
          <section className={r.secao} aria-labelledby="revela">
            <div className={r.secaoTopo}>
              <span className={r.eyebrow}>O Manual do seu Mapa</span>
              <h2 id="revela" className={r.h2}>O que o seu Manual <em>revela</em></h2>
            </div>
            {amorPronto || retryCount >= MAX_RETRIES_IA ? (
              <div className={r.linhas}>
                {revela.map((s) => (
                  <div key={s.chave} className={r.linhaLeitura}>
                    <span className={r.rotulo}>{s.rotulo}</span>
                    <p className={r.linhaTitulo}>{s.titulo}</p>
                    <p className={r.texto}>{s.texto}</p>
                    <p className={r.borrado} aria-hidden="true">{s.borrado}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className={r.gerando}>
                <div className={r.spinner} />
                <span>Terminando a sua leitura… leva alguns segundos.</span>
              </div>
            )}
          </section>
        )}

        {/* ══ 4. A OFERTA (#comprar) — uma só, sem concorrência ══ */}
        <section ref={manualRef} id="comprar" className={`${r.secao} ${r.manual}`} aria-labelledby="manual">
          <div className={r.secaoTopo}>
            <span className={r.eyebrow}>{pago ? 'Liberado' : 'O Manual do seu Mapa'}</span>
            <h2 id="manual" className={r.h2}>
              {pago ? <>O seu Manual <em>já está liberado</em></> : <>15 seções escritas <em>só pra {firstName || 'você'}</em></>}
            </h2>
          </div>

          {pago ? (
            <div className={r.oferta}>
              <span className={r.liberado}>Pago · acesso liberado</span>
              <p className={r.texto}>As 15 seções estão prontas pra você ler, quantas vezes quiser.</p>
              <Link className={`${r.btn} ${r.btnLargo}`} href={`/manual/${id}`}>Abrir meu Manual</Link>
              {cortesiaAtiva && <p className={r.nota}>Com ele vêm {BONUS_MANUAL}, sem cobrança e sem renovação automática.</p>}
            </div>
          ) : (
            <div className={r.oferta}>
              <div className={r.precoLinha}>
                {!ofertaExpirada && <span className={r.precoDe}>de R$ {PRECO_MANUAL_PADRAO},00</span>}
                <span className={r.precoPor}>{brl(precoAtual)}</span>
              </div>
              {parceira && <p className={r.contador}>preço especial da {parceira.nome}</p>}
              {!parceira && campanha2027 && !ofertaExpirada && countdownLabel && (
                <p className={r.contador}>
                  R$ {PRECO_MANUAL_JANELA} do e-mail Comece 2027, depois R$ {PRECO_MANUAL_PADRAO} · <strong>{countdownLabel}</strong>
                </p>
              )}
              {!parceira && !campanha2027 && sequencia && !ofertaExpirada && countdownLabel && (
                <p className={r.contador}>
                  R$ {PRECO_MANUAL_JANELA} reaberto por 48h, depois R$ {PRECO_MANUAL_PADRAO} · <strong>{countdownLabel}</strong>
                </p>
              )}
              {/* Sem countdown (a janela é de 7 dias, igual à de parceira) — só o preço especial. */}
              {!parceira && !campanha2027 && !sequencia && indicacao && <p className={r.contador}>preço especial por indicação</p>}
              {!parceira && !campanha2027 && !sequencia && !indicacao && !ofertaExpirada && countdownLabel && (
                <p className={r.contador}>
                  R$ {PRECO_MANUAL_JANELA} só nas primeiras 24h, depois R$ {PRECO_MANUAL_PADRAO} · <strong>{countdownLabel}</strong>
                </p>
              )}
              <p className={r.nota}>Pagamento único, sem mensalidade. O Manual fica com você.</p>
              <p className={r.nota}>Bônus: 30 dias do Intuitive Completo grátis (Seu Dia, Previsão do Ano e Human Design), sem renovação automática.</p>
              {prova.texto && <p className={r.provaReal}>{prova.texto}</p>}
              {/* Pix aqui mesmo (QR + copia-e-cola, 1 toque); cartão pelo checkout de sempre. */}
              <PixManual
                analiseId={id}
                valor={precoTotal}
                incluirTier2={false}
                presente={ehPresente && presenteEmail ? { email: presenteEmail, de: presenteDe } : null}
                onEmailInvalido={pixEmailInvalido}
              />
              <button type="button" className={`${r.btnSec} ${r.btnLargo}`} onClick={() => handleComprar()} disabled={processando}>
                {processando ? 'Abrindo…' : `Pagar com cartão · ${brl(precoTotal)}`}
              </button>
              <p className={r.nota}>Pix: o Manual abre aqui mesmo assim que o pagamento cair. Cartão: o link chega por e-mail em poucos minutos (confira o spam).</p>
              <div className={r.garantia}>
                <span className={r.garantiaTitulo}>Garantia de 7 dias</span>
                <p className={r.nota}>Se o Manual não trouxer clareza real sobre o seu padrão, devolvemos 100%. Sem perguntas.</p>
              </div>
              {textoMapas && <p className={r.prova}>{textoMapas}</p>}
            </div>
          )}
        </section>

        {/* ══ 5. COMPARTILHAR — depois da oferta, não antes ══ */}
        <section className={r.secao} aria-label="Compartilhar">
          <div className={r.fimLinhas}>
            <div className={r.fimLinha}>
              <span className={r.rotulo}>Compartilhar</span>
              <p className={r.linhaTitulo}>O seu número, no story</p>
              <div className={r.compartilhar}>
                <BotaoCompartilharStory analiseId={id} pago={pago} numero={numeroVidaFinal} origem="resultado" className={r.btnSec} />
                <button type="button" className={r.btnSec} onClick={handleShareWhatsapp}>Mandar pra alguém</button>
              </div>
            </div>

            {/* Indicação (lib/indicacao.js, atrás da flag INDICACAO): só pra
                quem ainda não pagou o Manual (quem já comprou não tem com que
                usar o preço especial) */}
            {indicacaoLigada && !pago && (
              <div className={r.fimLinha}>
                <span className={r.rotulo}>Indicação</span>
                <p className={r.linhaTitulo}>Mande pra alguém e ganhe o seu Manual por R$ {PRECO_MANUAL_INDICACAO}</p>
                <p className={r.nota}>Quando alguém fizer o mapa grátis pelo seu link, o Manual do seu Mapa sai por R$ {PRECO_MANUAL_INDICACAO} pra você nos 7 dias seguintes.</p>
                <div className={r.compartilhar}>
                  <button type="button" className={r.btnSec} onClick={handleShareIndicacao}>Mandar pra alguém</button>
                  <button type="button" className={r.btnSec} onClick={handleCopiarLinkIndicacao}>{linkIndicacaoCopiado ? 'Link copiado!' : 'Copiar link'}</button>
                </div>
              </div>
            )}
          </div>
        </section>

        {dados && <VoceTambem dados={dados} atual="resultado" visual="ma" />}

        <section className={r.secao} aria-labelledby="faq">
          <div className={r.secaoTopo}>
            <h2 id="faq" className={r.h2}>Perguntas frequentes</h2>
          </div>
          <div className={r.faq}>
            {faqResultado({ testeAtivo: TESTE_SEU_DIA_ATIVO }).map((f) => (
              <details key={f.q} className={r.faqItem}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ══ RODAPÉ ══ (dez/2026, oferta única) — o Intuitive Completo e o
            Seu Dia saíram da página porque já vêm com o Manual (e o Seu Dia
            continua em /seu-dia e nos e-mails do quiz); compatibilidade,
            presente e refazer o mapa ficam aqui, discretos, sem competir
            com a oferta acima. */}
        <footer className={r.rodape}>
          <p>Precisa de ajuda? <strong>conceptintuitive@gmail.com</strong></p>
          <div className={r.rodapeLinks}>
            {compatTeaser && <Link className={r.link} href="/compatibilidade">Testar compatibilidade com alguém</Link>}
            {!pago && !presenteAberto && (
              <button type="button" className={r.link} onClick={() => { setPresenteAberto(true); setEhPresente(true); }}>
                Dar um Manual de presente
              </button>
            )}
            <Link href="/?refazer=1" className={r.link}>Refazer meu mapa com outros dados</Link>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={r.link}>Instagram {INSTAGRAM_HANDLE}</a>
          </div>
          {!pago && presenteAberto && (
            <div className={r.presente} ref={presenteRef}>
              <span className={r.rotulo}>Dar um Manual de presente</span>
              <p className={r.nota}>O Manual continua sendo sobre os dados que você preencheu; o acesso vai direto pro e-mail abaixo, com uma mensagem de presente.</p>
              <label className={r.presenteCheck}>
                <input type="checkbox" checked={ehPresente} onChange={(e) => setEhPresente(e.target.checked)} />
                <span>É um presente pra outra pessoa</span>
              </label>
              {ehPresente && (
                <>
                  <input type="email" className={r.campo} placeholder="E-mail de quem vai receber" value={presenteEmail} onChange={(e) => setPresenteEmail(e.target.value)} />
                  <input type="text" className={r.campo} placeholder="Seu nome (aparece no e-mail, opcional)" value={presenteDe} onChange={(e) => setPresenteDe(e.target.value)} />
                </>
              )}
              <button type="button" className={r.btnSec} onClick={() => handleComprar()} disabled={processando}>
                {processando ? 'Abrindo…' : ehPresente ? `Comprar de presente · ${brl(precoTotal)}` : rotuloComprar}
              </button>
            </div>
          )}
        </footer>
      </main>

      {/* Oráculo: só com ?chat=1 (link do /oraculo) */}
      {abrirChat && (
        <ChatAssistente analiseId={id} isPaid={false} firstName={firstName} autoOpen nudge={false} precoManual={precoAtual} />
      )}

      {/* Barra fixa do celular */}
      {mostrarBarra && (
        <div className={r.barra}>
          <div className={r.barraPreco}>
            <span className={r.barraValor}>{brl(precoAtual)}</span>
            {!ofertaExpirada && countdownLabel && <span className={r.barraContador}>Esse preço por {countdownLabel}</span>}
          </div>
          <button type="button" className={r.btn} onClick={() => manualRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Ver o Manual
          </button>
        </div>
      )}

      {/* LINK MANUAL DE CHECKOUT — reserva pra quando o redirecionamento
          automático é bloqueado silenciosamente (comum em navegadores
          internos do Instagram/Facebook), sem gerar nenhum erro de JS. */}
      {checkoutUrl && (
        <div className={r.reserva}>
          <span>A tela de pagamento não abriu sozinha?</span>
          <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className={r.link}>Abrir pagamento →</a>
        </div>
      )}

      {/* CORRIGIR E-MAIL — criar-checkout-mp recusou por e-mail inválido salvo */}
      {emailCorrecaoInfo && (
        <div className={r.modalFundo} onClick={() => setEmailCorrecaoInfo(null)}>
          <div className={r.modal} role="dialog" aria-modal="true" aria-labelledby="corrigir-email" onClick={(e) => e.stopPropagation()}>
            <button className={r.fechar} aria-label="Fechar" onClick={() => setEmailCorrecaoInfo(null)}>✕</button>
            <h2 id="corrigir-email" className={r.modalTitulo}>Confere seu e-mail?</h2>
            <p className={r.texto}>{emailCorrecaoInfo.mensagem}</p>
            <input
              type="email"
              className={r.campo}
              value={novoEmailInput}
              onChange={(e) => setNovoEmailInput(e.target.value.trim())}
              placeholder="seu@email.com"
            />
            <button className={`${r.btn} ${r.btnLargo}`} onClick={handleConfirmarNovoEmail} disabled={processando}>
              {processando ? 'Abrindo…' : 'Confirmar e continuar'}
            </button>
          </div>
        </div>
      )}
    </Pagina>
  );
}
