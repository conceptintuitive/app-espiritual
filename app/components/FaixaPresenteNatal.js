'use client';

// FaixaPresenteNatal — faixa temporária "Presente de última hora" (dez/2026,
// urgente: Natal), no topo de /, /tarot e /resultado/[id]. Some sozinha
// depois de 25/12 às 23h59 de Brasília (presenteNatalAtivo, lib/presenteNatal.js),
// sem deploy. Classes globais puras (mesma técnica do SiteFooter.js), porque
// este componente roda fora do escopo do CSS module de cada página.
//
// Pra onde leva: o fluxo de presente já existe no rodapé de /resultado/[id]
// (botão "Dar um Manual de presente", funciona no Pix e no cartão). Em vez de
// só linkar pra lá e deixar a pessoa caçar o botão, a faixa decide pelo que já
// existe no aparelho (useEstadoMapa): sem mapa → quiz; mapa sem pagar → direto
// pro /resultado; Manual já pago → refaz o mapa (dá pra presentear uma análise
// nova). Em qualquer caso que não seja "aqui mesmo", marca a intenção
// (marcarIntencaoPresente) pra /resultado/[id] abrir o painel sozinho.

import { useEstadoMapa } from './CtaMapa';
import { presenteNatalAtivo, marcarIntencaoPresente } from '@/lib/presenteNatal';

function evento(nome, params = {}) {
  try { window?.gtag?.('event', nome, { event_category: 'presente_natal', ...params }); } catch {}
}

/**
 * @param {{
 *   onAbrirQuizAqui?: (e: Event) => void,     // home: abre o quiz sem navegar
 *   onAbrirPresenteAqui?: () => void,          // /resultado/[id]: abre e rola pro painel desta própria análise
 *   pagoAqui?: boolean,                        // /resultado/[id]: esta análise já foi paga (sem presente nela)
 * }} props
 */
export default function FaixaPresenteNatal({ onAbrirQuizAqui, onAbrirPresenteAqui, pagoAqui = false }) {
  const { estado, id } = useEstadoMapa();
  if (!presenteNatalAtivo()) return null;

  const podeAbrirAqui = !!onAbrirPresenteAqui && !pagoAqui;
  const href = podeAbrirAqui ? '#presente'
    : estado === 'manual' ? '/?refazer=1'
      : estado === 'mapa' ? `/resultado/${id}`
        : '/?quiz=1';

  const onClick = (e) => {
    evento('presente_natal_faixa_clique', { estado: podeAbrirAqui ? 'aqui' : estado });
    if (podeAbrirAqui) {
      e.preventDefault();
      onAbrirPresenteAqui();
      return;
    }
    marcarIntencaoPresente();
    if (estado === 'sem-mapa' && onAbrirQuizAqui) {
      e.preventDefault();
      onAbrirQuizAqui(e);
    }
  };

  return (
    <a href={href} className="faixa-presente-natal" onClick={onClick}>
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
    </a>
  );
}
