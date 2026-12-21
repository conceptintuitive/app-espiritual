'use client';

// Teste de compatibilidade embutido no fim de cada página de par (dez/2026).
// Mesmo motor do /compatibilidade (lib/compatibilidade.js), já pré-preenchido
// com os dois signos da página — a pessoa pode trocar qualquer um dos lados
// pra comparar com outro signo sem sair da página. Carregado via next/dynamic
// (ssr:false) pelas 78 páginas de par: client só aqui, nunca no servidor.

import { useMemo, useState } from 'react';
import { SIGNOS, getCompatibilidade } from '@/lib/compatibilidade';
import c from './TesteCompatibilidade.module.css';

export default function TesteCompatibilidade({ signoA, signoB }) {
  const [a, setA] = useState(signoA);
  const [b, setB] = useState(signoB);
  const resultado = useMemo(() => getCompatibilidade(a, b), [a, b]);

  return (
    <div className={c.caixa}>
      <p className={c.rotulo}>Teste outra combinação</p>
      <div className={c.picker}>
        <select className={c.select} value={a} onChange={(e) => setA(e.target.value)} aria-label="Primeiro signo">
          {SIGNOS.map((s) => <option key={s.nome} value={s.nome}>{s.simbolo} {s.nome}</option>)}
        </select>
        <span className={c.mais} aria-hidden="true">+</span>
        <select className={c.select} value={b} onChange={(e) => setB(e.target.value)} aria-label="Segundo signo">
          {SIGNOS.map((s) => <option key={s.nome} value={s.nome}>{s.simbolo} {s.nome}</option>)}
        </select>
      </div>

      {resultado && (
        <div className={c.resultado}>
          <div className={c.notaLinha}>
            <span className={c.nota}>{resultado.score}%</span>
            <div className={c.barra}><div className={c.barraPreenchida} style={{ width: `${resultado.score}%` }} /></div>
          </div>
          <p className={c.headline}>{resultado.headline}</p>
          <p className={c.corpo}>{resultado.corpo}</p>
        </div>
      )}
    </div>
  );
}
