'use client';

// "As suas cartas" (/tarot, dez/2026): um campo de data + "Ver as minhas
// cartas" juntando num bloco só o que antes eram dois blocos separados —
// a carta de nascimento (lib/tarotNascimento.js, fixa pra vida toda) e a
// carta do Ano Pessoal de 2027 (lib/tarotAnoPessoal2027.js) — já que as
// duas partem da mesma data. Mesmo padrão dos blocos interativos de sempre
// (app/blog/[slug]/BlocoInterativo.js): perfil salvo no aparelho pré-preenche,
// `CtaMapa` no fim. Substitui CartaNascimento.js e CartaDoAno2027.js (fundidos
// aqui no PR do redesenho de /tarot — libs e textos ficam os mesmos, só a UI
// virou uma).

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ARCANOS_MAIORES, imagemDaCarta } from '@/lib/tarot';
import { calcularCartaDeNascimento, CARTA_NASCIMENTO_TEXTO, ganchoCartaNascimento } from '@/lib/tarotNascimento';
import { cartaDoAnoPessoal2027 } from '@/lib/tarotAnoPessoal2027';
import { calcularAnoPessoal } from '@/lib/calculos';
import { lerPerfil, salvarSeForMeu } from '@/lib/perfilLocal';
import { salvarCeuDados } from '@/lib/ceuDados';
import CtaMapa from '@/app/components/CtaMapa';
import ImagemCarta from './ImagemCarta';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

const ANO_ALVO = 2027;

function evento(nome, params = {}) {
  try { window.gtag?.('event', nome, { event_category: 'tarot_cartas_datas', ...params }); } catch {}
}

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CartaDatas() {
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');
  const [compartilhando, setCompartilhando] = useState(false);
  const [resultado, setResultado] = useState(null); // { dataNascimento, nascimento: {arcanoId, conta}, ano: {numero, carta} }

  useEffect(() => {
    const p = lerPerfil();
    if (p?.dataNascimento) setData(p.dataNascimento);
  }, []);

  function calcular(e) {
    e.preventDefault();
    const ano = Number(data.slice(0, 4));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || ano < 1900 || ano > new Date().getFullYear()) {
      setErro('Confira a data de nascimento.');
      return;
    }
    const nascimento = calcularCartaDeNascimento(data);
    const numero = calcularAnoPessoal(data, ANO_ALVO);
    const carta = cartaDoAnoPessoal2027(numero);
    if (!carta) {
      setErro('Não deu pra calcular com essa data.');
      return;
    }
    setErro('');
    salvarSeForMeu({ dataNascimento: data });
    setResultado({ dataNascimento: data, nascimento, ano: { numero, carta } });
    evento('tarot_cartas_datas_calcular');
  }

  function outraData() {
    setResultado(null);
  }

  function irProManual() {
    evento('tarot_cartas_datas_cta_manual');
    salvarCeuDados({ nome: '', dataNascimento: resultado.dataNascimento, hora: null, cidade: null });
    window.location.href = '/';
  }

  async function compartilharAno() {
    if (!resultado) return;
    setCompartilhando(true);
    evento('tarot_cartas_datas_compartilhar_ano');
    try {
      const { compartilharCarta } = await import('./cartaStory');
      await compartilharCarta({
        nome: cartaAno.nome,
        invertida: false,
        pratica: `Ano Pessoal ${resultado.ano.numero} em 2027`,
        imagem: imagemDaCarta(cartaAno.id),
        rotulo: 'SUA CARTA DE 2027',
        textoCompartilhar: 'Essa é a carta do meu Ano Pessoal de 2027 · intuitiveconcept.com.br/tarot',
      });
    } catch (err) {
      console.error('[tarot cartas datas compartilhar]', err);
    } finally {
      setCompartilhando(false);
    }
  }

  const cartaNascimento = resultado ? ARCANOS_MAIORES[resultado.nascimento.arcanoId] : null;
  const cartaAno = resultado ? ARCANOS_MAIORES[resultado.ano.carta.arcanoId] : null;

  return (
    <section className={b.bloco} aria-label="As suas cartas pela data de nascimento">
      <span className={b.eyebrow}>As suas cartas</span>
      <p className={b.blocoPergunta}>Duas leituras pela mesma data: a carta que acompanha a sua vida inteira, e a do seu Ano Pessoal em 2027.</p>

      {!resultado ? (
        <form className={b.blocoForm} onSubmit={calcular}>
          <div className={b.blocoCampos}>
            <label className={b.blocoCampo}>
              <span className={b.blocoRotulo}>Data de nascimento</span>
              <input type="date" className={b.campo} value={data} onChange={(e) => setData(e.target.value)} max={hojeISO()} required />
            </label>
          </div>
          {erro && <p className={b.blocoErro}>{erro}</p>}
          <div className={b.blocoAcoes}>
            <button type="submit" className={b.btn}>Ver as minhas cartas</button>
          </div>
        </form>
      ) : (
        <div className={b.blocoResultado}>
          <div>
            <p className={b.eyebrow} style={{ marginBottom: 10 }}>A carta de nascimento</p>
            <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <ImagemCarta id={cartaNascimento.id} nome={cartaNascimento.nome} simbolo={cartaNascimento.simbolo} className={s.imagemPequena} />
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <p className={b.blocoFrase}>{cartaNascimento.nome}</p>
                <p className={b.blocoTexto}>{CARTA_NASCIMENTO_TEXTO[cartaNascimento.id]}</p>
                <p className={b.blocoTexto}><em>{ganchoCartaNascimento(cartaNascimento.nome)}</em></p>
              </div>
            </div>
            <p className={b.blocoDica} style={{ textTransform: 'none', letterSpacing: 0, marginTop: 10 }}>
              Conta: {resultado.nascimento.conta}{resultado.nascimento.arcanoId === 0 && ' (22 → O Louco)'}
            </p>
          </div>

          <div style={{ borderTop: '1px solid var(--linha)', paddingTop: 18 }}>
            <p className={b.eyebrow} style={{ marginBottom: 10 }}>A carta do Ano Pessoal {resultado.ano.numero} (2027)</p>
            <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <ImagemCarta id={cartaAno.id} nome={cartaAno.nome} simbolo={cartaAno.simbolo} className={s.imagemPequena} />
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <p className={b.blocoFrase}>
                  {cartaAno.nome}{resultado.ano.carta.mestre && ' (número mestre)'}
                </p>
                <p className={b.blocoTexto}>{resultado.ano.carta.texto}</p>
              </div>
            </div>
            <div className={b.blocoAcoes} style={{ marginTop: 10 }}>
              <Link href={`/ano-pessoal-2027/${resultado.ano.numero}`} className={b.btnSec} onClick={() => evento('tarot_cartas_datas_ver_ano')}>
                Ver o significado completo do Ano {resultado.ano.numero}
              </Link>
              <button type="button" className={b.btnSec} onClick={compartilharAno} disabled={compartilhando}>
                {compartilhando ? 'Gerando…' : 'Compartilhar'}
              </button>
            </div>
          </div>

          <div className={b.blocoAcoes} style={{ borderTop: '1px solid var(--linha)', paddingTop: 18 }}>
            <CtaMapa className={b.btn} onFazer={irProManual} origem="tarot-cartas-datas" />
            <button type="button" className={b.blocoLink} onClick={outraData}>Calcular outra data</button>
          </div>
        </div>
      )}
    </section>
  );
}
