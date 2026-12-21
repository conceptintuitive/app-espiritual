'use client';

// Aviso de cookies (LGPD). Até a pessoa aceitar, GA4/Google Ads ficam em
// consent mode "denied", o pixel do Meta em consent "revoke" e o do TikTok em
// holdConsent (ver app/layout.js). A escolha fica em localStorage `ic_consent`
// ('sim' | 'nao'). Os eventos de compra enviados pelo servidor (CAPI/Events
// API/GA4 MP) não dependem disto.
// Rever a escolha: `abrirPreferenciasCookies()` (botão na Política de Privacidade).
// Compacto (dez/2026, diagnóstico do /comecar: o aviso cobria o botão): uma
// faixa baixa e, enquanto aberto, o body ganha padding-bottom da altura dele,
// então o fim da página sempre dá pra rolar até ficar acima do aviso.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const CHAVE = 'ic_consent';
const EVENTO = 'ic-abrir-cookies';

function aplicar(sim) {
  try {
    window.gtag?.('consent', 'update', {
      ad_storage: sim ? 'granted' : 'denied',
      ad_user_data: sim ? 'granted' : 'denied',
      ad_personalization: sim ? 'granted' : 'denied',
      analytics_storage: sim ? 'granted' : 'denied',
    });
  } catch {}
  try { window.fbq?.('consent', sim ? 'grant' : 'revoke'); } catch {}
  try { if (sim) window.ttq?.grantConsent?.(); else window.ttq?.revokeConsent?.(); } catch {}
}

export function abrirPreferenciasCookies() {
  try { window.dispatchEvent(new Event(EVENTO)); } catch {}
}

export default function AvisoCookies() {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef(null);

  useEffect(() => {
    const ver = () => {
      let v = null;
      try { v = window.localStorage.getItem(CHAVE); } catch {}
      setAberto(v !== 'sim' && v !== 'nao');
    };
    ver();
    const abrir = () => setAberto(true);
    window.addEventListener(EVENTO, abrir);
    return () => window.removeEventListener(EVENTO, abrir);
  }, []);

  // Espaço no fim da página do tamanho do aviso, pra ele nunca cobrir um botão.
  useEffect(() => {
    if (!aberto || !caixa.current) return undefined;
    const body = document.body;
    const antes = body.style.paddingBottom;
    const medir = () => { body.style.paddingBottom = `${(caixa.current?.offsetHeight || 0) + 20}px`; };
    medir();
    window.addEventListener('resize', medir);
    return () => { window.removeEventListener('resize', medir); body.style.paddingBottom = antes; };
  }, [aberto]);

  function escolher(sim) {
    try { window.localStorage.setItem(CHAVE, sim ? 'sim' : 'nao'); } catch {}
    aplicar(sim);
    setAberto(false);
  }

  if (!aberto) return null;

  return (
    <div ref={caixa} className="ic-cookies" role="dialog" aria-live="polite" aria-label="Aviso de cookies">
      <p>
        Cookies para medir visitas. <Link href="/politica-de-privacidade">Saiba mais</Link>
      </p>
      <div className="ic-cookies-botoes">
        <button type="button" className="ic-cookies-nao" onClick={() => escolher(false)}>Só o essencial</button>
        <button type="button" className="ic-cookies-sim" onClick={() => escolher(true)}>Aceitar</button>
      </div>
      <style>{`
        /* Visual da Minha Área (nov/2026): fundo escuro, linha dourada, Geist,
           botões em Geist Mono; "Aceitar" = botão principal dourado. */
        .ic-cookies {
          position: fixed; left: 8px; right: 8px; bottom: calc(8px + env(safe-area-inset-bottom)); z-index: 70;
          max-width: 560px; margin: 0 auto; padding: 8px 8px 8px 14px; border-radius: 14px; box-sizing: border-box;
          background: rgba(14, 8, 24, 0.97); border: 1px solid rgba(242, 199, 123, 0.3); box-shadow: 0 8px 28px rgba(0,0,0,0.5);
          color: #f3e9da; font-family: var(--font-geist-sans), 'Geist', system-ui, sans-serif; font-weight: 300;
          display: flex; flex-wrap: nowrap; align-items: center; gap: 8px;
        }
        .ic-cookies p { margin: 0; flex: 1 1 auto; min-width: 0; font-size: 13px; line-height: 1.35; }
        .ic-cookies a { color: #ffdca0; }
        .ic-cookies-botoes { display: flex; gap: 6px; flex: 0 0 auto; }
        .ic-cookies button { min-height: 34px; padding: 0 12px; border-radius: 999px; cursor: pointer;
          font-family: 'Geist Mono', var(--font-geist-mono), ui-monospace, monospace; font-weight: 400; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; }
        .ic-cookies-nao { background: transparent; color: #f3e9da; border: 1px solid rgba(243, 233, 218, 0.25); }
        .ic-cookies-nao:hover { border-color: #f2c77b; }
        .ic-cookies-sim { background: #f2c77b; color: #1a1020; border: 0; }
        .ic-cookies-sim:hover { background: #ffdca0; }
      `}</style>
    </div>
  );
}
