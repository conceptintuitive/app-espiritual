'use client';

// FaixaPresenteNatal — faixa temporária "Presente de última hora" (dez/2026,
// urgente: Natal), no topo de /, /tarot e /resultado/[id]. Some sozinha
// depois de 25/12 às 23h59 de Brasília (presenteNatalAtivo, lib/presenteNatal.js),
// sem deploy. Classes globais puras (mesma técnica do SiteFooter.js), porque
// este componente roda fora do escopo do CSS module de cada página.
//
// Pra onde leva: SEMPRE um quiz novo, em modo presente (lib/presenteNatal.js
// explica por quê — o Manual de presente é sobre os dados de quem vai ganhar,
// nunca sobre os de quem já fez o próprio mapa). Na home, abre o quiz sem
// navegar (`onAbrirQuizAqui`); nas outras páginas, inclusive num /resultado de
// um mapa normal já feito, navega pra home com `?quiz=1` — nunca abre o
// painel de presente do mapa que a página já está mostrando.

import Link from 'next/link';
import { presenteNatalAtivo, marcarIntencaoPresente } from '@/lib/presenteNatal';

function evento(nome, params = {}) {
  try { window?.gtag?.('event', nome, { event_category: 'presente_natal', ...params }); } catch {}
}

/** @param {{ onAbrirQuizAqui?: (e: Event) => void }} props — só a home passa isso */
export default function FaixaPresenteNatal({ onAbrirQuizAqui }) {
  if (!presenteNatalAtivo()) return null;

  const onClick = (e) => {
    evento('presente_natal_faixa_clique');
    marcarIntencaoPresente();
    if (onAbrirQuizAqui) {
      e.preventDefault();
      onAbrirQuizAqui(e);
    }
  };

  return (
    <Link href="/?quiz=1" className="faixa-presente-natal" onClick={onClick}>
      <strong>Presente de última hora:</strong> dê um Manual do Mapa. Chega por e-mail na hora.
      <style jsx global>{`
        .faixa-presente-natal {
          display: block; text-decoration: none; text-align: center; padding: 10px 16px;
          background: rgba(242, 199, 123, 0.1); border-bottom: 1px solid rgba(242, 199, 123, 0.22);
          font-family: var(--font-geist-mono), 'Geist Mono', ui-monospace, monospace;
          font-size: 12px; letter-spacing: 0.04em; color: #f2c77b;
        }
        .faixa-presente-natal:hover { background: rgba(242, 199, 123, 0.16); }
        .faixa-presente-natal strong { color: #fff; font-weight: 600; }
      `}</style>
    </Link>
  );
}
