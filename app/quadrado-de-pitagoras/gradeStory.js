// app/quadrado-de-pitagoras/gradeStory.js — card de story (1080×1920) com a
// grade 3×3 da Psicomatriz. Mesmas fontes (FontFace) e o mesmo jeito de
// desenhar texto de app/tarot/cartaStory.js — aqui sem ilustração, só a
// grade desenhada em canvas.

export const LARGURA = 1080;
export const ALTURA = 1920;

const COR = { fundo: '#07040d', texto: '#f3e9da', ouro: '#f2c77b', ouro2: '#ffdca0', apagado: '#b9a9c9', linha: 'rgba(242,199,123,.25)' };
const SERIF = '"Instrument Serif", Georgia, serif';
const MONO = '"Geist Mono", ui-monospace, monospace';

const FONTES = [
  ['Instrument Serif', '/olho/fonts/instrument-serif-latin-400-normal.woff2', { style: 'normal', weight: '400' }],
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

function texto(ctx, t, x, y, { align = 'left' } = {}) {
  ctx.textAlign = align;
  ctx.fillText(t, x, y);
}

// Layout clássico (colunas 1-2-3 | 4-5-6 | 7-8-9): lido por coluna, de cima
// pra baixo — mesma ordem de app/quadrado-de-pitagoras/CalculadoraQuadrado.js.
const ORDEM_GRADE = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * @param {{ grade: Record<number, number>, numeros: { primeiro: number, segundo: number, terceiro: number, quarto: number } }} p
 */
export async function desenharGradeStory({ grade, numeros }) {
  await carregarFontes().catch(() => {});
  const W = LARGURA;
  const H = ALTURA;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  const cx = W / 2;

  ctx.font = `400 28px ${MONO}`;
  ctx.fillStyle = COR.ouro;
  texto(ctx, 'MINHA PSICOMATRIZ', cx, 180, { align: 'center' });

  ctx.font = `400 24px ${MONO}`;
  ctx.fillStyle = COR.apagado;
  texto(ctx, 'QUADRADO DE PITÁGORAS', cx, 220, { align: 'center' });

  // Grade 3×3, cada célula com os dígitos daquele número repetidos.
  const tam = 260;
  const gap = 24;
  const ladoGrade = tam * 3 + gap * 2;
  const x0 = cx - ladoGrade / 2;
  const y0 = 340;

  for (let col = 0; col < 3; col++) {
    for (let lin = 0; lin < 3; lin++) {
      const numero = ORDEM_GRADE[col * 3 + lin];
      const qtd = grade?.[numero] || 0;
      const x = x0 + col * (tam + gap);
      const y = y0 + lin * (tam + gap);

      ctx.strokeStyle = qtd ? COR.linha : 'rgba(185,169,201,.25)';
      ctx.lineWidth = qtd ? 2 : 1;
      if (!qtd) ctx.setLineDash([8, 8]); else ctx.setLineDash([]);
      ctx.strokeRect(x, y, tam, tam);
      ctx.setLineDash([]);

      const centroX = x + tam / 2;
      const centroY = y + tam / 2;

      if (qtd) {
        const digitos = String(numero).repeat(qtd);
        const tamanhoFonte = digitos.length > 5 ? 34 : digitos.length > 3 ? 42 : 56;
        ctx.font = `400 ${tamanhoFonte}px ${SERIF}`;
        ctx.fillStyle = COR.ouro;
        texto(ctx, digitos, centroX, centroY + tamanhoFonte * 0.32, { align: 'center' });
      } else {
        ctx.font = `400 22px ${MONO}`;
        ctx.fillStyle = COR.apagado;
        texto(ctx, '—', centroX, centroY + 8, { align: 'center' });
      }
    }
  }

  // Os 4 números de trabalho, embaixo da grade.
  const yNumeros = y0 + ladoGrade + 110;
  ctx.font = `400 20px ${MONO}`;
  ctx.fillStyle = COR.apagado;
  texto(ctx, '1º · 2º · 3º · 4º NÚMERO', cx, yNumeros, { align: 'center' });
  ctx.font = `400 54px ${SERIF}`;
  ctx.fillStyle = COR.ouro2;
  texto(ctx, `${numeros.primeiro} · ${numeros.segundo} · ${numeros.terceiro} · ${numeros.quarto}`, cx, yNumeros + 72, { align: 'center' });

  ctx.font = `400 22px ${MONO}`;
  ctx.fillStyle = COR.ouro;
  texto(ctx, 'intuitiveconcept.com.br/quadrado-de-pitagoras', cx, H - 64, { align: 'center' });

  return cv;
}

export function canvasParaBlob(cv) {
  return new Promise((ok, erro) => cv.toBlob((b) => (b ? ok(b) : erro(new Error('canvas'))), 'image/png'));
}

/**
 * Desenha e compartilha (navigator.share com arquivo; sem suporte, baixa o PNG).
 * @returns {Promise<'share'|'download'|'cancelado'>}
 */
export async function compartilharGrade({ grade, numeros }) {
  const cv = await desenharGradeStory({ grade, numeros });
  const blob = await canvasParaBlob(cv);
  const arquivo = new File([blob], 'minha-psicomatriz.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], text: 'Fiz a minha Psicomatriz (Quadrado de Pitágoras) · intuitiveconcept.com.br/quadrado-de-pitagoras' });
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
