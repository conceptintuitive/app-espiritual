import { PARES, parSlug } from './lib/compatibilidadePares.js';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // As artes do Instagram/TikTok (app/api/social/imagem) são geradas na hora
  // e leem o céu e as fontes do disco: garante que os arquivos vão junto
  // pra function na Vercel.
  outputFileTracingIncludes: {
    '/api/social/imagem/[data]/[arquivo]': ['./public/olho/sky.json', './lib/blogCapaFontes/**/*'],
  },
  async redirects() {
    // /compatibilidade/[par] só existe na ordem zodiacal (PARES): a ordem
    // invertida (ex.: escorpiao-e-aries) redireciona pra ela, 301, em vez de
    // dar 404 — o Google indexa só uma URL por par, sem conteúdo duplicado.
    const paresInvertidos = PARES.filter((p) => p.a !== p.b).map((p) => ({
      source: `/compatibilidade/${parSlug(p.b, p.a)}`,
      destination: `/compatibilidade/${p.slug}`,
      permanent: true,
    }));
    return [
      // Não houve Mercúrio retrógrado em setembro de 2026: o post virou atemporal.
      { source: '/blog/mercurio-retrogrado-setembro', destination: '/blog/mercurio-retrogrado', permanent: true },
      { source: '/blog/mercurio-retrogrado-setembro/:resto*', destination: '/blog/mercurio-retrogrado/:resto*', permanent: true },
      ...paresInvertidos,
    ];
  },
};
export default nextConfig;
