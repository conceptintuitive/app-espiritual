'use client';

// "Tire a sua carta" (topo do /tarot, nov/2026): ritual de tirar 1 carta por
// dia, guardada no aparelho (ic_tarot_hoje) — voltando no mesmo dia, a pessoa
// vê a mesma carta já virada. Sem dado pessoal (não pede data de nascimento).
// Texto do resultado: significado de lib/tarot.js + "Hoje, …" e 1 pergunta de
// lib/tarotReflexao.js (o mesmo texto que o bot usa no Reels, agora também
// aqui, no navegador). Sem IA.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ARCANOS_MAIORES, sortearCarta, slugDoArcano, imagemDaCarta } from '@/lib/tarot';
import { REFLEXAO_ARCANOS } from '@/lib/tarotReflexao';
import { diaBrasilia } from '@/lib/quizEtapas';
import CtaMapa from '@/app/components/CtaMapa';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

const CHAVE = 'ic_tarot_hoje';

function evento(nome, params = {}) {
  try { window.gtag?.('event', nome, { event_category: 'tarot_tire_sua_carta', ...params }); } catch {}
}

function lerSorteioDeHoje() {
  try {
    const raw = window.localStorage.getItem(CHAVE);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (d?.dia !== diaBrasilia()) return null;
    return d;
  } catch {
    return null;
  }
}

function salvarSorteio(d) {
  try { window.localStorage.setItem(CHAVE, JSON.stringify(d)); } catch {}
}

export default function TireSuaCarta() {
  const [sorteio, setSorteio] = useState(undefined); // undefined = ainda não leu o aparelho
  const [virada, setVirada] = useState(false);
  const [compartilhando, setCompartilhando] = useState(false);
  const [imgOk, setImgOk] = useState(true);

  useEffect(() => {
    const d = lerSorteioDeHoje();
    setSorteio(d);
    if (d) setVirada(true);
  }, []);

  function tirarCarta() {
    if (sorteio) return;
    const carta = sortearCarta();
    const perguntaIndex = Math.floor(Math.random() * 3);
    const novo = { dia: diaBrasilia(), id: carta.id, invertida: carta.invertida, perguntaIndex };
    salvarSorteio(novo);
    setSorteio(novo);
    evento('tarot_tirar', { invertida: carta.invertida });
    setTimeout(() => setVirada(true), 60);
  }

  async function compartilhar() {
    if (!sorteio) return;
    setCompartilhando(true);
    evento('tarot_compartilhar');
    try {
      const { compartilharCarta } = await import('./cartaStory');
      const carta = ARCANOS_MAIORES[sorteio.id];
      const r = REFLEXAO_ARCANOS[sorteio.id];
      await compartilharCarta({
        nome: carta.nome,
        invertida: sorteio.invertida,
        pratica: r.pratica,
        imagem: imagemDaCarta(sorteio.id),
      });
    } catch (e) {
      console.error('[tarot compartilhar]', e);
    } finally {
      setCompartilhando(false);
    }
  }

  const carta = sorteio ? ARCANOS_MAIORES[sorteio.id] : null;
  const reflexao = sorteio ? REFLEXAO_ARCANOS[sorteio.id] : null;
  const slug = carta ? slugDoArcano(carta.nome) : null;
  const pergunta = reflexao ? reflexao.perguntas[sorteio.perguntaIndex % reflexao.perguntas.length] : null;

  return (
    <section className={b.bloco} aria-label="Tire a sua carta">
      <span className={b.eyebrow}>Tire a sua carta</span>
      <p className={s.ritual}>Pense numa pergunta ou situação e, quando quiser, escolha uma carta.</p>

      <div className={s.flipWrap}>
        <button
          type="button"
          className={s.flipCard}
          onClick={tirarCarta}
          disabled={!!sorteio}
          aria-label={sorteio ? `Sua carta: ${carta.nome}` : 'Virar carta'}
        >
          <div className={`${s.flipInner} ${virada ? s.flipVirada : ''}`}>
            <div className={`${s.flipFace} ${s.flipVerso}`}>
              <span className={s.flipGlyph}>✦</span>
            </div>
            <div className={`${s.flipFace} ${s.flipFrente}`}>
              {carta && imgOk ? (
                <img src={imagemDaCarta(carta.id)} alt={carta.nome} onError={() => setImgOk(false)} />
              ) : (
                carta && <span className={s.flipSimbolo}>{carta.simbolo}</span>
              )}
            </div>
          </div>
        </button>
      </div>

      {!sorteio && <p className={s.flipDica}>Toque na carta</p>}

      {carta && (
        <div className={b.blocoResultado} style={{ marginTop: 8 }}>
          <p className={b.blocoFrase} style={{ textAlign: 'center' }}>
            {carta.nome}{sorteio.invertida ? ' (invertida)' : ''}
          </p>
          {sorteio.invertida ? (
            <p className={b.blocoTexto} style={{ textAlign: 'center' }}>{carta.sombra}</p>
          ) : (
            <>
              <p className={b.blocoTexto} style={{ textAlign: 'center' }}>{carta.voce}</p>
              <p className={b.blocoTexto} style={{ textAlign: 'center' }}>{carta.conselho}</p>
            </>
          )}
          <p className={s.pratica} style={{ fontSize: 22, textAlign: 'center' }}>{reflexao.pratica}</p>
          <p className={s.pergunta}>{pergunta}</p>

          <div className={b.blocoAcoes} style={{ justifyContent: 'center' }}>
            <Link href={`/tarot/${slug}`} className={b.btnSec} onClick={() => evento('tarot_ler_tudo')}>Ler tudo sobre essa carta</Link>
            <button type="button" className={b.btnSec} onClick={compartilhar} disabled={compartilhando}>
              {compartilhando ? 'Gerando…' : 'Compartilhar'}
            </button>
          </div>
          <div className={b.blocoAcoes} style={{ justifyContent: 'center' }}>
            <CtaMapa className={b.btn} origem="tarot-tire-sua-carta" />
          </div>
          <p className={s.flipDica}>Volte amanhã pra tirar outra carta.</p>
        </div>
      )}
    </section>
  );
}
