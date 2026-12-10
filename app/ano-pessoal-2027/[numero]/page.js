// /ano-pessoal-2027/[numero] — um Ano Pessoal de 2027 por página (1 a 9,
// mais os números mestres 11 e 22). Server Component estático, sem IA:
// conteúdo fixo de lib/anoPessoal2027.js. Rota irmã de /ano-pessoal-2027 (a
// calculadora). Client só o menu e o CTA pro quiz (CtaMapa).

import { notFound } from 'next/navigation';
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import CtaMapa from '@/app/components/CtaMapa';
import {
  ANO_PESSOAL_2027, ANOS_PESSOAIS_2027, EXEMPLO_DATA,
  metaDoAnoPessoal2027, exemploConta, mesesDoAno,
} from '@/lib/anoPessoal2027';
import { BASE_URL, jsonLdDaPagina, jsonSeguro } from '@/lib/seoTarot';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';
import a from '../anoPessoal2027.module.css';

export const dynamicParams = false;

function parseNumero(raw) {
  return parseInt(String(raw || ''), 10);
}

export function generateStaticParams() {
  return ANOS_PESSOAIS_2027.map((numero) => ({ numero: String(numero) }));
}

export async function generateMetadata({ params }) {
  const { numero: raw } = await params;
  const numero = parseNumero(raw);
  const meta = metaDoAnoPessoal2027(numero);
  if (!meta) return { title: 'Ano Pessoal não encontrado | Intuitive Concept' };
  const { title, description, url } = meta;
  return {
    metadataBase: new URL(BASE_URL),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'pt_BR', type: 'article' },
  };
}

export default async function AnoPessoalNumeroPage({ params }) {
  const { numero: raw } = await params;
  const numero = parseNumero(raw);
  const dados = ANO_PESSOAL_2027[numero];
  if (!dados) notFound();

  const meta = metaDoAnoPessoal2027(numero);
  const conta = exemploConta();
  const meses = mesesDoAno(numero);
  const outros = ANOS_PESSOAIS_2027.filter((n) => n !== numero);

  const jsonLd = jsonLdDaPagina({
    titulo: `Ano Pessoal ${numero} em 2027: significado e previsão`,
    descricao: meta.description,
    caminho: `/ano-pessoal-2027/${numero}`,
    migalhas: [['Início', '/'], ['Ano Pessoal 2027', '/ano-pessoal-2027'], [`Ano Pessoal ${numero}`, `/ano-pessoal-2027/${numero}`]],
    sobre: `Ano Pessoal ${numero} na Numerologia`,
  });

  return (
    <div className={b.blog}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(jsonLd) }} />
      <SiteNav active="ano-pessoal-2027" />

      <article className={`${b.ctr} ${b.post}`}>
        <div className={b.coluna}>
          <nav className={s.migalhas} aria-label="Você está em">
            <Link href="/">Início</Link><span aria-hidden="true">/</span><Link href="/ano-pessoal-2027">Ano Pessoal 2027</Link><span aria-hidden="true">/</span><span>Ano {numero}</span>
          </nav>
          <header className={b.postTopo}>
            <span className={s.numeroGrande} aria-hidden="true">{numero}</span>
            <span className={b.rotulo}><b>Ano Pessoal {numero}</b> · 2027</span>
            <h1 className={b.postTitulo}>{dados.titulo} em 2027</h1>
            <p className={b.postResumo}>{dados.tema}</p>
          </header>
        </div>

        <div className={`${b.coluna} ${b.corpo}`}>
          {dados.significado.split('\n\n').map((par, i) => <p key={i}>{par}</p>)}

          {dados.secaoMestre && (
            <>
              <h2>{dados.secaoMestre.titulo}</h2>
              <p>{dados.secaoMestre.texto}</p>
              <p><Link href={dados.secaoMestre.href} className={s.link}>{dados.secaoMestre.label}</Link></p>
            </>
          )}

          <h2>Amor em 2027</h2>
          <p>{dados.amor}</p>

          <h2>Trabalho em 2027</h2>
          <p>{dados.trabalho}</p>

          <h2>Dinheiro em 2027</h2>
          <p>{dados.dinheiro}</p>

          <h2>Autocuidado em 2027</h2>
          <p>{dados.autocuidado}</p>

          <h2>Os 12 meses de quem tem Ano Pessoal {numero} em 2027</h2>
          <p>O Mês Pessoal muda o tema de cada mês, mesmo dentro de um Ano Pessoal fixo:</p>
          <ul className={a.tabelaMeses}>
            {meses.map((m) => (
              <li key={m.mes} className={a.linhaMes}>
                <span className={a.mesNome}>{m.nome}</span>
                <span className={a.mesNumero}>{m.numero}</span>
                <span className={a.mesFrase}>{m.frase}</span>
              </li>
            ))}
          </ul>

          <h2>Como saber se o seu Ano Pessoal em 2027 é o {numero}</h2>
          <p>
            Some os dígitos do dia e do mês do seu nascimento com os dígitos de 2027, e reduza o resultado até sobrar um número de 1 a 9.
            A exceção é quando a soma passa por 11 ou 22: a numerologia trata esses dois números como mestres, e eles não se reduzem mais.
          </p>
          <p className={s.conta}>
            {EXEMPLO_DATA.rotulo} em 2027: {conta.digitos.join(' + ')} = {conta.soma} → {conta.resultado}
          </p>
          <p>
            Quer calcular o seu com a sua própria data de nascimento? Use a <Link href="/ano-pessoal-2027" className={s.link}>calculadora grátis do Ano Pessoal 2027</Link>.
          </p>

          <p>
            Já sabe o seu número? Veja também <Link href="/cor-do-reveillon-2027" className={s.link}>qual a sua cor pro Réveillon 2027</Link>.
          </p>

          <div className={b.ctaFim}>
            <p className={b.ctaFimTexto}>Isso é só a numerologia. Veja o que os 5 sistemas dizem sobre o seu 2027.</p>
            <CtaMapa className={b.btn} origem={`ano-pessoal-2027-${numero}`} />
          </div>
        </div>

        <section className={`${b.coluna} ${b.leia}`} aria-labelledby="outros">
          <h2 id="outros" className={b.leiaTitulo}>Os outros Anos Pessoais de 2027</h2>
          <div className={s.chips}>
            {outros.map((n) => <Link key={n} href={`/ano-pessoal-2027/${n}`} className={s.chip}>{ANO_PESSOAL_2027[n].titulo}</Link>)}
          </div>
        </section>
      </article>
    </div>
  );
}
