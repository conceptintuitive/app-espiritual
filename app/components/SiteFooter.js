'use client';

// SiteFooter — rodapé em todas as páginas (dez/2026): Termos de Uso, Política
// de Privacidade e e-mail de contato. Classes globais puras (igual ao
// SiteNav.js, `<style jsx global>`), porque este componente roda fora do
// escopo de qualquer CSS module de página — sem isso as variáveis de cor de
// cada página (--texto, --ouro etc., cada uma com seu próprio `:root` local)
// não chegam até aqui.

import Link from 'next/link';

const EMAIL_CONTATO = 'conceptintuitive@gmail.com';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-ctr">
        <Link href="/termos-de-uso" className="site-footer-link">Termos de Uso</Link>
        <Link href="/politica-de-privacidade" className="site-footer-link">Política de Privacidade</Link>
        <a href={`mailto:${EMAIL_CONTATO}`} className="site-footer-link">{EMAIL_CONTATO}</a>
      </div>

      <style jsx global>{`
        .site-footer {
          --footer-mono: var(--font-geist-mono), 'Geist Mono', ui-monospace, monospace;
          padding: 28px 20px 32px;
          border-top: 1px solid rgba(242, 199, 123, 0.16);
          background: #07040d;
        }
        .site-footer-ctr {
          max-width: 1280px; margin: 0 auto;
          display: flex; flex-wrap: wrap; justify-content: center; align-items: center;
          gap: 10px 24px;
        }
        .site-footer-link {
          font-family: var(--footer-mono); font-size: 11px; font-weight: 400;
          letter-spacing: 0.1em; color: #b9a9c9; text-decoration: none; white-space: nowrap;
        }
        .site-footer-link:hover { color: #f2c77b; }
      `}</style>
    </footer>
  );
}
