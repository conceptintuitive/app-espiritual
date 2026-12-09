// /quadrado-de-pitagoras — calculadora grátis da Psicomatriz / Quadrado de
// Pitágoras (Server Component estático no visual da Minha Área, base de
// app/blog/blog.module.css + app/components/seo/seo.module.css, como /tarot
// e /kin-maia). Sem IA, sem cadastro: tabela fixa de
// lib/psicomatrizTextos.js. A calculadora é a única parte interativa.

import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import CalculadoraQuadrado from './CalculadoraQuadrado';
import { ORIGEM_TEXTO, EXEMPLO_DATA, metaPsicomatriz } from '@/lib/psicomatrizTextos';
import { calcularPsicomatriz } from '@/lib/psicomatriz';
import { BASE_URL, jsonSeguro } from '@/lib/seoTarot';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

// CalculadoraQuadrado é Client Component ('use client'); Next já faz o
// code-split sozinho ao importá-la de um Server Component —
// lib/psicomatriz.js e lib/psicomatrizTextos.js só entram no JS de quem
// clicar em "Montar minha Psicomatriz" (import() dentro do onSubmit).

export const revalidate = 86400; // diário: nada aqui muda de hora em hora

export async function generateMetadata() {
  const { title, description, url } = metaPsicomatriz();
  return {
    metadataBase: new URL(BASE_URL),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'pt_BR', type: 'website' },
  };
}

export default function QuadradoDePitagorasPage() {
  const { description } = metaPsicomatriz();
  const exemplo = calcularPsicomatriz(EXEMPLO_DATA.iso);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'Quadrado de Pitágoras e Psicomatriz: como calcular e o que cada casa significa',
      description,
      url: `${BASE_URL}/quadrado-de-pitagoras`,
      inLanguage: 'pt-BR',
      author: { '@type': 'Organization', name: 'Intuitive Concept', url: BASE_URL },
      publisher: { '@type': 'Organization', name: 'Intuitive Concept', url: BASE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: BASE_URL },
        { '@type': 'ListItem', position: 2, name: 'Quadrado de Pitágoras', item: `${BASE_URL}/quadrado-de-pitagoras` },
      ],
    },
  ];

  return (
    <div className={b.blog}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(jsonLd) }} />
      <SiteNav active="quadrado-pitagoras" />

      <article className={`${b.ctr} ${b.post}`}>
        <div className={b.coluna}>
          <nav className={s.migalhas} aria-label="Você está em">
            <Link href="/">Início</Link><span aria-hidden="true">/</span><span>Quadrado de Pitágoras</span>
          </nav>
          <header className={b.postTopo}>
            <span className={b.rotulo}><b>Calculadora grátis</b> · Numerologia</span>
            <h1 className={b.postTitulo}>Qual é a sua <em style={{ color: 'var(--ouro)' }}>Psicomatriz</em>?</h1>
            <p className={b.postResumo}>Monte o seu Quadrado de Pitágoras com a sua data de nascimento: os 4 números de trabalho, a grade 3×3 e o que cada casa e cada linha mostram.</p>
          </header>
        </div>

        <div className={`${b.coluna} ${b.corpo}`}>
          <p>{ORIGEM_TEXTO}</p>

          <CalculadoraQuadrado />

          <h2>Como se calcula</h2>
          <p>São 4 números de trabalho, um a partir do outro:</p>
          <ul>
            <li><strong>1º número</strong> — soma de todos os algarismos da data de nascimento (dia, mês e ano).</li>
            <li><strong>2º número</strong> — soma dos algarismos do 1º número.</li>
            <li><strong>3º número</strong> — o 1º número menos 2 vezes o primeiro algarismo do dia.</li>
            <li><strong>4º número</strong> — soma dos algarismos do 3º número.</li>
          </ul>
          <p className={s.conta}>
            Exemplo, {EXEMPLO_DATA.rotulo}: 1º = {exemplo.primeiro} · 2º = {exemplo.segundo} · 3º = {exemplo.terceiro} · 4º = {exemplo.quarto}
          </p>
          <p>
            Todos os algarismos — os da data e os dos 4 números de trabalho — entram numa grade de 9 casas (colunas 1-2-3, 4-5-6 e 7-8-9). Quantas vezes um algarismo aparece define a força daquela casa na sua grade.
          </p>

          <h2>Quando o 3º número dá negativo</h2>
          <p>
            Quem nasceu a partir de 2000 pode ter um 3º número negativo no meio da conta (o ano contribui com algarismos menores). Nesse caso, usamos o valor absoluto — tiramos o sinal de menos — pra chegar no número final.
          </p>
        </div>
      </article>
    </div>
  );
}
