// /ano-pessoal-2027 — calculadora grátis do Ano Pessoal 2027 (Server
// Component estático no visual da Minha Área, base de app/blog/blog.module.css
// + app/components/seo/seo.module.css, como /tarot, /numerologia/numero-N e
// /cor-do-reveillon-2027). Sem IA: tabela fixa de lib/anoPessoal2027.js. A
// calculadora (data de nascimento → Ano Pessoal 2027) é a única parte
// interativa.

import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import CtaMapa from '@/app/components/CtaMapa';
import CalculadoraAnoPessoal2027 from './CalculadoraAnoPessoal2027';
import {
  ANO_PESSOAL_2027, ANOS_PESSOAIS_2027, FAQ_ANO_PESSOAL_2027, EXEMPLO_DATA,
  metaPrincipal2027, exemploConta,
} from '@/lib/anoPessoal2027';
import { BASE_URL, jsonSeguro } from '@/lib/seoTarot';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

// CalculadoraAnoPessoal2027 é Client Component ('use client'); Next já faz o
// code-split sozinho ao importá-la de um Server Component — lib/calculos.js
// e lib/anoPessoal2027.js só entram no JS de quem clicar em "Ver meu Ano
// Pessoal 2027" (import() dentro do onSubmit, não aqui no topo).

export const revalidate = 86400; // diário: nada aqui muda de hora em hora

export async function generateMetadata() {
  const { title, description, url } = metaPrincipal2027();
  return {
    metadataBase: new URL(BASE_URL),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'pt_BR', type: 'website' },
  };
}

export default function AnoPessoal2027Page() {
  const { description } = metaPrincipal2027();
  const conta = exemploConta();

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'Ano Pessoal 2027: como calcular e o que cada número significa',
      description,
      url: `${BASE_URL}/ano-pessoal-2027`,
      inLanguage: 'pt-BR',
      author: { '@type': 'Organization', name: 'Intuitive Concept', url: BASE_URL },
      publisher: { '@type': 'Organization', name: 'Intuitive Concept', url: BASE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ANO_PESSOAL_2027.map(({ p, r }) => ({ '@type': 'Question', name: p, acceptedAnswer: { '@type': 'Answer', text: r } })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: BASE_URL },
        { '@type': 'ListItem', position: 2, name: 'Ano Pessoal 2027', item: `${BASE_URL}/ano-pessoal-2027` },
      ],
    },
  ];

  return (
    <div className={b.blog}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(jsonLd) }} />
      <SiteNav active="ano-pessoal-2027" />

      <article className={`${b.ctr} ${b.post}`}>
        <div className={b.coluna}>
          <nav className={s.migalhas} aria-label="Você está em">
            <Link href="/">Início</Link><span aria-hidden="true">/</span><span>Ano Pessoal 2027</span>
          </nav>
          <header className={b.postTopo}>
            <span className={b.rotulo}><b>Calculadora grátis</b> · Numerologia</span>
            <h1 className={b.postTitulo}>Qual é o seu <em style={{ color: 'var(--ouro)' }}>Ano Pessoal</em> em 2027?</h1>
            <p className={b.postResumo}>Descubra com a sua data de nascimento: o tema do ano, amor, trabalho, dinheiro, autocuidado e o Mês Pessoal de cada um dos 12 meses de 2027.</p>
          </header>
        </div>

        <div className={`${b.coluna} ${b.corpo}`}>
          <CalculadoraAnoPessoal2027 />

          <h2>Como se calcula o Ano Pessoal de 2027</h2>
          <p>Some os dígitos do dia e do mês do seu nascimento com os dígitos de 2027. Some o resultado de novo até sobrar um número só, de 1 a 9. A exceção é quando a soma passa por 11 ou 22: a numerologia trata esses dois números como mestres, e eles não se reduzem mais.</p>
          <p className={s.conta}>
            {EXEMPLO_DATA.rotulo} em 2027: {conta.digitos.join(' + ')} = {conta.soma} → {conta.resultado}
          </p>
          <p>
            O <strong>Mês Pessoal</strong> é o Ano Pessoal somado ao número do mês, reduzido do mesmo jeito. É ele que muda o tema de cada um dos 12 meses do ano.
          </p>

          <h2>Os 11 Anos Pessoais em 2027</h2>
          <ul className={s.chips}>
            {ANOS_PESSOAIS_2027.map((n) => (
              <Link key={n} href={`/ano-pessoal-2027/${n}`} className={s.chip}>{ANO_PESSOAL_2027[n].titulo}</Link>
            ))}
          </ul>

          <h2>Perguntas frequentes</h2>
          {FAQ_ANO_PESSOAL_2027.map(({ p, r }) => (
            <details key={p} style={{ borderTop: '1px solid var(--linha)', padding: '14px 0' }}>
              <summary style={{ cursor: 'pointer', fontFamily: 'var(--serif)', fontSize: 22, lineHeight: 1.2 }}>{p}</summary>
              <p style={{ marginTop: 10, color: 'var(--areia)' }}>{r}</p>
            </details>
          ))}
          <div style={{ borderTop: '1px solid var(--linha)' }} />

          <p style={{ marginTop: 28 }}>
            O Ano Pessoal de 2027 é um retrato rápido pela numerologia. Para ver o que a astrologia, o anjo da guarda, o Kin Maia e a astrologia chinesa também dizem sobre o seu ano, tem o <Link href="/previsao-do-ano" className={s.link}>guia completo da Previsão do Ano</Link>.
          </p>

          <div className={b.ctaFim}>
            <p className={b.ctaFimTexto}>Quer ver o que o seu próprio mapa diz sobre você?</p>
            <CtaMapa className={b.btn} origem="ano-pessoal-2027" />
          </div>
        </div>
      </article>
    </div>
  );
}
