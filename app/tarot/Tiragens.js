'use client';

// "Tiragens" (/tarot, fase 2): 4 leituras com mais de uma carta — Sim ou não,
// 3 cartas por tema (amor, trabalho, dinheiro), Decisão (2 caminhos) e
// Relacionamento. Sem IA (lib/tarotTiragens.js). Guarda a tiragem do dia no
// aparelho (por tipo, +tema quando houver): reabrir a página no mesmo dia
// mostra a mesma leitura, sem sortear de novo.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TIRAGENS, TEMAS_TIRAGEM, tirarLeitura, lerTiragemDoDia, salvarTiragemDoDia, ctaDaTiragem } from '@/lib/tarotTiragens';
import ImagemCarta from './ImagemCarta';
import CtaMapa from '@/app/components/CtaMapa';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

const ROTULO_TEMA = { amor: 'Amor', trabalho: 'Trabalho', dinheiro: 'Dinheiro' };

function evento(nome, params = {}) {
  try { window.gtag?.('event', nome, { event_category: 'tarot_tiragens', ...params }); } catch {}
}

export default function Tiragens() {
  const [tipo, setTipo] = useState(null);
  const [tema, setTema] = useState(null);
  const [leitura, setLeitura] = useState(undefined); // undefined = ainda não conferiu o aparelho

  useEffect(() => {
    if (!tipo) return;
    if (tipo === 'tema' && !tema) { setLeitura(undefined); return; }
    setLeitura(lerTiragemDoDia(tipo, tema));
  }, [tipo, tema]);

  function escolherTipo(novoTipo) {
    setTipo(novoTipo);
    setTema(null);
    setLeitura(undefined);
    evento('tarot_tiragem_tipo', { tipo: novoTipo });
  }

  function escolherTema(novoTema) {
    setTema(novoTema);
    evento('tarot_tiragem_tema', { tema: novoTema });
  }

  function tirar() {
    const nova = tirarLeitura(tipo, { tema });
    if (!nova) return;
    salvarTiragemDoDia(nova);
    setLeitura(nova);
    evento('tarot_tiragem_tirar', { tipo, tema: tema || undefined });
  }

  function trocarTiragem() {
    setTipo(null);
    setTema(null);
    setLeitura(undefined);
  }

  const config = tipo ? TIRAGENS[tipo] : null;
  const precisaDeTema = tipo === 'tema' && !tema;

  return (
    <section className={b.bloco} aria-label="Tiragens de tarô">
      <span className={b.eyebrow}>Tiragens</span>
      <p className={b.blocoPergunta}>Qual leitura você quer fazer agora?</p>

      {!tipo && (
        <div className={s.chips}>
          {Object.entries(TIRAGENS).map(([id, c]) => (
            <button key={id} type="button" className={s.chip} onClick={() => escolherTipo(id)}>{c.titulo}</button>
          ))}
        </div>
      )}

      {tipo && (
        <div className={b.blocoResultado} style={{ marginTop: 14 }}>
          <button type="button" className={b.blocoLink} onClick={trocarTiragem}>← Escolher outra tiragem</button>
          <p className={s.ritual} style={{ marginTop: 10 }}>{config.pergunta}</p>

          {precisaDeTema && (
            <div className={s.chips} style={{ marginTop: 14 }}>
              {TEMAS_TIRAGEM.map((t) => (
                <button key={t} type="button" className={s.chip} onClick={() => escolherTema(t)}>{ROTULO_TEMA[t]}</button>
              ))}
            </div>
          )}

          {!precisaDeTema && leitura === undefined && (
            <p className={s.flipDica} style={{ textAlign: 'left', marginTop: 14 }}>Carregando…</p>
          )}

          {!precisaDeTema && leitura === null && (
            <div className={b.blocoAcoes} style={{ marginTop: 14 }}>
              <button type="button" className={b.btn} onClick={tirar}>Tirar as cartas</button>
            </div>
          )}

          {!precisaDeTema && leitura && (
            <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 22 }}>
              {leitura.cartas.map((c, i) => (
                <div key={i}>
                  {c.grupo && (i === 0 || leitura.cartas[i - 1].grupo !== c.grupo) && (
                    <p className={b.eyebrow} style={{ marginBottom: 10 }}>{c.grupo}</p>
                  )}
                  <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <ImagemCarta id={c.id} nome={c.nome} simbolo={c.simbolo} className={s.imagemPequena} />
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <p className={b.blocoFrase} style={{ fontSize: 20 }}>
                        {c.rotulo}: {c.nome}{c.invertida ? ' (invertida)' : ''}
                      </p>
                      <p className={b.blocoTexto}>{c.texto}</p>
                      <Link href={`/tarot/${c.slug}`} className={s.fonteImagem} style={{ display: 'inline-block', marginTop: 6 }}>
                        Ler tudo sobre {c.nome}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}

              <div style={{ borderTop: '1px solid var(--linha)', paddingTop: 18 }}>
                <p className={s.ritual} style={{ fontSize: 17 }}>{ctaDaTiragem(tipo, tema)}</p>
                <div className={b.blocoAcoes} style={{ marginTop: 10 }}>
                  <CtaMapa className={b.btn} origem={`tarot-tiragem-${tipo}${tema ? `-${tema}` : ''}`} />
                </div>
                <p className={s.flipDica} style={{ marginTop: 14 }}>Volte amanhã pra tirar outra leitura.</p>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
