'use client';

// Calculadora da Psicomatriz / Quadrado de Pitágoras — só data de
// nascimento. Cálculo e conteúdo (lib/psicomatriz.js, lib/psicomatrizTextos.js)
// importados na hora do clique, como os outros blocos interativos do site.
// O desenho do card de story (gradeStory.js) só entra se a pessoa clicar em
// compartilhar. Sem oferta do Manual nesta página — só o CTA pro quiz.

import { useState } from 'react';
import Link from 'next/link';
import { salvarCeuDados } from '@/lib/ceuDados';
import b from '@/app/blog/blog.module.css';
import q from './quadrado.module.css';

// Layout clássico do Quadrado de Pitágoras, em colunas: 1-2-3 | 4-5-6 | 7-8-9.
const ORDEM_GRADE = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function evento(nome, params = {}) {
  try { window.gtag?.('event', nome, { event_category: 'quadrado_pitagoras', ...params }); } catch {}
}

export default function CalculadoraQuadrado() {
  const [data, setData] = useState('');
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState('');
  const [compartilhando, setCompartilhando] = useState(false);

  async function calcular(e) {
    e.preventDefault();
    if (!data) { setErro('Coloque a sua data de nascimento.'); return; }
    setErro('');
    const [{ calcularPsicomatriz }, { CASAS, LINHAS_TEXTOS, tierDaLinha, chaveDaCasa }] = await Promise.all([
      import('@/lib/psicomatriz'),
      import('@/lib/psicomatrizTextos'),
    ]);
    const r = calcularPsicomatriz(data);
    if (!r) { setErro('Não deu para calcular com essa data.'); return; }
    setResultado({ ...r, CASAS, LINHAS_TEXTOS, tierDaLinha, chaveDaCasa });
    evento('calculo_quadrado', { primeiro: r.primeiro });
    try { salvarCeuDados({ nome: '', dataNascimento: data, hora: null, cidade: null }); } catch {}
  }

  function irProQuiz() {
    evento('quadrado_cta_quiz');
  }

  async function compartilhar() {
    if (!resultado || compartilhando) return;
    setCompartilhando(true);
    try {
      const { compartilharGrade } = await import('./gradeStory');
      evento('quadrado_compartilhar');
      await compartilharGrade({ grade: resultado.grade, numeros: resultado });
    } catch {
      // cancelado ou sem suporte a canvas/share — sem erro visível, não é crítico
    } finally {
      setCompartilhando(false);
    }
  }

  return (
    <div>
      <form className={q.calculadora} onSubmit={calcular}>
        <div className={q.calcCampos}>
          <label className={q.calcCampo}>
            <span className={q.calcRotulo}>Sua data de nascimento</span>
            <input type="date" className={b.campo} value={data} onChange={(ev) => setData(ev.target.value)} required />
          </label>
          <button type="submit" className={b.btn}>Montar minha Psicomatriz</button>
        </div>
        {erro && <p className={q.calcErro}>{erro}</p>}
      </form>

      {resultado && <Resultado resultado={resultado} onCtaQuiz={irProQuiz} onCompartilhar={compartilhar} compartilhando={compartilhando} />}
    </div>
  );
}

function Resultado({ resultado, onCtaQuiz, onCompartilhar, compartilhando }) {
  const { primeiro, segundo, terceiro, quarto, terceiroNegativo, grade, linhas, CASAS, LINHAS_TEXTOS, tierDaLinha, chaveDaCasa } = resultado;

  return (
    <div>
      <h2>As suas contas, passo a passo</h2>
      <div className={q.contas}>
        <p className={q.contaLinha}><span className={q.contaRotulo}>1º número</span>soma de todos os algarismos da data = {primeiro}</p>
        <p className={q.contaLinha}><span className={q.contaRotulo}>2º número</span>soma dos algarismos do 1º número ({primeiro}) = {segundo}</p>
        <p className={q.contaLinha}>
          <span className={q.contaRotulo}>3º número</span>
          1º número menos 2× o primeiro algarismo do dia{terceiroNegativo ? ` (deu negativo: |−${terceiro}|)` : ''} = {terceiro}
        </p>
        <p className={q.contaLinha}><span className={q.contaRotulo}>4º número</span>soma dos algarismos do 3º número ({terceiro}) = {quarto}</p>
        <p className={q.nota}>Usamos a fórmula original do método, igual para qualquer ano de nascimento. Alguns sites somam 19 pra quem nasceu depois de 2000; essa variante não faz parte do método original.</p>
      </div>

      <h2>A sua grade</h2>
      <div className={q.grade}>
        {ORDEM_GRADE.map((numero) => {
          const qtd = grade[numero] || 0;
          // Layout clássico em colunas (1-2-3 | 4-5-6 | 7-8-9): a coluna é
          // ceil(numero/3), a linha dentro dela é numero - (coluna-1)*3.
          const coluna = Math.ceil(numero / 3);
          const linha = numero - (coluna - 1) * 3;
          return (
            <div key={numero} className={`${q.celula} ${qtd ? '' : q.celulaVazia}`} style={{ gridColumn: coluna, gridRow: linha }}>
              <span className={q.celulaDigitos}>{qtd ? String(numero).repeat(qtd) : '—'}</span>
              <span className={q.celulaTitulo}>{CASAS[numero].titulo}</span>
            </div>
          );
        })}
      </div>

      <h2>O que cada casa mostra</h2>
      <ul className={q.leituras}>
        {ORDEM_GRADE.map((numero) => {
          const qtd = grade[numero] || 0;
          const texto = CASAS[numero].textos[chaveDaCasa(qtd)];
          return (
            <li key={numero} className={q.leitura}>
              <p className={q.leituraTitulo}>{CASAS[numero].titulo}<span className={q.leituraNumero}>{qtd ? `${qtd}×` : 'vazia'}</span></p>
              <p className={q.leituraTexto}>{texto}</p>
            </li>
          );
        })}
      </ul>

      <h2>As 8 linhas</h2>
      <ul className={q.linhas}>
        {Object.entries(LINHAS_TEXTOS).map(([chave, linha]) => (
          <li key={chave} className={q.linha}>
            <span className={q.linhaTitulo}>{linha.titulo} · soma {linhas[chave]}</span>
            <p className={q.linhaTexto}>{linha.textos[tierDaLinha(linhas[chave])]}</p>
          </li>
        ))}
      </ul>

      <div className={b.ctaFim}>
        <p className={b.ctaFimTexto}>A grade é um pedaço. O seu mapa completo cruza numerologia, astrologia, Kin Maia e mais.</p>
        <Link href="/?quiz=1" className={b.btn} onClick={onCtaQuiz}>Ver meu mapa completo</Link>
        <button type="button" className={`${b.btnSec} ${q.compartilhar}`} onClick={onCompartilhar} disabled={compartilhando}>
          {compartilhando ? 'Preparando...' : 'Compartilhar no story'}
        </button>
      </div>
    </div>
  );
}
