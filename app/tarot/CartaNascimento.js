'use client';

// "A sua carta de nascimento" (/tarot): data → Arcano fixo pra vida inteira
// (lib/tarotNascimento.js, sem IA). Grátis: nome da carta + 1 parágrafo;
// o resto é o gancho pro Manual. Mesmo padrão de bloco interativo do blog
// (app/blog/[slug]/BlocoInterativo.js): perfil salvo no aparelho pré-preenche.

import { useEffect, useState } from 'react';
import { ARCANOS_MAIORES, slugDoArcano } from '@/lib/tarot';
import { calcularCartaDeNascimento, CARTA_NASCIMENTO_TEXTO, ganchoCartaNascimento } from '@/lib/tarotNascimento';
import { lerPerfil, salvarSeForMeu } from '@/lib/perfilLocal';
import { salvarCeuDados } from '@/lib/ceuDados';
import CtaMapa from '@/app/components/CtaMapa';
import ImagemCarta from './ImagemCarta';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

function evento(nome, params = {}) {
  try { window.gtag?.('event', nome, { event_category: 'tarot_carta_nascimento', ...params }); } catch {}
}

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CartaNascimento() {
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState(null); // { dataNascimento, arcanoId, conta }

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
    setErro('');
    const { arcanoId, conta } = calcularCartaDeNascimento(data);
    salvarSeForMeu({ dataNascimento: data });
    setResultado({ dataNascimento: data, arcanoId, conta });
    evento('tarot_carta_nascimento_calcular');
  }

  function outraData() {
    setResultado(null);
  }

  function irProManual() {
    evento('tarot_carta_nascimento_cta_manual');
    salvarCeuDados({ nome: '', dataNascimento: resultado.dataNascimento, hora: null, cidade: null });
    window.location.href = '/';
  }

  const carta = resultado ? ARCANOS_MAIORES[resultado.arcanoId] : null;
  const slug = carta ? slugDoArcano(carta.nome) : null;

  return (
    <section className={b.bloco} aria-label="A sua carta de nascimento">
      <span className={b.eyebrow}>A sua carta de nascimento</span>
      <p className={b.blocoPergunta}>Qual Arcano acompanha a sua vida inteira?</p>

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
            <button type="submit" className={b.btn}>Ver minha carta de nascimento</button>
          </div>
        </form>
      ) : (
        <div className={b.blocoResultado}>
          <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <ImagemCarta id={carta.id} nome={carta.nome} simbolo={carta.simbolo} className={s.imagemPequena} />
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <p className={b.blocoFrase}>{carta.nome}</p>
              <p className={b.blocoTexto}>{CARTA_NASCIMENTO_TEXTO[carta.id]}</p>
            </div>
          </div>
          <p className={b.blocoTexto}><em>{ganchoCartaNascimento(carta.nome)}</em></p>
          <div className={b.blocoAcoes}>
            <CtaMapa className={b.btn} onFazer={irProManual} origem="tarot-carta-nascimento" />
            <button type="button" className={b.blocoLink} onClick={outraData}>Calcular outra data</button>
          </div>
          <p className={b.blocoDica} style={{ textTransform: 'none', letterSpacing: 0 }}>
            Conta: {resultado.conta}{resultado.arcanoId === 0 && ' (22 → O Louco)'}
          </p>
        </div>
      )}
    </section>
  );
}
