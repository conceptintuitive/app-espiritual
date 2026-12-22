// /tarot/menores/[naipe]/[slug] — um Arcano Menor por página (56, um naipe
// por PR). Nesta subpasta (não em /tarot/[slug], onde já estão os Maiores)
// porque o Next.js não aceita dois nomes de segmento dinâmico diferentes
// ([slug] e [naipe]) no mesmo nível de rota. Server Component: o texto vai
// no HTML, não no JS. Sem IA: lib/tarotMenores.js. Mesmo molde visual do
// /tarot/[slug] (Arcanos Maiores), mas com os campos da fase 3 em vez do
// significado/invertida + bot do Reels (os Menores não têm REFLEXAO_ARCANOS
// nem correspondência de numerologia). Client só o menu e o CtaMapa.

import { notFound } from 'next/navigation';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import CtaMapa from '@/app/components/CtaMapa';
import { BASE_URL, jsonLdDaPagina, jsonSeguro } from '@/lib/seoTarot';
import { NAIPES, CARTAS_MENORES, cartaMenorPorSlug, vizinhosMenor, metaDoArcanoMenor, todasAsCartasMenores } from '@/lib/tarotMenores';
import ImagemCartaMenor from '../../ImagemCartaMenor';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return todasAsCartasMenores().map((c) => ({ naipe: c.naipe, slug: c.slug }));
}

export async function generateMetadata({ params }) {
  const { naipe, slug } = await params;
  const carta = cartaMenorPorSlug(naipe, slug);
  if (!carta) return { title: 'Carta não encontrada | Intuitive Concept' };
  const { title, description } = metaDoArcanoMenor(carta);
  const url = `${BASE_URL}/tarot/menores/${naipe}/${slug}`;
  return {
    metadataBase: new URL(BASE_URL),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'pt_BR', type: 'article' },
  };
}

export default async function ArcanoMenorPage({ params }) {
  const { naipe: naipeKey, slug } = await params;
  const carta = cartaMenorPorSlug(naipeKey, slug);
  if (!carta) notFound();

  const naipe = NAIPES[naipeKey];
  const { description } = metaDoArcanoMenor(carta);
  const { anterior, proximo } = vizinhosMenor(naipeKey, carta.numero);
  const outrasDoNaipe = CARTAS_MENORES[naipeKey].filter((c) => c.slug !== carta.slug);
  const jsonLd = jsonLdDaPagina({
    titulo: `${carta.nome} no Tarô`,
    descricao: description,
    caminho: `/tarot/menores/${naipeKey}/${slug}`,
    migalhas: [['Início', '/'], ['Tarô', '/tarot'], [naipe.nome, '/tarot'], [carta.nome, `/tarot/menores/${naipeKey}/${slug}`]],
    sobre: `${carta.nome} (Arcano Menor, ${naipe.nome})`,
  });

  return (
    <div className={b.blog}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(jsonLd) }} />
      <SiteNav active="tarot" />

      <article className={`${b.ctr} ${b.post}`}>
        <div className={b.coluna}>
          <nav className={s.migalhas} aria-label="Você está em">
            <Link href="/">Início</Link><span aria-hidden="true">/</span><Link href="/tarot">Tarô</Link><span aria-hidden="true">/</span><span>{carta.nome}</span>
          </nav>
          <header className={b.postTopo}>
            <ImagemCartaMenor imagem={carta.imagem} nome={carta.nome} simbolo={naipe.simbolo} />
            <span className={b.rotulo}><b>Arcano Menor</b> · {naipe.nome} ({naipe.elemento})</span>
            <h1 className={b.postTitulo}>{carta.nome} no Tarô</h1>
            <p className={b.postResumo}>{carta.significado}</p>
            <p className={s.fonteImagem}>Ilustração do tarô clássico de 1909, de Pamela Colman Smith (domínio público).</p>
          </header>
        </div>

        <div className={`${b.coluna} ${b.corpo}`}>
          <h2>No amor</h2>
          <p>{carta.amor}</p>

          <h2>No trabalho e no dinheiro</h2>
          <p>{carta.trabalhoDinheiro}</p>

          <h2>Você</h2>
          <p>{carta.voce}</p>

          <h2>O conselho desta carta</h2>
          <p>{carta.conselho}</p>

          <h2>O que pede atenção</h2>
          <p>{carta.sombra}</p>

          <h2>Em uma frase</h2>
          <p className={s.pratica}>{carta.essencia}</p>

          <div className={b.ctaFim}>
            <p className={b.ctaFimTexto}>Quer ver o que o seu próprio mapa diz sobre você?</p>
            <CtaMapa className={b.btn} origem="tarot-menor" />
          </div>

          {anterior && proximo && (
            <nav className={s.vizinhos} aria-label={`Outras cartas de ${naipe.nome}`}>
              <Link href={`/tarot/menores/${naipeKey}/${anterior.slug}`} className={s.vizinho}><span>← {naipe.nome}</span><b>{anterior.nome}</b></Link>
              <Link href={`/tarot/menores/${naipeKey}/${proximo.slug}`} className={s.vizinho}><span>{naipe.nome} →</span><b>{proximo.nome}</b></Link>
            </nav>
          )}
        </div>

        <section className={`${b.coluna} ${b.leia}`} aria-labelledby="todas">
          <h2 id="todas" className={b.leiaTitulo}>As cartas de {naipe.nome}</h2>
          <div className={s.chips}>
            {outrasDoNaipe.map((c) => (
              <Link key={c.slug} href={`/tarot/menores/${naipeKey}/${c.slug}`} className={s.chip}>{c.nome}</Link>
            ))}
          </div>
          <p><Link href="/tarot" className={s.link}>Ver também os 22 Arcanos Maiores</Link></p>
        </section>
      </article>
    </div>
  );
}
