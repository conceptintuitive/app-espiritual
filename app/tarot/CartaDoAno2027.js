'use client';

// "A carta do seu Ano Pessoal de 2027" (/tarot): data → Ano Pessoal de 2027
// (calcularAnoPessoal, lib/calculos.js) → o Arcano Maior do mesmo número
// (lib/tarotAnoPessoal2027.js, ver a correspondência documentada lá). Grátis:
// nome da carta + o texto da carta + link pra página completa do número
// (/ano-pessoal-2027/N) + o gancho pro Manual. Mesmo padrão dos outros blocos
// interativos (app/tarot/CartaNascimento.js, app/blog/[slug]/BlocoInterativo.js).

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ARCANOS_MAIORES, slugDoArcano, imagemDaCarta } from '@/lib/tarot';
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
  try { window.gtag?.('event', nome, { event_category: 'tarot_carta_ano_2027', ...params }); } catch {}
}

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CartaDoAno2027() {
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');
  const [compartilhando, setCompartilhando] = useState(false);
  const [resultado, setResultado] = useState(null); // { dataNascimento, numero, carta }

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
    const numero = calcularAnoPessoal(data, ANO_ALVO);
    const carta = cartaDoAnoPessoal2027(numero);
    if (!carta) {
      setErro('Não deu pra calcular com essa data.');
      return;
    }
    setErro('');
    salvarSeForMeu({ dataNascimento: data });
    setResultado({ dataNascimento: data, numero, carta });
    evento('tarot_carta_ano2027_calcular', { numero });
  }

  function outraData() {
    setResultado(null);
  }

  function irProManual() {
    evento('tarot_carta_ano2027_cta_manual');
    salvarCeuDados({ nome: '', dataNascimento: resultado.dataNascimento, hora: null, cidade: null });
    window.location.href = '/';
  }

  async function compartilhar() {
    if (!resultado) return;
    setCompartilhando(true);
    evento('tarot_carta_ano2027_compartilhar');
    try {
      const { compartilharCarta } = await import('./cartaStory');
      await compartilharCarta({
        nome: arcano.nome,
        invertida: false,
        pratica: `Ano Pessoal ${resultado.numero} em 2027`,
        imagem: imagemDaCarta(arcano.id),
        rotulo: 'SUA CARTA DE 2027',
        textoCompartilhar: 'Essa é a carta do meu Ano Pessoal de 2027 · intuitiveconcept.com.br/tarot',
      });
    } catch (err) {
      console.error('[tarot carta ano 2027 compartilhar]', err);
    } finally {
      setCompartilhando(false);
    }
  }

  const arcano = resultado ? ARCANOS_MAIORES[resultado.carta.arcanoId] : null;
  const slug = arcano ? slugDoArcano(arcano.nome) : null;

  return (
    <section className={b.bloco} aria-label="A carta do seu Ano Pessoal de 2027">
      <span className={b.eyebrow}>A carta do seu Ano Pessoal de 2027</span>
      <p className={b.blocoPergunta}>Qual Arcano corresponde ao seu Ano Pessoal em 2027?</p>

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
            <button type="submit" className={b.btn}>Ver a minha carta de 2027</button>
          </div>
        </form>
      ) : (
        <div className={b.blocoResultado}>
          <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <ImagemCarta id={arcano.id} nome={arcano.nome} simbolo={arcano.simbolo} className={s.imagemPequena} />
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <p className={b.blocoFrase}>
                Ano Pessoal {resultado.numero}{resultado.carta.mestre && ' (número mestre)'}: {arcano.nome}
              </p>
              <p className={b.blocoTexto}>{resultado.carta.texto}</p>
            </div>
          </div>
          <div className={b.blocoAcoes}>
            <Link href={`/ano-pessoal-2027/${resultado.numero}`} className={b.btnSec} onClick={() => evento('tarot_carta_ano2027_ver_ano')}>
              Ver o significado completo do Ano {resultado.numero}
            </Link>
            <button type="button" className={b.btnSec} onClick={compartilhar} disabled={compartilhando}>
              {compartilhando ? 'Gerando…' : 'Compartilhar'}
            </button>
          </div>
          <div className={b.blocoAcoes}>
            <CtaMapa className={b.btn} onFazer={irProManual} origem="tarot-carta-ano-2027" />
            <button type="button" className={b.blocoLink} onClick={outraData}>Calcular outra data</button>
          </div>
        </div>
      )}
    </section>
  );
}
