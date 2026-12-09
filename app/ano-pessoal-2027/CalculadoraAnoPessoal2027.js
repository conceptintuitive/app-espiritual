'use client';

// Calculadora do Ano Pessoal 2027 — só dia e mês de nascimento (o ano
// digitado no campo de data não entra na conta: lib/numerologia.js soma
// sempre com 2027). Cálculo e conteúdo (lib/numerologia.js,
// lib/anoPessoal2027.js) importados na hora do clique, como os outros
// blocos interativos do site: nada disso pesa no JS inicial da página.

import { useState } from 'react';
import Link from 'next/link';
import { salvarCeuDados } from '@/lib/ceuDados';
import b from '@/app/blog/blog.module.css';
import a from './anoPessoal2027.module.css';

function evento(nome, params = {}) {
  try { window.gtag?.('event', nome, { event_category: 'ano_pessoal_2027', ...params }); } catch {}
}

const MES_ATUAL_2027 = () => {
  const hoje = new Date();
  return hoje.getFullYear() === 2027 ? hoje.getMonth() + 1 : null;
};

export default function CalculadoraAnoPessoal2027() {
  const [data, setData] = useState('');
  const [res, setRes] = useState(null);
  const [erro, setErro] = useState('');

  async function calcular(e) {
    e.preventDefault();
    if (!data) { setErro('Coloque o dia e o mês do seu nascimento.'); return; }
    setErro('');
    const { resultadoAnoPessoal2027 } = await import('@/lib/anoPessoal2027');
    const r = resultadoAnoPessoal2027(data);
    if (!r) { setErro('Não deu para calcular com essa data.'); return; }
    setRes(r);
    evento('calculo_ano_pessoal', { numero: r.numero });
    try { salvarCeuDados({ nome: '', dataNascimento: data, hora: null, cidade: null }); } catch {}
  }

  function irProQuiz() {
    evento('clique_cta_quiz_2027', { numero: res?.numero });
  }

  async function compartilhar() {
    if (!res) return;
    const texto = `Meu 2027 é Ano ${res.numero}. Descubra o seu:`;
    const url = 'https://intuitiveconcept.com.br/ano-pessoal-2027';
    evento('compartilhar_ano_pessoal_2027', { numero: res.numero });
    try {
      if (navigator.share) {
        await navigator.share({ text: texto, url });
        return;
      }
    } catch {
      return; // cancelou o share nativo
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`, '_blank', 'noopener');
  }

  const mesAtual = MES_ATUAL_2027();

  return (
    <div>
      <form className={a.calculadora} onSubmit={calcular}>
        <div className={a.calcCampos}>
          <label className={a.calcCampo}>
            <span className={a.calcRotulo}>Sua data de nascimento</span>
            <input type="date" className={b.campo} value={data} onChange={(ev) => setData(ev.target.value)} required />
          </label>
          <button type="submit" className={b.btn}>Ver meu Ano Pessoal 2027</button>
        </div>
        <p className={a.calcNota}>Só o dia e o mês entram na conta — o ano que você escolher aqui não muda o resultado.</p>
        {erro && <p className={a.calcErro}>{erro}</p>}
      </form>

      {res && (
        <div className={a.resultado}>
          <span className={a.resultadoNumero} aria-hidden="true">{res.numero}</span>
          <h2 className={a.resultadoTitulo}>{res.titulo}</h2>
          {res.mestreFrase && <p className={a.mestreNota}>{res.mestreFrase}</p>}
          <p className={a.resultadoTema}>{res.tema}</p>

          <ul className={a.blocos}>
            <li className={a.bloco}><span className={a.blocoRotulo}>Amor</span><p className={a.blocoTexto}>{res.amor}</p></li>
            <li className={a.bloco}><span className={a.blocoRotulo}>Trabalho</span><p className={a.blocoTexto}>{res.trabalho}</p></li>
            <li className={a.bloco}><span className={a.blocoRotulo}>Dinheiro</span><p className={a.blocoTexto}>{res.dinheiro}</p></li>
            <li className={a.bloco}><span className={a.blocoRotulo}>Autocuidado</span><p className={a.blocoTexto}>{res.autocuidado}</p></li>
          </ul>

          <h3 style={{ fontFamily: 'var(--serif)', fontSize: 22, margin: '0 0 6px', color: 'var(--texto)' }}>Os seus 12 meses em 2027</h3>
          <ul className={a.tabelaMeses}>
            {res.meses.map((m) => (
              <li key={m.mes} className={`${a.linhaMes} ${m.mes === mesAtual ? a.linhaMesAtual : ''}`}>
                <span className={a.mesNome}>{m.nome}{m.mes === mesAtual ? ' · agora' : ''}</span>
                <span className={a.mesNumero}>{m.numero}</span>
                <span className={a.mesFrase}>{m.frase}</span>
              </li>
            ))}
          </ul>

          <div className={b.ctaFim} style={{ marginTop: 0 }}>
            <p className={b.ctaFimTexto}>Isso é só a numerologia. Veja o que os 5 sistemas dizem sobre o seu 2027.</p>
            <Link href="/?quiz=1" className={b.btn} onClick={irProQuiz}>Ver meu mapa completo</Link>
            <button type="button" className={`${b.btnSec} ${a.compartilhar}`} onClick={compartilhar}>Compartilhar no WhatsApp</button>
          </div>
        </div>
      )}
    </div>
  );
}
