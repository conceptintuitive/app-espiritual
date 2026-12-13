'use client';

// O Reels "Por dentro do seu mapa" (lib/reelsMapa.js): 15s, sem voz, só a
// trilha. Gancho → o quiz da home preenchido rápido com um perfil FICTÍCIO →
// "Cruzando os seus 5 sistemas…" → o topo do /resultado → "O que o seu Manual
// revela" com o borrado → "Seu mapa é grátis: link na bio."
// Tudo é função do tempo t (cenaMapa), nada de relógio: o mesmo t dá sempre o
// mesmo quadro. O roteiro já vem pronto do servidor (só texto e números).
//   captura: o robô espera window.__pronto e chama window.__quadro(t).
//   normal:  pra assistir (prévia): toca em loop, sem som.

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { REELS, escalaCeuNarrado } from '@/lib/reelsAnimacao';
import { cenaMapa, DURACAO_MAPA, NOME_MAPA } from '@/lib/reelsMapa';

const OURO = '#f2c77b';
const TEXTO = '#f3e9da';
const SUAVE = 'rgba(243,233,218,.62)';
const LINHA = 'rgba(242,199,123,.28)';
const FUNDO = '#07040d';
const PAINEL = 'rgba(12,7,20,.86)';
const SERIF = '"Instrument Serif", Georgia, serif';
const MONO = '"Geist Mono", ui-monospace, monospace';
const FONTES = `
@font-face { font-family: 'Instrument Serif'; font-style: normal; font-weight: 400; src: url(/olho/fonts/instrument-serif-latin-400-normal.woff2) format('woff2'); }
@font-face { font-family: 'Instrument Serif'; font-style: italic; font-weight: 400; src: url(/olho/fonts/instrument-serif-latin-400-italic.woff2) format('woff2'); }
@font-face { font-family: 'Geist Mono'; font-weight: 400; src: url(/olho/fonts/geist-mono-latin-400-normal.woff2) format('woff2'); }
.ic-cookies,nextjs-portal{display:none!important} html,body{margin:0;background:${FUNDO};overflow:hidden}`;

const limita = (x) => Math.min(1, Math.max(0, x));
// Zona segura (a interface do Instagram cobre o topo, o pé e a coluna da
// direita): tudo entre y 300 e 1500, x 80 e 1000.
const X = 80;
const LARGURA = REELS.largura - 2 * X;

const Eyebrow = ({ children, cor = OURO, style }) => (
  <div style={{ fontFamily: MONO, fontSize: 24, letterSpacing: '0.26em', textTransform: 'uppercase', color: cor, ...style }}>{children}</div>
);

// ── Gancho ─────────────────────────────────────────────────────────────────

function Gancho({ r, c }) {
  if (!c.gancho) return null;
  const [l1, l2] = r.gancho;
  const destaque = String(r.item.valor);
  const i = l1.lastIndexOf(destaque);
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 560, opacity: c.gancho, textAlign: 'center' }}>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 132, lineHeight: 1.02, letterSpacing: '-0.02em', color: TEXTO, textShadow: '0 6px 36px rgba(7,4,13,.9)' }}>
        {l1.slice(0, i)}<em style={{ color: OURO }}>{destaque}</em>{l1.slice(i + destaque.length)}
      </p>
      <p style={{ margin: '56px auto 0', maxWidth: 820, fontFamily: SERIF, fontSize: 70, lineHeight: 1.1, color: TEXTO, opacity: c.ganchoLinha2, transform: `translateY(${(1 - c.ganchoLinha2) * 18}px)`, textShadow: '0 4px 28px rgba(7,4,13,.9)' }}>
        {l2}
      </p>
    </div>
  );
}

// ── Quiz ───────────────────────────────────────────────────────────────────

function Caixa({ children, ativa, style }) {
  return (
    <div style={{ border: `2px solid ${ativa ? OURO : LINHA}`, borderRadius: 18, padding: '22px 28px', background: ativa ? 'rgba(242,199,123,.1)' : 'rgba(255,255,255,.02)', ...style }}>
      {children}
    </div>
  );
}

function Quiz({ r, c, t }) {
  const q = c.quiz;
  if (!q.opacidade) return null;
  const etapa = r.quiz[q.etapa - 1];
  const piscando = Math.floor(t * 2.6) % 2 === 0;
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 340, height: 920, opacity: q.opacidade, background: PAINEL, border: `1px solid ${LINHA}`, borderRadius: 32, padding: '48px 52px', boxSizing: 'border-box', overflow: 'hidden' }}>
      {/* progresso das 4 etapas */}
      <div style={{ height: 6, borderRadius: 3, background: 'rgba(243,233,218,.12)' }}>
        <div style={{ height: 6, borderRadius: 3, background: OURO, width: `${q.progresso * 100}%` }} />
      </div>
      <Eyebrow cor={SUAVE} style={{ marginTop: 30, fontSize: 22 }}>Etapa {q.etapa} de 4</Eyebrow>
      <div style={{ opacity: q.entrada, transform: `translateX(${(1 - q.entrada) * 70}px)` }}>
        <h2 style={{ margin: '22px 0 40px', fontFamily: SERIF, fontWeight: 400, fontSize: 64, lineHeight: 1.08, color: TEXTO }}>{etapa.pergunta}</h2>
        {etapa.opcoes && etapa.opcoes.map((op) => {
          const escolhida = q.escolhida && op === etapa.escolha;
          return (
            <div key={op} style={{ position: 'relative', marginBottom: 20 }}>
              <Caixa ativa={escolhida} style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                <span style={{ width: 30, height: 30, flex: '0 0 30px', borderRadius: '50%', border: `2px solid ${escolhida ? OURO : SUAVE}`, background: escolhida ? OURO : 'transparent', boxShadow: escolhida ? `inset 0 0 0 6px ${FUNDO}` : 'none' }} />
                <span style={{ fontFamily: SERIF, fontSize: 46, color: TEXTO }}>{op}</span>
              </Caixa>
              {op === etapa.escolha && q.toque > 0 && (
                // o toque do dedo: um anel que abre e some
                <span style={{ position: 'absolute', right: 70, top: '50%', width: 90, height: 90, marginTop: -45, borderRadius: '50%', border: `3px solid ${OURO}`, opacity: q.toque, transform: `scale(${0.5 + (1 - q.toque) * 0.9})` }} />
              )}
            </div>
          );
        })}
        {etapa.campos && etapa.campos.map((campo, k) => {
          const n = q.campos[k];
          const digitando = n > 0 && n < campo.valor.length;
          const proximoVazio = n === 0 && (k === 0 || q.campos[k - 1] >= etapa.campos[k - 1].valor.length);
          return (
            <div key={campo.rotulo} style={{ marginBottom: 30 }}>
              <Eyebrow cor={SUAVE} style={{ fontSize: 21, letterSpacing: '0.18em', marginBottom: 12 }}>{campo.rotulo}</Eyebrow>
              <Caixa ativa={digitando || proximoVazio}>
                <span style={{ fontFamily: SERIF, fontSize: 52, color: TEXTO, whiteSpace: 'pre' }}>
                  {campo.valor.slice(0, n) || ' '}
                  {(digitando || proximoVazio) && <span style={{ color: OURO, opacity: piscando ? 1 : 0 }}>|</span>}
                </span>
              </Caixa>
            </div>
          );
        })}
        {etapa.semHora && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 6 }}>
            <span style={{ width: 34, height: 34, borderRadius: 8, border: `2px solid ${q.semHora ? OURO : SUAVE}`, background: q.semHora ? OURO : 'transparent', color: FUNDO, fontFamily: MONO, fontSize: 26, lineHeight: '34px', textAlign: 'center' }}>{q.semHora ? '✓' : ''}</span>
            <span style={{ fontFamily: SERIF, fontSize: 40, color: TEXTO }}>{etapa.semHora}</span>
          </div>
        )}
        {etapa.botao && (
          <div style={{ marginTop: 26, borderRadius: 999, background: OURO, color: '#1a1020', textAlign: 'center', padding: '30px 0', fontFamily: MONO, fontSize: 28, letterSpacing: '0.16em', textTransform: 'uppercase', transform: `scale(${1 - 0.05 * Math.sin(Math.PI * q.botao)})`, boxShadow: q.botao > 0 ? `0 0 ${40 * Math.sin(Math.PI * q.botao)}px rgba(242,199,123,.6)` : 'none' }}>
            {etapa.botao}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Carregando ─────────────────────────────────────────────────────────────

function Carregando({ c, t }) {
  if (!c.carregando) return null;
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 760, opacity: c.carregando, textAlign: 'center' }}>
      <div style={{ width: 96, height: 96, margin: '0 auto 44px', borderRadius: '50%', border: `4px solid ${LINHA}`, borderTopColor: OURO, transform: `rotate(${t * 720}deg)` }} />
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 64, color: TEXTO }}>Cruzando os seus <em style={{ color: OURO }}>5 sistemas</em>…</p>
    </div>
  );
}

// ── Resultado (o topo do /resultado) ───────────────────────────────────────

const entra = (x) => ({ opacity: x, transform: `translateY(${(1 - x) * 24}px)` });

function Resultado({ r, c }) {
  if (!c.resultado) return null;
  const [l0, l1, l2, l3, l4] = c.resultadoLinhas;
  const res = r.resultado;
  const numero = /Número (\d+)/.exec(res.linha)?.[1];
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 420, opacity: c.resultado }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={entra(l0)}>
          <Eyebrow>Seu Mapa</Eyebrow>
          <h1 style={{ margin: '14px 0 0', fontFamily: SERIF, fontWeight: 400, fontSize: 168, lineHeight: 1, letterSpacing: '-0.02em', color: TEXTO }}>{res.nome}</h1>
          <p style={{ ...entra(l1), margin: '10px 0 0', fontFamily: SERIF, fontStyle: 'italic', fontSize: 64, color: OURO }}>{res.arquetipo}</p>
        </div>
        {numero && (
          <div style={{ ...entra(l1), textAlign: 'center', paddingTop: 20 }}>
            <div style={{ fontFamily: SERIF, fontSize: 210, lineHeight: 0.9, color: OURO }}>{numero}</div>
            <Eyebrow cor={SUAVE} style={{ fontSize: 18, letterSpacing: '0.2em', marginTop: 10 }}>Número de vida</Eyebrow>
          </div>
        )}
      </div>
      <p style={{ ...entra(l2), margin: '30px 0 0', fontFamily: MONO, fontSize: 25, letterSpacing: '0.12em', textTransform: 'uppercase', color: TEXTO, opacity: l2 * 0.85 }}>{res.linha}</p>
      {res.cruzou && (
        <div style={{ marginTop: 64, paddingTop: 52, borderTop: `1px solid ${LINHA}` }}>
          <div style={entra(l3)}>
            <Eyebrow>O que o seu mapa cruzou</Eyebrow>
            <p style={{ margin: '22px 0 0', fontFamily: SERIF, fontSize: 66, lineHeight: 1.06, color: TEXTO }}>{res.cruzou.rotulo}</p>
          </div>
          <div style={entra(l4)}>
            <p style={{ margin: '30px 0 0', fontFamily: SERIF, fontStyle: 'italic', fontSize: 92, lineHeight: 1, color: OURO }}>{res.cruzou.nome}</p>
            <p style={{ margin: '20px 0 0', fontFamily: SERIF, fontSize: 48, lineHeight: 1.18, color: TEXTO, opacity: 0.9 }}>{res.cruzou.frase}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── O que o seu Manual revela ──────────────────────────────────────────────

function Revela({ r, c }) {
  if (!c.revela) return null;
  const [l0, ...itens] = c.revelaLinhas;
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 330, opacity: c.revela }}>
      <div style={entra(l0)}>
        <Eyebrow>O Manual do seu Mapa</Eyebrow>
        <h2 style={{ margin: '16px 0 0', fontFamily: SERIF, fontWeight: 400, fontSize: 84, lineHeight: 1.02, color: TEXTO }}>O que o seu Manual <em style={{ color: OURO }}>revela</em></h2>
      </div>
      {r.revela.map((s, k) => (
        <div key={s.chave} style={{ ...entra(itens[k]), marginTop: k ? 30 : 46, paddingTop: 30, borderTop: `1px solid ${LINHA}` }}>
          <Eyebrow style={{ fontSize: 21 }}>{s.rotulo}</Eyebrow>
          <p style={{ margin: '12px 0 0', fontFamily: SERIF, fontSize: 48, lineHeight: 1.08, color: TEXTO }}>{s.titulo}</p>
          <p style={{ margin: '12px 0 0', fontFamily: SERIF, fontSize: 34, lineHeight: 1.25, color: TEXTO, opacity: 0.82 }}>{s.texto}</p>
          {/* o mesmo efeito do .borrado do /resultado: o resto existe, mas fica no Manual */}
          <p aria-hidden="true" style={{ margin: '8px 0 0', fontFamily: SERIF, fontSize: 34, lineHeight: 1.25, color: TEXTO, opacity: 0.7, filter: 'blur(9px)', userSelect: 'none' }}>{s.borrado} {s.borrado}</p>
        </div>
      ))}
    </div>
  );
}

// ── Fecho ──────────────────────────────────────────────────────────────────

function Fecho({ r, c }) {
  if (!c.fecho) return null;
  const [antes, depois] = r.fecho.split(':');
  return (
    <div style={{ position: 'absolute', left: X, width: LARGURA, top: 700, opacity: c.fecho, transform: `translateY(${(1 - c.fecho) * 20}px)`, textAlign: 'center' }}>
      <p style={{ margin: 0, fontFamily: SERIF, fontSize: 128, lineHeight: 1.04, letterSpacing: '-0.02em', color: TEXTO, textShadow: '0 6px 36px rgba(7,4,13,.9)' }}>
        {antes}:<br /><em style={{ color: OURO }}>{depois.trim()}</em>
      </p>
    </div>
  );
}

// ── Página ─────────────────────────────────────────────────────────────────

export default function ReelsMapa({ ceu, roteiro, captura, dataRotulo }) {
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
      document.fonts.load(`86px "Instrument Serif"`),
      document.fonts.load(`italic 86px "Instrument Serif"`),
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
    const ciclo = DURACAO_MAPA + 1.5;
    const quadro = (agora) => {
      setT(Math.min(((agora - inicio) / 1000) % ciclo, DURACAO_MAPA));
      raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', ajustar); };
  }, [captura]);

  const c = cenaMapa(roteiro, t);
  const cheia = { position: 'absolute', top: 0, left: 0, width: REELS.largura, height: REELS.altura };
  // nas telas de "interface" o céu escurece mais, pra ler como o site
  const veu = limita(c.quiz.opacidade + c.resultado + c.revela + c.carregando);
  return (
    <div style={{ position: 'fixed', inset: 0, background: FUNDO, overflow: 'hidden', display: 'flex', alignItems: captura ? 'flex-start' : 'center', justifyContent: captura ? 'flex-start' : 'center' }}>
      <div style={{ position: 'relative', width: REELS.largura, height: REELS.altura, flex: '0 0 auto', overflow: 'hidden', transform: captura ? 'none' : `scale(${escala})`, transformOrigin: 'center center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={ceuRef} src={ceu} alt="" style={{ ...cheia, objectFit: 'cover', transformOrigin: '50% 50%', transform: `scale(${escalaCeuNarrado(t, DURACAO_MAPA)})` }} />
        <div style={{ ...cheia, background: 'linear-gradient(180deg, rgba(7,4,13,.6) 0%, rgba(7,4,13,.2) 16%, rgba(7,4,13,.35) 55%, rgba(7,4,13,.8) 100%)' }} />
        <div style={{ ...cheia, background: 'rgba(7,4,13,.55)', opacity: veu }} />
        <div style={{ position: 'absolute', top: 150, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 24, letterSpacing: '0.32em', color: TEXTO, opacity: 0.85 }}>INTUITIVE CONCEPT</div>
        <div style={{ position: 'absolute', top: 200, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 22, letterSpacing: '0.28em', color: OURO }}>
          {NOME_MAPA.toUpperCase()}{dataRotulo ? ` · ${dataRotulo}` : ''}
        </div>
        {c.etiqueta > 0 && (
          // legível no celular (26px em 1080 ≈ 9,5px na tela): quem assiste sabe que não é cliente
          <div style={{ position: 'absolute', top: 248, left: 0, right: 0, textAlign: 'center', opacity: c.etiqueta }}>
            <span style={{ display: 'inline-block', padding: '8px 22px', border: `1px solid ${OURO}`, borderRadius: 999, background: 'rgba(7,4,13,.75)', fontFamily: MONO, fontSize: 26, letterSpacing: '0.16em', color: TEXTO }}>{roteiro.etiqueta}</span>
          </div>
        )}
        <Gancho r={roteiro} c={c} />
        <Quiz r={roteiro} c={c} t={t} />
        <Carregando c={c} t={t} />
        <Resultado r={roteiro} c={c} />
        <Revela r={roteiro} c={c} />
        <Fecho r={roteiro} c={c} />
      </div>
      <style>{FONTES}</style>
    </div>
  );
}
