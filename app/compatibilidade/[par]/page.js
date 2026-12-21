// /compatibilidade/[par] — compatibilidade entre dois signos (78 páginas
// estáticas, dez/2026): as 66 combinações entre os 12 signos + os 12 "o
// mesmo signo com ele mesmo" (ex.: /compatibilidade/aries-e-escorpiao).
// Server Component, no visual da Minha Área (mesma base de /tarot/[slug] e
// /numerologia/numero-N). Sem IA e sem previsão: regras fixas por elemento
// (lib/compatibilidade.js, o mesmo motor do /compatibilidade) e por
// modalidade + regentes (lib/compatibilidadePares.js, texto novo). Termina
// com o teste de compatibilidade (TesteCompatibilidade, client só aqui) e o
// convite pro mapa grátis. Linkada a partir de /signos/[signo].

import { notFound } from 'next/navigation';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import CtaMapa from '@/app/components/CtaMapa';
import {
  PARES, parPorSlug, paresDoSigno, dadosDoPar, metaDoPar, signoSlug,
} from '@/lib/compatibilidadePares';
import { BASE_URL, jsonLdDaPagina, jsonSeguro } from '@/lib/seoTarot';
import TesteCompatibilidade from './TesteCompatibilidade';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return PARES.map((p) => ({ par: p.slug }));
}

export async function generateMetadata({ params }) {
  const { par: slug } = await params;
  const par = parPorSlug(slug);
  if (!par) return { title: 'Combinação não encontrada | Intuitive Concept' };
  const dados = dadosDoPar(par.a, par.b);
  const { title, description } = metaDoPar(par.a, par.b, dados);
  const url = `${BASE_URL}/compatibilidade/${slug}`;
  return {
    metadataBase: new URL(BASE_URL),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'pt_BR', type: 'article' },
  };
}

export default async function ParCompatibilidadePage({ params }) {
  const { par: slug } = await params;
  const par = parPorSlug(slug);
  if (!par) notFound();

  const { a: signoA, b: signoB } = par;
  const dados = dadosDoPar(signoA, signoB);
  const { description } = metaDoPar(signoA, signoB, dados);
  const mesmoSigno = signoA === signoB;
  const titulo = mesmoSigno ? `${signoA} com ${signoA}` : `${signoA} e ${signoB}`;
  const outrosDeA = paresDoSigno(signoA).filter((p) => p.slug !== slug);
  const outrosDeB = mesmoSigno ? [] : paresDoSigno(signoB).filter((p) => p.slug !== slug);

  const jsonLd = jsonLdDaPagina({
    titulo: `${titulo}: compatibilidade`,
    descricao: description,
    caminho: `/compatibilidade/${slug}`,
    migalhas: [['Início', '/'], ['Compatibilidade', '/compatibilidade'], [titulo, `/compatibilidade/${slug}`]],
    sobre: `Compatibilidade entre ${signoA} e ${signoB}`,
  });

  return (
    <div className={b.blog}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(jsonLd) }} />
      <SiteNav active="compatibilidade" />

      <article className={`${b.ctr} ${b.post}`}>
        <div className={b.coluna}>
          <nav className={s.migalhas} aria-label="Você está em">
            <Link href="/">Início</Link><span aria-hidden="true">/</span><Link href="/compatibilidade">Compatibilidade</Link><span aria-hidden="true">/</span><span>{titulo}</span>
          </nav>
          <header className={b.postTopo}>
            <span className={b.rotulo}><b>Compatibilidade astral</b> · pelo Sol</span>
            <h1 className={b.postTitulo}>{titulo}: compatibilidade</h1>
            <p className={b.postResumo}>{dados.headline}</p>
            <div className={s.palavras}>
              <span className={s.palavra}>{dados.signoA.elemento}</span>
              {!mesmoSigno && <span className={s.palavra}>{dados.signoB.elemento}</span>}
              <span className={s.palavra}>{dados.score}%</span>
            </div>
          </header>
        </div>

        <div className={`${b.coluna} ${b.corpo}`}>
          <h2>A nota dos dois</h2>
          <p>
            {titulo} tiram <span className={s.conta}>{dados.score}%</span> de compatibilidade pelo Sol
            {mesmoSigno ? `, a nota de ${signoA} com ele mesmo` : ''}. {dados.corpo}
          </p>

          <h2>O elemento</h2>
          <p>
            {signoA} é do elemento {dados.signoA.elemento}{mesmoSigno ? '' : `, ${signoB} é do elemento ${dados.signoB.elemento}`}.
            {' '}{mesmoSigno ? `Os dois trazem ${dados.tracoA} em dose dupla.` : `${signoA} traz ${dados.tracoA}. ${signoB} traz ${dados.tracoB}.`}
          </p>

          <h2>Como os dois lidam com mudança</h2>
          <p className={s.pratica}>{dados.modalidade.texto}</p>

          <h2>Os regentes</h2>
          <p>{dados.textoRegentes}</p>

          <div className={b.ctaFim}>
            <p className={b.ctaFimTexto}>Isso é só o Sol. O Manual do seu Mapa cruza Lua, Ascendente, Vênus, Marte e muito mais.</p>
            <CtaMapa className={b.btn} origem="compatibilidade-par" />
          </div>

          <h2>Teste a compatibilidade</h2>
          <TesteCompatibilidade signoA={signoA} signoB={signoB} />

          <p>
            Quer a versão calculadora, pra testar qualquer combinação? <Link href="/compatibilidade" className={s.link}>Abrir a Compatibilidade Astral</Link>.
            {' '}Mais sobre cada signo: <Link href={`/signos/${signoSlug(signoA)}`} className={s.link}>{signoA}</Link>
            {!mesmoSigno && <> e <Link href={`/signos/${signoSlug(signoB)}`} className={s.link}>{signoB}</Link></>}.
          </p>
        </div>

        <section className={`${b.coluna} ${b.leia}`} aria-labelledby="outras-a">
          <h2 id="outras-a" className={b.leiaTitulo}>Outras combinações de {signoA}</h2>
          <div className={s.chips}>
            {outrosDeA.map((p) => (
              <Link key={p.slug} href={`/compatibilidade/${p.slug}`} className={s.chip}>{signoA} e {p.outro}</Link>
            ))}
          </div>
        </section>

        {outrosDeB.length > 0 && (
          <section className={`${b.coluna} ${b.leia}`} aria-labelledby="outras-b">
            <h2 id="outras-b" className={b.leiaTitulo}>Outras combinações de {signoB}</h2>
            <div className={s.chips}>
              {outrosDeB.map((p) => (
                <Link key={p.slug} href={`/compatibilidade/${p.slug}`} className={s.chip}>{signoB} e {p.outro}</Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
