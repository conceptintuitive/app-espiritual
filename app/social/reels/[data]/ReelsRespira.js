'use client';

// O Reels RESPIRA (lib/reelsRespira.js): mesma voz, mesmo céu do dia e mesma
// legenda palavra por palavra do narrado/interativo, com um círculo que
// cresce no inspira, para no segura e cai no solta — pela linha do tempo
// real (linha.eventos.fases), não por um valor fixo. Já respira desde o
// quadro 0 (cenaRespiraCirculo com fasesPadrao = dados.cena.fases): antes da
// 1ª fase sincronizada com a fala, toca um ciclo contínuo do mesmo padrão.
// Na "visualizacao", as 3 cores aparecem (uma de cada vez) durante a
// revelação final.
//   captura: o robô chama window.__carregar({ variacao, cena, eventos,
//            palavras, duracao, vozes }) e depois window.__quadro(t).
//   normal:  pra assistir (prévia): toca os trechos de voz cada um no seu
//            segundo (depois de um toque) e repete.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { REELS, escalaCeuNarrado } from '@/lib/reelsAnimacao';
import { blocosDaLegenda, legendaNoTempo } from '@/lib/reelsRoteiro';
import { cenaRespiraCirculo, NOME_VARIACAO_RESPIRA } from '@/lib/reelsRespira';

const OURO = '#f2c77b';
const TEXTO = '#f3e9da';
const FUNDO = '#07040d';
const SERIF = '"Instrument Serif", Georgia, serif';
const MONO = '"Geist Mono", ui-monospace, monospace';
const FONTES = `
@font-face { font-family: 'Instrument Serif'; font-style: normal; font-weight: 400; src: url(/olho/fonts/instrument-serif-latin-400-normal.woff2) format('woff2'); }
@font-face { font-family: 'Instrument Serif'; font-style: italic; font-weight: 400; src: url(/olho/fonts/instrument-serif-latin-400-italic.woff2) format('woff2'); }
@font-face { font-family: 'Geist Mono'; font-weight: 400; src: url(/olho/fonts/geist-mono-latin-400-normal.woff2) format('woff2'); }
.ic-cookies{display:none!important} html,body{margin:0;background:${FUNDO};overflow:hidden}`;

const limita = (x) => Math.min(1, Math.max(0, x));
const NOME_FASE = { inspira: 'Inspira', segura: 'Segura', solta: 'Solta' };

// Zona segura do Reels (a interface do Instagram cobre o topo e o pé): a cena
// fica entre 300 e 1130 e a legenda entre 1180 e 1480 (mesma convenção do
// Reels interativo).
const LEGENDA = { topo: 1180, altura: 300 };

function Legenda({ palavras, blocos, t }) {
  const agora = legendaNoTempo(blocos, palavras, t);
  const b = agora.bloco >= 0 ? blocos[agora.bloco] : null;
  const ultimo = agora.bloco === blocos.length - 1;
  if (!b || (!ultimo && t > palavras[b.ate].fim + 0.4)) return null;
  const entrada = limita((t - b.ini) / 0.12);
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top: LEGENDA.topo, height: LEGENDA.altura, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ margin: 0, textAlign: 'center', fontFamily: SERIF, fontSize: 68, lineHeight: 1.1, letterSpacing: '-0.01em', textShadow: '0 4px 28px rgba(7,4,13,.9)', opacity: entrada, transform: `translateY(${(1 - entrada) * 16}px)` }}>
        {palavras.slice(b.de, b.ate + 1).map((p, k) => {
          const i = b.de + k;
          const falada = i === agora.palavra;
          return (
            <span key={i} style={{ color: falada ? OURO : TEXTO, opacity: falada || i < agora.palavra ? 1 : 0.5, fontStyle: falada ? 'italic' : 'normal' }}>
              {p.texto}{k < b.ate - b.de ? ' ' : ''}
            </span>
          );
        })}
      </p>
    </div>
  );
}

// ── O círculo que respira ────────────────────────────────────────────────

const CENTRO = { x: REELS.largura / 2, y: 620 };
const R_MIN = 190; const R_MAX = 400;

function CirculoRespira({ cena, t }) {
  const estado = cenaRespiraCirculo(cena.eventos, t, cena.fasesPadrao);
  const progresso = estado.progresso ?? 0;
  const r = R_MIN + (R_MAX - R_MIN) * progresso;
  const ativo = estado.fase != null;
  return (
    <div style={{ position: 'absolute', left: CENTRO.x - R_MAX, top: CENTRO.y - R_MAX, width: R_MAX * 2, height: R_MAX * 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{
        position: 'absolute', width: r * 2, height: r * 2, borderRadius: '50%',
        background: `radial-gradient(circle, rgba(242,199,123,${0.1 + 0.35 * (ativo ? 1 : 0.5)}) 0%, rgba(242,199,123,0.04) 70%, transparent 100%)`,
        border: `3px solid rgba(242,199,123,${ativo ? 0.9 : 0.35})`,
        boxShadow: `0 0 ${40 + 60 * progresso}px rgba(242,199,123,${ativo ? 0.35 : 0.12})`,
        transition: 'none',
      }}
      />
      {ativo && (
        <div style={{ position: 'relative', fontFamily: SERIF, fontSize: 56, fontWeight: 600, color: OURO, textShadow: '0 0 24px rgba(242,199,123,.6)' }}>
          {NOME_FASE[estado.fase] || ''}
        </div>
      )}
    </div>
  );
}

// ── Revelação das cores (variação "visualizacao") ──────────────────────────

function Cores({ cena, eventos, t }) {
  const revelacaoIni = eventos.marcas?.cor0;
  if (revelacaoIni == null || t < revelacaoIni - 0.3) return null;
  const entra = limita((t - (revelacaoIni - 0.3)) / 0.4);
  return (
    <div style={{ position: 'absolute', left: 90, right: 90, top: 760, display: 'flex', flexDirection: 'column', gap: 22, opacity: entra, transform: `translateY(${(1 - entra) * 24}px)` }}>
      {cena.cores.map((c, k) => {
        const marca = eventos.marcas?.[`cor${k}`];
        const ja = marca != null && t >= marca;
        return (
          <div key={c.cor} style={{ display: 'flex', alignItems: 'baseline', gap: 16, opacity: ja ? 1 : 0.35 }}>
            <span style={{ fontFamily: SERIF, fontSize: 40, color: OURO, fontStyle: 'italic', minWidth: 160 }}>{c.cor}</span>
            <span style={{ fontFamily: MONO, fontSize: 20, color: TEXTO, lineHeight: 1.4 }}>{c.sentido}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Página ─────────────────────────────────────────────────────────────────

export default function ReelsRespira({ ceu, dados: inicial, captura, dataRotulo }) {
  const [dados, setDados] = useState(inicial);
  const [t, setT] = useState(0);
  const [escala, setEscala] = useState(1);
  const [tocando, setTocando] = useState(false);
  const ceuRef = useRef(null);
  const audiosRef = useRef([]);
  const inicioRef = useRef(0);
  const prontoRef = useRef({ ceu: false, fontes: false });

  const palavras = useMemo(() => dados?.palavras || [], [dados]);
  const blocos = useMemo(() => blocosDaLegenda(palavras), [palavras]);
  const duracao = dados?.duracao || 1;

  const marcarPronto = useCallback(() => {
    if (prontoRef.current.ceu && prontoRef.current.fontes && palavras.length) window.__pronto = true;
  }, [palavras.length]);

  useEffect(() => {
    window.__carregar = (n) => new Promise((ok) => {
      flushSync(() => setDados(n));
      requestAnimationFrame(() => requestAnimationFrame(ok));
    });
    window.__quadro = (tempo) => new Promise((ok) => {
      flushSync(() => setT(tempo));
      requestAnimationFrame(() => requestAnimationFrame(ok));
    });
    const img = ceuRef.current;
    (img?.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => { prontoRef.current.ceu = true; marcarPronto(); });
    Promise.all([
      document.fonts.load(`68px "Instrument Serif"`),
      document.fonts.load(`italic 68px "Instrument Serif"`),
      document.fonts.load(`22px "Geist Mono"`),
    ]).catch(() => {}).then(() => document.fonts.ready).then(() => { prontoRef.current.fontes = true; marcarPronto(); });
  }, [marcarPronto]);

  useEffect(() => { marcarPronto(); }, [marcarPronto]);

  useEffect(() => {
    if (captura || !palavras.length) return undefined;
    const ajustar = () => setEscala(Math.min(window.innerWidth / REELS.largura, window.innerHeight / REELS.altura, 1));
    ajustar();
    window.addEventListener('resize', ajustar);
    let raf;
    inicioRef.current = performance.now();
    const ciclo = duracao + 1.5;
    const tocados = new Set();
    const quadro = (agoraMs) => {
      const tempo = ((agoraMs - inicioRef.current) / 1000) % ciclo;
      if (tempo < 0.05) tocados.clear();
      if (tocando) {
        (dados?.vozes || []).forEach((v, k) => {
          const a = audiosRef.current[k];
          if (a && tempo >= v.inicio && !tocados.has(k)) {
            tocados.add(k);
            a.currentTime = Math.max(0, tempo - v.inicio);
            a.play().catch(() => {});
          }
        });
      }
      setT(tempo);
      raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', ajustar); };
  }, [captura, palavras.length, duracao, tocando, dados]);

  const tocar = () => {
    audiosRef.current.forEach((a) => { if (a) { a.pause(); a.currentTime = 0; } });
    inicioRef.current = performance.now();
    setTocando(true);
  };

  const cheia = { position: 'absolute', top: 0, left: 0, width: REELS.largura, height: REELS.altura };
  const variacao = dados?.variacao;
  const cenaCirculo = useMemo(() => ({ eventos: dados?.eventos, fasesPadrao: dados?.cena?.fases }), [dados]);
  return (
    <div style={{ position: 'fixed', inset: 0, background: FUNDO, overflow: 'hidden', display: 'flex', alignItems: captura ? 'flex-start' : 'center', justifyContent: captura ? 'flex-start' : 'center' }}>
      <div style={{ position: 'relative', width: REELS.largura, height: REELS.altura, flex: '0 0 auto', overflow: 'hidden', transform: captura ? 'none' : `scale(${escala})`, transformOrigin: 'center center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={ceuRef} src={ceu} alt="" style={{ ...cheia, objectFit: 'cover', transformOrigin: '50% 50%', transform: `scale(${escalaCeuNarrado(t, duracao)})` }} />
        <div style={{ ...cheia, background: 'linear-gradient(180deg, rgba(7,4,13,.6) 0%, rgba(7,4,13,.2) 16%, rgba(7,4,13,.35) 55%, rgba(7,4,13,.8) 100%)' }} />
        <div style={{ position: 'absolute', top: 150, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 24, letterSpacing: '0.32em', color: TEXTO, opacity: 0.85 }}>INTUITIVE CONCEPT</div>
        {variacao && (
          <div style={{ position: 'absolute', top: 200, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 22, letterSpacing: '0.28em', color: OURO }}>
            {NOME_VARIACAO_RESPIRA[variacao]?.toUpperCase()}{dataRotulo ? ` · ${dataRotulo}` : ''}
          </div>
        )}
        {dados?.eventos && <CirculoRespira cena={cenaCirculo} t={t} />}
        {variacao === 'visualizacao' && dados?.eventos && dados?.cena && <Cores cena={dados.cena} eventos={dados.eventos} t={t} />}
        {palavras.length > 0 && <Legenda palavras={palavras} blocos={blocos} t={t} />}
      </div>
      {!captura && dados?.vozes?.length > 0 && (
        <>
          {dados.vozes.map((v, k) => <audio key={v.id} ref={(el) => { audiosRef.current[k] = el; }} src={v.audio} preload="auto" />)}
          {!tocando && (
            <button type="button" onClick={tocar} style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', padding: '14px 24px', borderRadius: 999, border: 0, background: OURO, color: '#1a1020', fontFamily: 'monospace', letterSpacing: '.14em', textTransform: 'uppercase', cursor: 'pointer' }}>
              Tocar com som
            </button>
          )}
        </>
      )}
      <style>{FONTES}</style>
    </div>
  );
}
