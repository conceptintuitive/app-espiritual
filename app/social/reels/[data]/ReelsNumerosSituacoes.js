'use client';

// O Reels "Cada número quando…" (lib/reelsNumerosSituacoes.js): 27s, sem voz,
// só a trilha. Título da situação da semana → os 9 números (1 a 9), 2,5s
// cada, número gigante + 1 frase → "Comenta o seu número."
// Tudo é função do tempo t (cenaNumerosSituacoes), nada de relógio: o mesmo t
// dá sempre o mesmo quadro. O roteiro já vem pronto do servidor (só texto).
//   captura: o robô espera window.__pronto e chama window.__quadro(t).
//   normal:  pra assistir (prévia): toca em loop, sem som.

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { REELS, escalaCeuNarrado } from '@/lib/reelsAnimacao';
import { cenaNumerosSituacoes, DURACAO_NUMEROS_SITUACOES, NOME_NUMEROS_SITUACOES } from '@/lib/reelsNumerosSituacoes';

const OURO = '#f2c77b';
const TEXTO = '#f3e9da';
const FUNDO = '#07040d';
const SERIF = '"Instrument Serif", Georgia, serif';
const MONO = '"Geist Mono", ui-monospace, monospace';
const FONTES = `
@font-face { font-family: 'Instrument Serif'; font-style: normal; font-weight: 400; src: url(/olho/fonts/instrument-serif-latin-400-normal.woff2) format('woff2'); }
@font-face { font-family: 'Instrument Serif'; font-style: italic; font-weight: 400; src: url(/olho/fonts/instrument-serif-latin-400-italic.woff2) format('woff2'); }
@font-face { font-family: 'Geist Mono'; font-weight: 400; src: url(/olho/fonts/geist-mono-latin-400-normal.woff2) format('woff2'); }
.ic-cookies,nextjs-portal{display:none!important} html,body{margin:0;background:${FUNDO};overflow:hidden}`;

const X = 80;
const LARGURA = REELS.largura - 2 * X;

const Eyebrow = ({ children, cor = OURO, style }) => (
  <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: '0.26em', textTransform: 'uppercase', color: cor, ...style }}>{children}</div>
);

// ── Título da situação ──────────────────────────────────────────────────────

function Titulo({ roteiro, c }) {
  if (!c.titulo) return null;
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 760, opacity: c.titulo, textAlign: 'center' }}>
      <Eyebrow style={{ marginBottom: 30 }}>{NOME_NUMEROS_SITUACOES}</Eyebrow>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 104, lineHeight: 1.08, letterSpacing: '-0.02em', color: TEXTO, textShadow: '0 6px 36px rgba(7,4,13,.9)' }}>
        {roteiro.situacao.titulo}
      </p>
    </div>
  );
}

// ── Os 9 números, um por vez ─────────────────────────────────────────────────

function Numeros({ roteiro, c }) {
  if (c.indice < 0) return null;
  const item = roteiro.numeros[c.indice];
  // entra subindo, sai um pouco antes do próximo (c.saida cresce só no fim da janela)
  const opacidade = Math.min(1, c.entrada) * (1 - c.saida);
  const y = (1 - Math.min(1, c.entrada)) * 50 + c.saida * -30;
  return (
    <div key={item.numero} style={{ position: 'absolute', left: X, width: LARGURA, top: 600, opacity: opacidade, transform: `translateY(${y.toFixed(2)}px)`, textAlign: 'center' }}>
      <div style={{ fontFamily: SERIF, fontSize: 340, lineHeight: 1, color: OURO, textShadow: '0 0 60px rgba(242,199,123,.45)' }}>{item.numero}</div>
      <p style={{ margin: '36px auto 0', maxWidth: 840, fontFamily: SERIF, fontSize: 60, lineHeight: 1.15, color: TEXTO, textShadow: '0 4px 28px rgba(7,4,13,.9)' }}>
        {item.frase}
      </p>
    </div>
  );
}

// ── Fecho ────────────────────────────────────────────────────────────────

function Fecho({ roteiro, c }) {
  if (!c.fecho) return null;
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 800, opacity: c.fecho, transform: `translateY(${(1 - c.fecho) * 20}px)`, textAlign: 'center' }}>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 108, lineHeight: 1.04, letterSpacing: '-0.02em', color: OURO, textShadow: '0 6px 36px rgba(7,4,13,.9)' }}>
        {roteiro.fecho}
      </p>
    </div>
  );
}

// ── Página ─────────────────────────────────────────────────────────────────

const limita = (x) => Math.min(1, Math.max(0, x));

export default function ReelsNumerosSituacoes({ ceu, roteiro, captura, dataRotulo }) {
  const [t, setT] = useState(0);
  const [escala, setEscala] = useState(1);
  const ceuRef = useRef(null);
  const prontoRef = useRef({ ceu: false, fontes: false });

  const marcarPronto = useCallback(() => {
    if (prontoRef.current.ceu && prontoRef.current.fontes) window.__pronto = true;
  }, []);

  useEffect(() => {
    window.__quadro = (tempo) => new Promise((ok) => {
      flushSync(() => setT(tempo));
      requestAnimationFrame(() => requestAnimationFrame(ok));
    });
    const img = ceuRef.current;
    (img?.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => { prontoRef.current.ceu = true; marcarPronto(); });
    Promise.all([
      document.fonts.load(`104px "Instrument Serif"`),
      document.fonts.load(`22px "Geist Mono"`),
    ]).catch(() => {}).then(() => document.fonts.ready).then(() => { prontoRef.current.fontes = true; marcarPronto(); });
  }, [marcarPronto]);

  // Assistir: relógio próprio, em loop.
  useEffect(() => {
    if (captura) return undefined;
    const ajustar = () => setEscala(Math.min(window.innerWidth / REELS.largura, window.innerHeight / REELS.altura, 1));
    ajustar();
    window.addEventListener('resize', ajustar);
    let raf;
    const inicio = performance.now();
    const ciclo = DURACAO_NUMEROS_SITUACOES + 1.5;
    const quadro = (agora) => {
      setT(Math.min(((agora - inicio) / 1000) % ciclo, DURACAO_NUMEROS_SITUACOES));
      raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', ajustar); };
  }, [captura]);

  const c = cenaNumerosSituacoes(t);
  const cheia = { position: 'absolute', top: 0, left: 0, width: REELS.largura, height: REELS.altura };
  const veu = limita(c.titulo * 0.3); // só uma sombra a mais no título; os números leem bem sobre o céu normal
  return (
    <div style={{ position: 'fixed', inset: 0, background: FUNDO, overflow: 'hidden', display: 'flex', alignItems: captura ? 'flex-start' : 'center', justifyContent: captura ? 'flex-start' : 'center' }}>
      <div style={{ position: 'relative', width: REELS.largura, height: REELS.altura, flex: '0 0 auto', overflow: 'hidden', transform: captura ? 'none' : `scale(${escala})`, transformOrigin: 'center center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={ceuRef} src={ceu} alt="" style={{ ...cheia, objectFit: 'cover', transformOrigin: '50% 50%', transform: `scale(${escalaCeuNarrado(t, DURACAO_NUMEROS_SITUACOES)})` }} />
        <div style={{ ...cheia, background: 'linear-gradient(180deg, rgba(7,4,13,.6) 0%, rgba(7,4,13,.2) 16%, rgba(7,4,13,.35) 55%, rgba(7,4,13,.8) 100%)' }} />
        <div style={{ ...cheia, background: 'rgba(7,4,13,.4)', opacity: veu }} />
        <div style={{ position: 'absolute', top: 150, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 24, letterSpacing: '0.32em', color: TEXTO, opacity: 0.85 }}>INTUITIVE CONCEPT</div>
        <div style={{ position: 'absolute', top: 200, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 22, letterSpacing: '0.28em', color: OURO }}>
          {NOME_NUMEROS_SITUACOES.toUpperCase()}{dataRotulo ? ` · ${dataRotulo}` : ''}
        </div>
        <Titulo roteiro={roteiro} c={c} />
        <Numeros roteiro={roteiro} c={c} />
        <Fecho roteiro={roteiro} c={c} />
      </div>
      <style>{FONTES}</style>
    </div>
  );
}
