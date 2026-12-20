// app/tarot/cartaStory.js — card de story (1080×1920) do resultado de
// "Tire a sua carta": a ilustração de 1909 da carta, o nome, o "Hoje, …" e o
// rodapé do site. Mesmas fontes (FontFace) e o mesmo jeito de desenhar texto
// de app/seu-dia/cardStory.js, só que sem o céu (esta ferramenta não pede
// data de nascimento) — por isso um arquivo próprio, pequeno, em vez de
// importar aquele módulo inteiro.

export const LARGURA = 1080;
export const ALTURA = 1920;

const COR = { fundo: '#07040d', texto: '#f3e9da', ouro: '#f2c77b', ouro2: '#ffdca0', apagado: '#b9a9c9' };
const SERIF = '"Instrument Serif", Georgia, serif';
const MONO = '"Geist Mono", ui-monospace, monospace';

const FONTES = [
  ['Instrument Serif', '/olho/fonts/instrument-serif-latin-400-normal.woff2', { style: 'normal', weight: '400' }],
  ['Instrument Serif', '/olho/fonts/instrument-serif-latin-400-italic.woff2', { style: 'italic', weight: '400' }],
  ['Geist Mono', '/olho/fonts/geist-mono-latin-400-normal.woff2', { style: 'normal', weight: '400' }],
];
let promessaFontes = null;
function carregarFontes() {
  promessaFontes ||= Promise.all(FONTES.map(async ([familia, url, desc]) => {
    const f = new FontFace(familia, `url(${url}) format('woff2')`, desc);
    await f.load();
    document.fonts.add(f);
  })).catch((e) => { promessaFontes = null; throw e; });
  return promessaFontes;
}

function carregarImagem(src) {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error(`imagem ${src}`));
    img.src = src;
  });
}

function texto(ctx, t, x, y, { align = 'left' } = {}) {
  ctx.textAlign = align;
  ctx.fillText(t, x, y);
}
function quebrar(ctx, t, max) {
  const linhas = [];
  let atual = '';
  for (const p of t.split(' ')) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width > max && atual) { linhas.push(atual); atual = p; } else atual = teste;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/**
 * @param {{ nome: string, invertida: boolean, pratica: string, imagem: string, rotulo?: string }} p
 */
export async function desenharCartaStory({ nome, invertida, pratica, imagem, rotulo = 'TIRE A SUA CARTA' }) {
  await carregarFontes().catch(() => {});
  const W = LARGURA;
  const H = ALTURA;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, W, H);

  // Ilustração da carta, centralizada, ocupando a área de cima.
  const altoImg = Math.round(H * 0.64);
  try {
    const img = await carregarImagem(imagem);
    const escala = Math.max(W / img.width, altoImg / img.height);
    const w = img.width * escala;
    const h = img.height * escala;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, altoImg);
    ctx.clip();
    ctx.drawImage(img, (W - w) / 2, (altoImg - h) / 2, w, h);
    ctx.restore();
  } catch {
    ctx.fillStyle = '#120a1c';
    ctx.fillRect(0, 0, W, altoImg);
  }

  // Degradê pra fundir a imagem com o texto de baixo.
  const g = ctx.createLinearGradient(0, altoImg - 420, 0, H);
  g.addColorStop(0, 'rgba(7,4,13,0)');
  g.addColorStop(0.5, 'rgba(7,4,13,.88)');
  g.addColorStop(1, '#07040d');
  ctx.fillStyle = g;
  ctx.fillRect(0, altoImg - 420, W, H - (altoImg - 420));

  const cx = W / 2;
  ctx.textBaseline = 'alphabetic';

  ctx.font = `400 26px ${MONO}`;
  ctx.fillStyle = COR.ouro;
  texto(ctx, rotulo, cx, altoImg + 60, { align: 'center' });

  ctx.font = `400 84px ${SERIF}`;
  ctx.fillStyle = COR.texto;
  texto(ctx, nome, cx, altoImg + 160, { align: 'center' });
  if (invertida) {
    ctx.font = `italic 400 30px ${SERIF}`;
    ctx.fillStyle = COR.apagado;
    texto(ctx, 'invertida', cx, altoImg + 206, { align: 'center' });
  }

  ctx.font = `italic 400 36px ${SERIF}`;
  ctx.fillStyle = COR.ouro2;
  const max = W - 160;
  let y = altoImg + (invertida ? 300 : 280);
  for (const linha of quebrar(ctx, pratica, max).slice(0, 4)) { texto(ctx, linha, cx, y, { align: 'center' }); y += 46; }

  ctx.font = `400 22px ${MONO}`;
  ctx.fillStyle = COR.ouro;
  texto(ctx, 'intuitiveconcept.com.br', cx, H - 64, { align: 'center' });

  return cv;
}

export function canvasParaBlob(cv) {
  return new Promise((ok, erro) => cv.toBlob((b) => (b ? ok(b) : erro(new Error('canvas'))), 'image/png'));
}

/**
 * Desenha e compartilha (navigator.share com arquivo; sem suporte, baixa o PNG).
 * @param {{ nome: string, invertida: boolean, pratica: string, imagem: string, rotulo?: string, textoCompartilhar?: string }} p
 * @returns {Promise<'share'|'download'|'cancelado'>}
 */
export async function compartilharCarta({ nome, invertida, pratica, imagem, rotulo, textoCompartilhar = 'Tirei a minha carta · intuitiveconcept.com.br/tarot' }) {
  const cv = await desenharCartaStory({ nome, invertida, pratica, imagem, ...(rotulo && { rotulo }) });
  const blob = await canvasParaBlob(cv);
  const arquivo = new File([blob], 'minha-carta-do-tarot.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], text: textoCompartilhar });
      return 'share';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelado';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = arquivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'download';
}
