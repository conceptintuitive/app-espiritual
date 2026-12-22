// /tarot — a mesma URL de sempre (não cria página nova de propósito, pra não
// disputar com ela no Google), reformada em nov/2026 com ferramentas
// interativas no topo (sem IA, tudo no navegador) antes do conteúdo de SEO
// que já existia (o que é o tarô + a grade dos 22 Arcanos Maiores, cada um
// com a própria página em /tarot/[slug]):
//   TireSuaCarta    ritual de tirar 1 carta por dia, guardada no aparelho
//   Tiragens        Sim ou não, 3 cartas por tema, Decisão e Relacionamento
//                   (dez/2026, fase 2 e 3 — ver lib/tarotTiragens.js)
//   CartaDoDia      a carta coletiva do dia, igual pra todo mundo (server)
//   CartaDatas      data de nascimento → a carta de nascimento (fixa pra
//                   vida toda) + a carta do Ano Pessoal de 2027, num bloco
//                   só (dez/2026, redesenho da página; ver lib/tarotNascimento.js
//                   e lib/tarotAnoPessoal2027.js pela correspondência usada)
// Ordem pensada pra priorizar o que mais engaja (tirar carta e tiragens) antes
// do que pede uma data. Revalidate diário: a Carta do Dia (CartaDoDia.js) é
// calculada no servidor pela data de hoje.
import Link from 'next/link';
import SiteNav from '@/app/components/SiteNav';
import CtaMapa from '@/app/components/CtaMapa';
import FaixaPresenteNatal from '@/app/components/FaixaPresenteNatal';
import CartaDoDia from './CartaDoDia';
import { TireSuaCartaCarregada as TireSuaCarta, CartaDatasCarregada as CartaDatas, TiragensCarregada as Tiragens } from './Carregadores';
import { ARCANOS_SEO, BASE_URL, jsonSeguro } from '@/lib/seoTarot';
import { NAIPES, CARTAS_MENORES } from '@/lib/tarotMenores';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

export const revalidate = 86400;

const title = 'Tarô grátis: tire sua carta e os 22 Arcanos | Intuitive Concept';
const description = 'Tire sua carta de tarô grátis, veja a carta do dia e calcule a carta do seu nascimento. Os 22 Arcanos Maiores, com o significado de cada um.';

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title,
  description,
  alternates: { canonical: `${BASE_URL}/tarot` },
  openGraph: { title, description, url: `${BASE_URL}/tarot`, locale: 'pt_BR', type: 'website' },
};

export default function TarotPage() {
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Os 22 Arcanos Maiores do Tarô',
      description,
      url: `${BASE_URL}/tarot`,
      inLanguage: 'pt-BR',
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: ARCANOS_SEO.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.nome, url: `${BASE_URL}/tarot/${a.slug}` })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: BASE_URL },
        { '@type': 'ListItem', position: 2, name: 'Tarô', item: `${BASE_URL}/tarot` },
      ],
    },
  ];

  return (
    <div className={b.blog}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonSeguro(jsonLd) }} />
      <SiteNav active="tarot" />
      <FaixaPresenteNatal />

      <main className={b.ctr}>
        <header className={b.topo}>
          <span className={b.eyebrow}>Tarô</span>
          <h1 className={b.titulo}>Tire a sua <em>carta</em></h1>
          <p className={b.sub}>Grátis, sem cadastro: vire uma carta, escolha uma tiragem, veja a carta do dia ou calcule a do seu nascimento e do seu Ano Pessoal de 2027.</p>
        </header>

        <TireSuaCarta />
        <Tiragens />
        <CartaDoDia />
        <CartaDatas />

        <section className={b.corpo} style={{ paddingTop: 48 }} aria-labelledby="o-que-e-o-tarot">
          <h2 id="o-que-e-o-tarot">O que é o tarô</h2>
          <p>
            O tarô nasceu na Itália, no século XV, como um jogo de cartas parecido com o baralho comum, usado como
            entretenimento nas cortes europeias. Só a partir do século XVIII, na França, as cartas passaram a ser
            usadas pra refletir sobre a vida e tomar decisões.
          </p>
          <p>
            O baralho completo tem 78 cartas: os 22 Arcanos Maiores, que falam de grandes temas da vida, e os 56 Arcanos
            Menores, do dia a dia.
          </p>
          <p>
            Na prática, uma carta é uma pergunta sobre a sua situação: um ângulo pra pensar antes de decidir.
          </p>
        </section>

        <section aria-labelledby="os-22-arcanos">
          <h2 id="os-22-arcanos" className={b.leiaTitulo} style={{ marginBottom: 4 }}>Os 22 Arcanos Maiores</h2>
          <p className={b.sub} style={{ marginBottom: 4 }}>Do Louco ao Mundo. Em cada carta: o significado, o que ela pede hoje na prática e três perguntas pra refletir.</p>
        </section>

        <ul className={s.grade} style={{ marginTop: 16 }}>
          {ARCANOS_SEO.map((a) => (
            <li key={a.slug}>
              <Link href={`/tarot/${a.slug}`} className={s.cartao}>
                <span className={s.cartaoNum}>{a.id}</span>
                <div>
                  <h3 className={s.cartaoNome}>{a.nome}</h3>
                  <p className={s.cartaoPalavras}>{a.palavrasChave.join(' · ')}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        {Object.entries(CARTAS_MENORES).filter(([, cartas]) => cartas.length > 0).map(([naipeKey, cartas]) => (
          <div key={naipeKey}>
            <section aria-labelledby={`naipe-${naipeKey}`}>
              <h2 id={`naipe-${naipeKey}`} className={b.leiaTitulo} style={{ marginBottom: 4 }}>Os Arcanos Menores de {NAIPES[naipeKey].nome}</h2>
              <p className={b.sub} style={{ marginBottom: 4 }}>{NAIPES[naipeKey].elemento}: {NAIPES[naipeKey].tema}.</p>
            </section>
            <ul className={s.grade} style={{ marginTop: 16 }}>
              {cartas.map((c) => (
                <li key={c.slug}>
                  <Link href={`/tarot/menores/${naipeKey}/${c.slug}`} className={s.cartao}>
                    <span className={s.cartaoNum}>{c.numero}</span>
                    <div>
                      <h3 className={s.cartaoNome}>{c.nome}</h3>
                      <p className={s.cartaoPalavras}>{NAIPES[naipeKey].nome}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className={b.fimIndice}>
          <div className={b.ctaFim} style={{ marginTop: 0 }}>
            <p className={b.ctaFimTexto}>Quer ver o que o seu próprio mapa diz sobre você?</p>
            <CtaMapa className={b.btn} origem="tarot" />
          </div>
        </div>
      </main>
    </div>
  );
}
