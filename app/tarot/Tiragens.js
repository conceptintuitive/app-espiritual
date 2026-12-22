'use client';

// "Tiragens" (/tarot): 4 leituras — Sim ou não, 3 cartas e Decisão (as duas
// com o seletor de tema Amor/Trabalho e dinheiro/Você, `temaSelecionavel`
// em lib/tarotTiragens.js#TIRAGENS) e Relacionamento (sem seletor, sempre o
// campo "amor"). Sem IA. A escolha (antes 4 chips, dez/2026 redesenho de
// /tarot) é 4 cartões grandes e clicáveis: leque com o verso das cartas (CSS
// puro, sem imagem nova — uma `.tiragemVerso` por posição da tiragem, com
// `transform: rotate()` crescente a partir do centro pra abrir o leque),
// nome, a `frase` de TIRAGENS (o que a leitura responde) e "Tirar". O clique
// já disparava `tarot_tiragem_tipo` (GA4) antes do redesenho — é como a
// Bianca mede qual tiragem é mais usada; continua disparando aqui.
// Guarda a tiragem do dia no aparelho (por tipo,
// +tema quando houver): reabrir a página no mesmo dia mostra a mesma
// leitura, sem sortear de novo — mas só o sorteio cru (id/posição/invertida);
// `cartasHidratadas` recalcula nome/imagem/elemento/texto na hora de mostrar,
// então uma correção de texto em lib/tarot.js já vale pra tiragem de hoje,
// sem precisar esperar virar o dia. Nas 3 tiragens de mais de 1 carta,
// termina com a síntese "O que as suas cartas dizem juntas" (sinteseDaLeitura);
// Sim ou não não tem (1 carta só). O botão final é sempre <CtaMapa>, que já
// resolve sozinho o texto certo pra quem não tem mapa, tem mapa ou tem
// Manual; o texto ACIMA do botão (ctaDaTiragem) usa o mesmo `estado` de
// useEstadoMapa, pra nunca convidar pra algo que o botão embaixo não faz.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TIRAGENS, TEMAS_TIRAGEM, tirarLeitura, lerTiragemDoDia, salvarTiragemDoDia, ctaDaTiragem, sinteseDaLeitura, cartasHidratadas } from '@/lib/tarotTiragens';
import ImagemCarta from './ImagemCarta';
import CtaMapa, { useEstadoMapa } from '@/app/components/CtaMapa';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

const ROTULO_TEMA = { amor: 'Amor', trabalhoDinheiro: 'Trabalho e dinheiro', voce: 'Você' };

function evento(nome, params = {}) {
  try { window.gtag?.('event', nome, { event_category: 'tarot_tiragens', ...params }); } catch {}
}

export default function Tiragens() {
  const [tipo, setTipo] = useState(null);
  const [tema, setTema] = useState(null);
  const [leitura, setLeitura] = useState(undefined); // undefined = ainda não conferiu o aparelho; sempre no formato cru
  const { estado } = useEstadoMapa();

  useEffect(() => {
    if (!tipo) return;
    if (TIRAGENS[tipo]?.temaSelecionavel && !tema) { setLeitura(undefined); return; }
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
  const precisaDeTema = !!config?.temaSelecionavel && !tema;
  const cartas = leitura ? cartasHidratadas(leitura) : [];
  const sintese = leitura ? sinteseDaLeitura({ tipo: leitura.tipo, tema: leitura.tema, cartas }) : null;

  return (
    <section className={b.bloco} aria-label="Tiragens de tarô">
      <span className={b.eyebrow}>Tiragens</span>
      <p className={b.blocoPergunta}>Qual leitura você quer fazer agora?</p>

      {!tipo && (
        <div className={s.tiragemGrade}>
          {Object.entries(TIRAGENS).map(([id, c]) => (
            <button key={id} type="button" className={s.tiragemCartao} onClick={() => escolherTipo(id)}>
              <span className={s.tiragemLeque} aria-hidden="true">
                {c.posicoes.map((_, i) => (
                  <span
                    key={i}
                    className={s.tiragemVerso}
                    style={{ transform: `rotate(${(i - (c.posicoes.length - 1) / 2) * 10}deg) translateY(${Math.abs(i - (c.posicoes.length - 1) / 2) * 5}px)` }}
                  />
                ))}
              </span>
              <span className={s.tiragemTexto}>
                <span className={s.tiragemNome}>{c.titulo}</span>
                <span className={s.tiragemFrase}>{c.frase}</span>
                <span className={`${b.btn} ${s.tiragemBotao}`} style={{ pointerEvents: 'none' }}>Tirar</span>
              </span>
            </button>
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
              {cartas.map((c, i) => (
                <div key={i}>
                  {c.grupo && (i === 0 || cartas[i - 1].grupo !== c.grupo) && (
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

              {sintese && (
                <div style={{ borderTop: '1px solid var(--linha)', paddingTop: 18 }}>
                  <p className={b.eyebrow} style={{ marginBottom: 10 }}>O que as suas cartas dizem juntas</p>
                  {sintese.map((linha, i) => (
                    <p key={i} className={b.blocoTexto}>{linha}</p>
                  ))}
                </div>
              )}

              <div style={{ borderTop: '1px solid var(--linha)', paddingTop: 18 }}>
                <p className={s.ritual} style={{ fontSize: 17 }}>{ctaDaTiragem(tipo, tema, estado)}</p>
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
