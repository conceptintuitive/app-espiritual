// /cor-do-reveillon-2027 — conteúdo especial de Réveillon (dez/2026). Server
// Component estático no visual da Minha Área (base de app/blog/blog.module.css
// + app/components/seo/seo.module.css, como /tarot e /numerologia/numero-N).
// Sem IA: tabela fixa de lib/reveillon2027.js. A calculadora (data de
// nascimento → Ano Pessoal 2027 → cor) é a única parte interativa, via
// next/dynamic ssr:false — mesmo padrão do bloco interativo do blog.

import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import CtaMapa from '@/app/components/CtaMapa';
import CalculadoraCor from './CalculadoraCor';
import { CORES_ANO_PESSOAL, ANOS_PESSOAIS, ANO_UNIVERSAL_2027, corDoAnoPessoal, metaReveillon } from '@/lib/reveillon2027';
import { jsonLdDaPagina, jsonSeguro } from '@/lib/seoTarot';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';
import r from './reveillon.module.css';

// CalculadoraCor é Client Component ('use client'); Next já faz o code-split
// sozinho ao importá-la de um Server Component — os libs pesados
// (lib/calculos.js, lib/reveillon2027.js) só entram no JS da pessoa que
// clicar em "Ver minha cor" (import() dentro do onSubmit, não aqui no topo).

export const revalidate = 86400; // diário: nada aqui muda de hora em hora

export async function generateMetadata() {
  const { title, description, url } = metaReveillon();
  return {
    metadataBase: new URL('https://intuitiveconcept.com.br'),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'pt_BR', type: 'article' },
  };
}

export default function CorDoReveillonPage() {
  const { description } = metaReveillon();
  const corDoAno = corDoAnoPessoal(ANO_UNIVERSAL_2027);
  const jsonLd = jsonLdDaPagina({
    titulo: 'Qual a cor do seu Ano Pessoal em 2027?',
    descricao: description,
    caminho: '/cor-do-reveillon-2027',
    migalhas: [['Início', '/'], ['Qual a cor do seu Ano Pessoal em 2027?', '/cor-do-reveillon-2027']],
    sobre: 'Cor do Ano Pessoal na Numerologia',
  });

  return (
    <div className={b.blog}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(jsonLd) }} />
      <SiteNav />

      <article className={`${b.ctr} ${b.post}`}>
        <div className={b.coluna}>
          <nav className={s.migalhas} aria-label="Você está em">
            <Link href="/">Início</Link><span aria-hidden="true">/</span><span>Qual a cor do seu Ano Pessoal em 2027?</span>
          </nav>
          <header className={b.postTopo}>
            <span className={b.rotulo}><b>Réveillon 2027</b> · Numerologia</span>
            <h1 className={b.postTitulo}>Qual a cor do seu Ano Pessoal em 2027?</h1>
            <p className={b.postResumo}>Na numerologia, cada ano tem um Ano Pessoal — e uma cor que acompanha o tema dele. Calcule o seu e veja a cor do ano que vem.</p>
          </header>
        </div>

        <div className={`${b.coluna} ${b.corpo}`}>
          <div className={r.anoDoAno}>
            <span className={r.swatch} style={{ background: corDoAno.hex }} aria-hidden="true" />
            <div className={r.anoDoAnoTexto}>
              <p className={b.eyebrow} style={{ marginBottom: 6 }}>2027 · Ano Universal {ANO_UNIVERSAL_2027} (2+0+2+7)</p>
              <h2 className={r.anoDoAnoTitulo}>A cor de 2027 é {corDoAno.cor}</h2>
              <p className={r.anoDoAnoTema}>{corDoAno.tema}</p>
            </div>
          </div>

          <h2>A sua cor em 2027</h2>
          <p>O seu Ano Pessoal é diferente do Ano Universal: ele depende da sua data de nascimento, e muda o tema do seu próprio ano — independente da cor coletiva de 2027. Calcule o seu:</p>

          <CalculadoraCor />

          <h2>A cor de cada Ano Pessoal</h2>
          <p>Soma-se o dia e o mês de nascimento com o ano corrente até sobrar um número de 1 a 9 (11, 22 e 33 ficam como estão, por serem Números Mestres). Cada um tem um tema — e, pra 2027, uma cor:</p>
          <ul className={r.tabela}>
            {ANOS_PESSOAIS.map((n) => {
              const c = CORES_ANO_PESSOAL[n];
              return (
                <li key={n} className={r.linha}>
                  <span className={r.linhaNumero}>{n}</span>
                  <span className={r.swatch} style={{ background: c.hex, width: 32, height: 32 }} aria-hidden="true" />
                  <span className={r.linhaTexto}>
                    <span className={r.linhaCor}>{c.cor}{c.mestre ? ' · Número Mestre' : ''}</span>
                    <span className={r.linhaTema}>{c.tema}</span>
                  </span>
                </li>
              );
            })}
          </ul>

          <p>Essas cores são um jeito a mais de visualizar o tema do ano — elas não substituem o que o seu mapa completo diz sobre 2027. Pra ver o seu Ano Pessoal com mais detalhe, mês a mês, tem a <Link href="/previsao-do-ano" className={s.link}>Previsão do Ano</Link>.</p>

          <div className={b.ctaFim}>
            <p className={b.ctaFimTexto}>Quer ver o que o seu próprio mapa diz sobre você?</p>
            <CtaMapa className={b.btn} origem="cor-do-reveillon-2027" />
          </div>
        </div>
      </article>
    </div>
  );
}
