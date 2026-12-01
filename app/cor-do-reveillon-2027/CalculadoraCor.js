'use client';

// Calculadora da cor do Ano Pessoal 2027 — só data de nascimento (o Ano
// Pessoal não usa hora nem cidade). calcularAnoPessoal (lib/calculos.js) e
// a tabela de cores (lib/reveillon2027.js) importadas na hora, como os
// blocos interativos do blog: nada disso pesa no JS inicial da página.

import { useState } from 'react';
import b from '@/app/blog/blog.module.css';
import r from './reveillon.module.css';

function evento(nome) {
  try { window.gtag?.('event', nome, { event_category: 'reveillon_2027' }); } catch {}
}

export default function CalculadoraCor() {
  const [data, setData] = useState('');
  const [res, setRes] = useState(null);
  const [erro, setErro] = useState('');

  const calcular = async (e) => {
    e.preventDefault();
    if (!data) { setErro('Coloque a sua data de nascimento.'); return; }
    setErro('');
    const [{ calcularAnoPessoal }, { corDoAnoPessoal, NOTA_ANO_CIVIL }] = await Promise.all([
      import('@/lib/calculos'),
      import('@/lib/reveillon2027'),
    ]);
    const anoPessoal = calcularAnoPessoal(data, 2027);
    const cor = corDoAnoPessoal(anoPessoal);
    if (!cor) { setErro('Não deu pra calcular com essa data.'); return; }
    setRes({ anoPessoal, ...cor, nota: NOTA_ANO_CIVIL });
    evento('reveillon_calculo');
  };

  return (
    <form className={r.calculadora} onSubmit={calcular}>
      <div className={r.calcCampos}>
        <label className={r.calcCampo}>
          <span className={r.calcRotulo}>Sua data de nascimento</span>
          <input type="date" className={b.campo} value={data} onChange={(e) => setData(e.target.value)} required />
        </label>
        <button type="submit" className={b.btn}>Ver minha cor em 2027</button>
      </div>
      {erro && <p className={r.calcErro}>{erro}</p>}
      {res && (
        <div className={r.resultado}>
          <span className={r.swatch} style={{ background: res.hex }} aria-hidden="true" />
          <div className={r.resultadoTexto}>
            <p className={r.resultadoCor}>Ano Pessoal {res.anoPessoal}{res.mestre ? ' · Número Mestre' : ''} · {res.cor}</p>
            <p className={r.resultadoTema}>{res.tema}</p>
            <p className={r.resultadoNota}>{res.nota}</p>
          </div>
        </div>
      )}
    </form>
  );
}
