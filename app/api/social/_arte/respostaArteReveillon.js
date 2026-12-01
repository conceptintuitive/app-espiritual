// Artes do conteúdo especial de Réveillon (lib/reveillon2027Conteudo.js). SÓ
// SERVIDOR. Reaproveita o mesmo traço visual da automação social diária
// (céu de Brasília, Instrument Serif + Geist Mono, dourado sobre #07040d —
// skyDoDisco/fontes de app/blog/_capa/respostaCapa.js, svgDoCeu de
// lib/blogCapa.js), mas em arquivo próprio: nada aqui é lido ou chamado pelo
// rodízio diário (app/api/social/_arte/respostaArte.js), de propósito.
//
//   rv1…rv7   1080x1350 JPEG  as 7 telas do carrossel
//   storyrv   1080x1920 JPEG  Story lembrete do dia 28/12

import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { svgDoCeu } from '@/lib/blogCapa';
import { skyDoDisco, fontes } from '@/app/blog/_capa/respostaCapa';
import { TELAS_CARROSSEL, KICKER_CARROSSEL, CORES_ANO_PESSOAL, STORY_LEMBRETE } from '@/lib/reveillon2027Conteudo';

const OURO = '#f2c77b';
const TEXTO = '#f3e9da';
const APAGADO = '#b9a9c9';
const AREIA = '#d9cbb8';
const LINHA = 'rgba(242,199,123,.28)';
const SERIF = 'Instrument Serif, Noto Sans Symbols, Noto Sans Symbols 2, Noto Sans Math';
const MONO = 'Geist Mono';

const SITE = 'intuitiveconcept.com.br';
const FORMATOS = { rv: { width: 1080, height: 1350 }, storyrv: { width: 1080, height: 1920 }, ceurv: { width: 1080, height: 1920 } };

const mono = (tam, cor = AREIA, extra = {}) => ({ fontFamily: MONO, fontSize: tam, letterSpacing: '0.18em', textTransform: 'uppercase', color: cor, ...extra });
const serif = (tam, cor = TEXTO, extra = {}) => ({ fontFamily: SERIF, fontSize: tam, lineHeight: 1.12, color: cor, ...extra });
const svg64 = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const porTamanho = (texto, faixas) => faixas.find(([max]) => String(texto || '').length <= max)?.[1] ?? faixas[faixas.length - 1][1];

function Fundo({ svg, W, H, escurecer = 0.5 }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={svg64(svg)} width={W} height={H} style={{ position: 'absolute', top: 0, left: 0 }} />
      <div style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, display: 'flex', backgroundColor: `rgba(7,4,13,${escurecer})` }} />
    </>
  );
}

function Rodape() {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <span style={mono(19, 'rgba(217,203,184,.75)')}>{SITE}</span>
      <span style={mono(19, 'rgba(217,203,184,.6)')}>Réveillon 2027</span>
    </div>
  );
}

/** Lista compacta de Anos Pessoais + cor + tema (telas 4 e 5 do carrossel). */
function TelaCores({ anos }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {anos.map((n, k) => {
        const c = CORES_ANO_PESSOAL[n];
        return (
          <div key={n} style={{ display: 'flex', alignItems: 'flex-start', gap: 18, paddingTop: 14, paddingBottom: 14, borderTop: k ? `1px solid ${LINHA}` : 'none' }}>
            <span style={serif(34, OURO, { width: 54 })}>{n}</span>
            <div style={{ display: 'flex', width: 30, height: 30, borderRadius: 999, backgroundColor: c.hex, border: '1px solid rgba(243,233,218,.3)', marginTop: 4 }} />
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <span style={mono(18, OURO, { letterSpacing: '0.14em' })}>{c.cor}{c.mestre ? ' · mestre' : ''}</span>
              <span style={{ fontFamily: MONO, fontSize: 21, lineHeight: 1.3, color: AREIA, marginTop: 4 }}>{c.tema}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TelaCarrossel({ k, ceu }) {
  const { width: W, height: H } = FORMATOS.rv;
  const total = TELAS_CARROSSEL.length;
  const tela = TELAS_CARROSSEL[k];
  const capa = k === 0;
  const cta = k === total - 1;
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', backgroundColor: '#07040d' }}>
      <Fundo svg={ceu.svg} W={W} H={H} escurecer={capa || cta ? 0.42 : 0.6} />
      <div style={{ position: 'absolute', left: 84, right: 84, top: 78, bottom: 56, display: 'flex', flexDirection: 'column' }}>
        <span style={mono(23, OURO)}>{capa ? KICKER_CARROSSEL : `${k + 1}/${total}`}</span>
        <div style={{ display: 'flex', flexGrow: 1 }} />
        {tela.anos ? (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={serif(56, OURO, { lineHeight: 1.1, marginBottom: 10 })}>{tela.titulo}</span>
            <TelaCores anos={tela.anos} />
          </div>
        ) : cta ? (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={serif(76, OURO, { lineHeight: 1.08 })}>{tela.titulo}</span>
            <span style={serif(40, TEXTO, { marginTop: 24, lineHeight: 1.2 })}>{tela.texto}</span>
            <span style={mono(24, OURO, { marginTop: 36 })}>Link na bio · {SITE}</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={serif(porTamanho(tela.titulo, [[40, 72], [70, 60]]), capa ? TEXTO : OURO, { lineHeight: 1.1 })}>{tela.titulo}</span>
            {tela.texto && <span style={serif(porTamanho(tela.texto, [[100, 46], [180, 40]]), capa ? AREIA : TEXTO, { marginTop: 24, lineHeight: 1.24 })}>{tela.texto}</span>}
          </div>
        )}
        <div style={{ display: 'flex', flexGrow: 1.4 }} />
        {capa && <span style={mono(20, AREIA, { marginBottom: 16 })}>Arrasta pro lado →</span>}
        <Rodape />
      </div>
    </div>
  );
}

function StoryReveillon({ ceu }) {
  const { width: W, height: H } = FORMATOS.storyrv;
  return (
    <div style={{ width: W, height: H, display: 'flex', position: 'relative', backgroundColor: '#07040d' }}>
      <Fundo svg={ceu.svg} W={W} H={H} escurecer={0.48} />
      <div style={{ position: 'absolute', left: 90, right: 90, top: Math.round(H * 0.3), height: Math.round(H * 0.4), display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={mono(26, OURO)}>Réveillon 2027</span>
        <span style={serif(porTamanho(STORY_LEMBRETE.titulo, [[40, 76], [70, 64]]), TEXTO, { marginTop: 26, lineHeight: 1.14 })}>{STORY_LEMBRETE.titulo}</span>
        <span style={mono(26, OURO, { marginTop: 34 })}>{STORY_LEMBRETE.cta}</span>
      </div>
      <div style={{ position: 'absolute', left: 90, right: 90, bottom: 70, display: 'flex', justifyContent: 'space-between' }}>
        <span style={mono(19, 'rgba(217,203,184,.7)')}>{SITE}</span>
      </div>
    </div>
  );
}

/**
 * A arte pedida.
 * @param {{ formato: string, data?: string }} p  formato: 'rv1'…'rv7' | 'storyrv'
 * @returns {Promise<{ buffer: Buffer, tipo: string }|null>}
 */
export async function gerarArteReveillon({ formato, data = '2026-12-13' }) {
  const [sky, fonts] = await Promise.all([skyDoDisco(), fontes()]);
  let el;
  const mCarrossel = /^rv([1-7])$/.exec(formato || '');
  if (mCarrossel) {
    const { width: W, height: H } = FORMATOS.rv;
    el = <TelaCarrossel k={Number(mCarrossel[1]) - 1} ceu={svgDoCeu(sky, data, { W, H, rotulos: false })} />;
  } else if (formato === 'storyrv') {
    const { width: W, height: H } = FORMATOS.storyrv;
    el = <StoryReveillon ceu={svgDoCeu(sky, data, { W, H, rotulos: false })} />;
  } else if (formato === 'ceurv') {
    const { width: W, height: H } = FORMATOS.ceurv;
    const ceu = svgDoCeu(sky, data, { W, H, rotulos: false });
    el = <div style={{ width: W, height: H, display: 'flex', position: 'relative', backgroundColor: '#07040d' }}><Fundo svg={ceu.svg} W={W} H={H} escurecer={0.25} /></div>;
  } else {
    return null;
  }
  const dims = mCarrossel ? FORMATOS.rv : formato === 'ceurv' ? FORMATOS.ceurv : FORMATOS.storyrv;
  const png = Buffer.from(await new ImageResponse(el, { width: dims.width, height: dims.height, fonts }).arrayBuffer());
  return { buffer: await sharp(png).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer(), tipo: 'image/jpeg' };
}
