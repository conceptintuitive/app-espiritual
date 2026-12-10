// lib/parceirasEmail.js — e-mails do programa de parceiras (dez/2026). Puro
// (sem banco/fetch): testado em tests/parceirasEmail.test.js. Quem chama:
// app/api/parceiras/inscrever (nova inscrição pra Bianca) e
// app/api/admin/parceiras/decidir (aprovada, pra parceira).
//
// Os dois são e-mails operacionais (o pedido dela mesma, o aviso da própria
// Bianca), não marketing — por isso não têm rodapé de descadastro, igual ao
// e-mail de "seu acesso está liberado" depois de uma compra. Visual dourado
// sobre #07040d (mesmos tokens de lib/seuDiaEmail.js), sem o `moldura()` de
// lá porque esse exige um link de descadastro.

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pagina(conteudo) {
  return `
<div style="background:#07040d;padding:36px 20px;font-family:Georgia,'Times New Roman',serif;color:#f3e9da">
  <div style="max-width:520px;margin:0 auto">
    <p style="margin:0 0 22px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.28em;color:#f3e9da">INTUITIVE CONCEPT</p>
    ${conteudo}
  </div>
</div>`.trim();
}

const botao = (href, texto) => `<a href="${esc(href)}" style="display:inline-block;margin:22px 10px 0 0;background:#f2c77b;color:#1a1020;text-decoration:none;padding:15px 26px;border-radius:999px;font-family:'Courier New',monospace;font-size:13px;letter-spacing:.14em;text-transform:uppercase">${esc(texto)}</a>`;
const contorno = (href, texto) => `<a href="${esc(href)}" style="display:inline-block;margin:22px 0 0;border:1px solid rgba(242,199,123,.5);color:#f2c77b;text-decoration:none;padding:15px 26px;border-radius:999px;font-family:'Courier New',monospace;font-size:13px;letter-spacing:.14em;text-transform:uppercase">${esc(texto)}</a>`;
const linha = (rotulo, valor) => `<p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:14.5px;line-height:1.6;color:#d9cbb8"><span style="color:#8d7fa3">${esc(rotulo)}:</span> ${esc(valor)}</p>`;

/**
 * Pra Bianca: uma inscrição nova esperando aprovação.
 * @param {{ nome: string, instagram: string, seguidores: number, email: string, pix: string, codigo: string, linkAprovar: string, linkRecusar: string }} p
 */
export function montarEmailNovaInscricao({ nome, instagram, seguidores, email, pix, codigo, linkAprovar, linkRecusar }) {
  const html = pagina(`
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Programa de Parceiras</p>
    <h1 style="margin:0 0 18px;font-weight:400;font-size:28px;line-height:1.15;color:#f3e9da">Nova inscrição: ${esc(nome)}</h1>
    ${linha('Instagram', `@${instagram}`)}
    ${linha('Seguidores', seguidores.toLocaleString('pt-BR'))}
    ${linha('E-mail', email)}
    ${linha('Pix', pix)}
    ${linha('Código desejado', `/p/${codigo}`)}
    <div>
      ${botao(linkAprovar, 'Aprovar')}
      ${contorno(linkRecusar, 'Recusar')}
    </div>`);
  const text = `Nova inscrição: ${nome}\nInstagram: @${instagram}\nSeguidores: ${seguidores}\nE-mail: ${email}\nPix: ${pix}\nCódigo desejado: /p/${codigo}\n\nAprovar: ${linkAprovar}\nRecusar: ${linkRecusar}`;
  return { subject: `Nova inscrição de parceira: ${nome}`, html, text };
}

/**
 * Pra parceira: aprovada, com o link dela e o do painel.
 * @param {{ nome: string, linkParceira: string, linkPainel: string }} p
 */
export function montarEmailAprovada({ nome, linkParceira, linkPainel }) {
  const primeiroNome = String(nome || '').trim().split(/\s+/)[0] || '';
  const ola = primeiroNome ? `${esc(primeiroNome)}, ` : '';
  const html = pagina(`
    <p style="margin:0 0 10px;font-family:'Courier New',monospace;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f2c77b">Programa de Parceiras</p>
    <h1 style="margin:0 0 14px;font-weight:400;font-size:32px;line-height:1.1;color:#f3e9da">${ola}seu link já está pronto</h1>
    <p style="margin:0 0 18px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#d9cbb8">Esse é o seu link pra divulgar: quem fizer o mapa por ele tem o preço de R$ 27 do Manual do seu Mapa por 7 dias (em vez de 24h) e cada venda vira comissão pra você.</p>
    <p style="margin:0 0 4px;font-family:'Courier New',monospace;font-size:15px;color:#f2c77b">${esc(linkParceira)}</p>
    ${botao(linkParceira, 'Fazer o meu mapa')}
    <p style="margin:26px 0 0;padding-top:16px;border-top:1px solid rgba(242,199,123,.22);font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#d9cbb8">
      E tem mais: você ganhou o seu Manual do seu Mapa de presente. É só fazer o quiz com o mesmo e-mail do seu cadastro que ele libera sozinho.
    </p>
    <p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#d9cbb8">
      O seu painel (visitas, vendas e a comissão do mês) fica aqui: <a href="${esc(linkPainel)}" style="color:#ffdca0">${esc(linkPainel)}</a>
    </p>`);
  const text = `${ola}seu link já está pronto.\n\nQuem fizer o mapa por ele tem o preço de R$ 27 do Manual do seu Mapa por 7 dias (em vez de 24h), e cada venda vira comissão pra você.\n\nSeu link: ${linkParceira}\n\nE tem mais: você ganhou o seu Manual do seu Mapa de presente. É só fazer o quiz com o mesmo e-mail do seu cadastro que ele libera sozinho.\n\nPainel (visitas, vendas e comissão do mês): ${linkPainel}`;
  return { subject: 'Seu link de parceira já está pronto', html, text };
}
