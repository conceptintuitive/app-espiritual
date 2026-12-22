import { BLOG_POSTS } from '@/lib/blogPosts';
import { SIGNOS, signoSlug, NUMEROS_VIDA } from '@/lib/seoConteudo';
import { ANJOS } from '@/lib/anjos';
import { SELOS } from '@/lib/kin';
import { RAMOS } from '@/lib/bazi';
import { DEUSES } from '@/lib/seoChines';
import { ARCANOS_SEO } from '@/lib/seoTarot';
import { todasAsCartasMenores } from '@/lib/tarotMenores';
import { ANOS_PESSOAIS_2027 } from '@/lib/anoPessoal2027';
import { PARES } from '@/lib/compatibilidadePares';

const BASE_URL = 'https://intuitiveconcept.com.br';

export default function sitemap() {
  const estaticas = [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/explorar`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/hexagrama-do-dia`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.6 },
    { url: `${BASE_URL}/blog`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE_URL}/signos`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/human-design`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/previsao-do-ano`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/compatibilidade-completa`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/numerologia`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/tarot`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/ano-pessoal-2027`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/quadrado-de-pitagoras`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/cor-do-reveillon-2027`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.6 },
    { url: `${BASE_URL}/assinar`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/planos`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/parceiras`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/seu-dia`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/ceu`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/astrologia-chinesa`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/astrologia-chinesa/compatibilidade`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/kin-maia`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/anjo-da-guarda`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.8 },
    ...SELOS.map((x) => ({ url: `${BASE_URL}/kin-maia/${x.slug}`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.5 })),
    ...RAMOS.map((x) => ({ url: `${BASE_URL}/astrologia-chinesa/animal/${x.slug}`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.6 })),
    ...DEUSES.map((x) => ({ url: `${BASE_URL}/astrologia-chinesa/dez-deuses/${x.slug}`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.5 })),
    ...ANJOS.map((a) => ({ url: `${BASE_URL}/anjo-da-guarda/${a.slug}`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.5 })),
    ...ARCANOS_SEO.map((a) => ({ url: `${BASE_URL}/tarot/${a.slug}`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.5 })),
    ...todasAsCartasMenores().map((c) => ({ url: `${BASE_URL}/tarot/menores/${c.naipe}/${c.slug}`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.4 })),
  ];

  const posts = BLOG_POSTS.map((post) => ({
    url: `${BASE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const signos = SIGNOS.map((signo) => ({
    url: `${BASE_URL}/signos/${signoSlug(signo)}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.5,
  }));

  const numeros = NUMEROS_VIDA.map((numero) => ({
    url: `${BASE_URL}/numerologia/numero-${numero}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.5,
  }));

  const anosPessoais2027 = ANOS_PESSOAIS_2027.map((numero) => ({
    url: `${BASE_URL}/ano-pessoal-2027/${numero}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const pares = PARES.map((p) => ({
    url: `${BASE_URL}/compatibilidade/${p.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.4,
  }));

  return [...estaticas, ...posts, ...signos, ...numeros, ...anosPessoais2027, ...pares];
}
