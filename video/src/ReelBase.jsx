// Composição base do Reels/TikTok (1080x1920, 30fps, 12–20s).
// Camadas, de trás pra frente:
//   1. céu real do dia (SVG do lib/blogCapa.js) com zoom e giro que fecham o ciclo
//   2. poeira dourada, estrelas cadentes e um flare de luz girando em volta do centro
//   3. elemento grande da cena (número ou palavra): corte seco, pop de escala
//      (spring) na entrada e zoom contínuo no número
//   4. flash + anel de luz em cada corte (troca visual forte a cada 1,5–2s)
//   5. legenda palavra por palavra no meio (falada em dourado; palavra-chave
//      ganha pop de escala)
//   6. ilustração do terço inferior ligada à frase (balão, lua, avião…)
//   7. marca @intuitive.concept, grande o bastante pra se ler
// Primeiro quadro já com a palavra/número e o gancho na tela: sem abertura, sem fade.
// Zonas seguras do Instagram/TikTok: nada importante acima de y 150, abaixo de
// y 1500 nem nos 150px da direita (botões).

import { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, delayRender, continueRender } from 'remotion';
import { loadFont } from '@remotion/fonts';
import { blocosDaLegenda, linhasDoBloco, legendaNoTempo, cenaNoTempo, cenasComRitmo, movimentoDoFundo } from './tempo.js';
import { ICONES } from './Icones.jsx';
import { fitText, measureText } from '@remotion/layout-utils';

const OURO = '#ffd98a';
const CLARO = '#fff1c9';
const TEXTO = '#fbf4e8';
const FUNDO = '#07040d';
const GLOW = '0 0 24px rgba(255,226,160,.95), 0 0 70px rgba(255,196,96,.75), 0 0 160px rgba(255,170,60,.45)';

const fonte = (family, arquivo, extra = {}) => loadFont({ family, url: staticFile(`fonts/${arquivo}`), ...extra });
// Todas as fontes carregadas antes do 1º quadro: o fitText mede a palavra com a fonte de verdade.
const FONTES = Promise.all([
  fonte('Instrument Serif', 'instrument-serif-latin-400-normal.woff2'),
  fonte('Instrument Serif', 'instrument-serif-latin-400-italic.woff2', { style: 'italic' }),
  fonte('Geist', 'geist-sans-latin-400-normal.woff2', { weight: '400' }),
  fonte('Geist', 'geist-sans-latin-600-normal.woff2', { weight: '600' }),
]);

function useFontesProntas() {
  const [pronto, setPronto] = useState(false);
  const [espera] = useState(() => delayRender('fontes'));
  useEffect(() => {
    FONTES.then(() => { setPronto(true); continueRender(espera); });
  }, [espera]);
  return pronto;
}

const src = (s) => (!s ? null : /^https?:\/\//.test(s) ? s : staticFile(s));
const entre = (v, a, b) => Math.max(a, Math.min(b, v));

// Posições fixas (pseudoaleatórias, sempre iguais em todo render).
function aleatorio(semente) {
  let s = semente;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const r1 = aleatorio(7);
// Poeira: velocidade que dá voltas inteiras na duração do vídeo, pra emendar no loop.
const POEIRA = Array.from({ length: 56 }, () => ({ x: r1() * 1080, y: r1() * 1920, tam: 2 + r1() * 5, voltas: 1 + Math.floor(r1() * 2), brilho: 0.3 + r1() * 0.6, fase: r1() }));

/** Estrelas cadentes: uma a cada ~3s, nenhuma cruzando o fim (o loop emenda limpo). */
function cadentes(duracao) {
  const r = aleatorio(31);
  const lista = [];
  for (let t = 0.9; t < duracao - 1; t += 2.6 + r() * 0.8) lista.push({ t, x: 300 + r() * 650, y: 260 + r() * 450, ang: 200 + r() * 25 });
  return lista;
}

function Fundo({ ceu, t, duracao, flash }) {
  const { escala, giro } = movimentoDoFundo(t, duracao);
  const fase = (2 * Math.PI * t) / duracao;
  // flare: dá uma volta inteira em torno do elemento grande na duração do vídeo
  const fx = 540 + Math.cos(fase - 1) * 330;
  const fy = 580 + Math.sin(fase - 1) * 260;
  return (
    <AbsoluteFill style={{ backgroundColor: FUNDO, overflow: 'hidden' }}>
      {ceu && (
        <Img src={src(ceu)} style={{ position: 'absolute', width: 2400, height: 2400, left: (1080 - 2400) / 2, top: (1920 - 2400) / 2, transform: `scale(${escala}) rotate(${giro}deg)`, filter: 'brightness(1.15)' }} />
      )}
      {POEIRA.map((p, i) => {
        const y = (((p.y - (t / duracao) * 1920 * p.voltas) % 1920) + 1920) % 1920;
        const pisca = 0.55 + 0.45 * Math.sin(2 * Math.PI * ((t / duracao) * 6 + p.fase));
        return <div key={i} style={{ position: 'absolute', left: p.x, top: y, width: p.tam, height: p.tam, borderRadius: '50%', background: CLARO, opacity: p.brilho * pisca, boxShadow: `0 0 ${p.tam * 4}px ${OURO}` }} />;
      })}
      {cadentes(duracao).map((c) => {
        const idade = t - c.t;
        if (idade < 0 || idade > 0.75) return null;
        const p = idade / 0.75;
        const rad = (c.ang * Math.PI) / 180;
        const x = c.x + Math.cos(rad) * 520 * p;
        const y = c.y - Math.sin(rad) * 520 * p;
        return (
          <div key={c.t} style={{ position: 'absolute', left: x, top: y, width: 280, height: 5, transformOrigin: '0 50%', transform: `rotate(${180 - c.ang}deg)`, background: `linear-gradient(90deg, ${CLARO}, rgba(255,217,138,0))`, opacity: Math.sin(Math.PI * p), boxShadow: `0 0 18px ${OURO}`, borderRadius: 4 }} />
        );
      })}
      <div style={{ position: 'absolute', left: fx - 260, top: fy - 260, width: 520, height: 520, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,236,190,.55) 0%, rgba(255,200,110,.18) 22%, rgba(255,200,110,0) 60%)', mixBlendMode: 'screen' }} />
      {/* véu: contraste pra legenda (meio) e ilustração (baixo) */}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(7,4,13,.3) 0%, rgba(7,4,13,0) 15%, rgba(7,4,13,0) 45%, rgba(7,4,13,.55) 58%, rgba(7,4,13,.55) 82%, rgba(7,4,13,.8) 100%)' }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 55% at 50% 32%, rgba(255,200,110,${flash * 0.07}), rgba(255,200,110,0) 70%)`, mixBlendMode: 'screen' }} />
    </AbsoluteFill>
  );
}

// Maior escala que a palavra gigante chega a ter: punch-in da variante (1,22),
// zoom contínuo (1,05) e o pico da mola do pop (~1,04).
const ZOOM_MAX_PALAVRA = 1.22 * 1.05 * 1.04;
const LARGURA_MAX = 1080 * 0.85;

/** Tamanho da fonte do elemento grande: número ocupa ~metade da tela; palavra
 * medida de verdade (fitText) pra caber em 85% da largura já no zoom máximo. */
function tamanhoDoElemento(valor) {
  const v = String(valor);
  if (/^\d{1,2}$/.test(v)) return v.length === 1 ? 740 : 560;
  const { fontSize } = fitText({ text: v, withinWidth: LARGURA_MAX / ZOOM_MAX_PALAVRA, fontFamily: 'Instrument Serif', fontStyle: 'italic', fontWeight: '400' });
  return Math.min(340, fontSize);
}

// Enquadramentos dos cortes extras de uma mesma cena: muda a composição sem
// mudar o assunto (punch-in, leve giro, deslocamento).
const VARIANTES = [
  { s: 1, r: 0, y: 0 },
  { s: 1.22, r: -3, y: 30 },
  { s: 0.9, r: 2.5, y: -20 },
  { s: 1.12, r: 0, y: 10 },
];

function Elemento({ cena, pop, t }) {
  const numero = /^\d/.test(String(cena.valor));
  const v = VARIANTES[(cena.variante || 0) % VARIANTES.length];
  // zoom contínuo, contado desde o começo da cena (não recomeça nos cortes extras); mais forte no número
  const ini = cena.inicioDaCena ?? 0;
  const dur = Math.max(0.5, (cena.fimDaCena ?? ini + 2) - ini);
  const zoom = 1 + (numero ? 0.12 : 0.05) * entre((t - ini) / dur, 0, 1);
  // no número o punch-in é menor (ele já é enorme e já tem o zoom contínuo)
  const vs = numero ? 1 + (v.s - 1) * 0.3 : v.s;
  const escala = interpolate(pop, [0, 1], [0.55, 1]) * vs * zoom;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 230, height: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `translateY(${v.y}px) scale(${escala}) rotate(${v.r}deg)` }}>
      <div style={{ fontFamily: '"Instrument Serif", serif', fontStyle: numero ? 'normal' : 'italic', fontSize: tamanhoDoElemento(cena.valor), lineHeight: numero ? 0.82 : 0.95, color: CLARO, textAlign: 'center', whiteSpace: 'nowrap', textShadow: GLOW, letterSpacing: numero ? '-0.02em' : '-0.01em', WebkitTextStroke: `2px ${OURO}` }}>
        {cena.valor}
      </div>
    </div>
  );
}

function Anel({ idade }) {
  if (idade < 0 || idade > 0.6) return null;
  const p = idade / 0.6;
  const r = interpolate(p, [0, 1], [240, 820], { easing: Easing.out(Easing.quad) });
  return <div style={{ position: 'absolute', left: 540 - r, top: 580 - r, width: r * 2, height: r * 2, borderRadius: '50%', border: `${4 - 3 * p}px solid ${OURO}`, opacity: 0.45 * (1 - p) }} />;
}

// Largura útil da legenda (1080 - 70 - 150) com folga pro pop de escala
const LEGENDA_LARGURA = 860 / 1.1;
const medirLegenda = (texto, tamanho) => {
  // espaço entre palavras do layout é 0.34em (columnGap), maior que o espaço da fonte
  const n = texto.split(' ').length - 1;
  return measureText({ text: texto.replace(/ /g, ''), fontFamily: 'Geist', fontWeight: '600', fontSize: tamanho, letterSpacing: '-0.015em' }).width + n * 0.34 * tamanho;
};

function Legenda({ palavras, blocos, destaques, t, fps }) {
  const { bloco, palavra } = legendaNoTempo(blocos, palavras, t);
  if (bloco < 0) return null;
  const b = blocos[bloco];
  const textos = palavras.slice(b.de, b.ate).map((w) => w.texto);
  // linhas calculadas aqui (não pelo navegador): última linha nunca com 1 palavra só
  const { linhas, tamanho } = linhasDoBloco(textos, { largura: LEGENDA_LARGURA, tamanho: 88, medir: medirLegenda });
  const palavra1 = (k) => {
    const i = b.de + k;
    const w = palavras[i];
    const falada = i === palavra;
    const ja = palavra >= 0 && i < palavra;
    const chave = destaques.has(i);
    // pop (spring) quando a palavra-chave é falada; ela fica dourada depois.
    // A escala vai só no span de dentro: o de fora guarda o lugar e o
    // espaço entre as palavras (columnGap) nunca some.
    const desde = Math.round((t - w.ini) * fps);
    const acesa = chave && desde >= 0;
    const pop = acesa ? spring({ frame: desde, fps, config: { damping: 8, stiffness: 220, mass: 0.6 } }) : 0;
    const escala = acesa ? interpolate(pop, [0, 1], [1.22, 1.06]) : falada ? 1.04 : 1;
    return (
      <span key={i} style={{ display: 'inline-block' }}>
        <span style={{ display: 'inline-block', color: falada || acesa ? OURO : TEXTO, opacity: falada || ja || (palavra < 0 && bloco === 0) ? 1 : 0.4, transform: `scale(${escala})`, transformOrigin: '50% 60%', textShadow: acesa ? `${GLOW}, 0 4px 24px ${FUNDO}` : `0 4px 30px ${FUNDO}, 0 0 3px ${FUNDO}` }}>
          {w.texto}
        </span>
      </span>
    );
  };
  return (
    <div style={{ position: 'absolute', left: 70, right: 150, top: 930, height: 290, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', rowGap: '0.08em', fontFamily: 'Geist, sans-serif', fontWeight: 600, fontSize: tamanho, lineHeight: 1.12, letterSpacing: '-0.015em' }}>
      {linhas.map((linha, n) => (
        <div key={n} style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', columnGap: '0.34em', whiteSpace: 'nowrap' }}>
          {linha.map(palavra1)}
        </div>
      ))}
    </div>
  );
}

// Ano Pessoal: a conta ensinada na tela durante a frase "soma o dia e o mês do
// seu aniversário com 2027". Data de exemplo → algarismos entrando um a um
// (os de 2027 em dourado) → a soma → a redução → "Ano N" grande.
// Tempos relativos à duração da cena (a fala dessa frase dura uns 3s).
function Conta({ cena, t, fps }) {
  const c = cena.conta;
  const ini = cena.inicioDaCena ?? cena.ini ?? 0;
  const dur = Math.max(1.6, (cena.fimDaCena ?? ini + 3) - ini);
  const p = (t - ini) / dur; // 0 → 1 ao longo da cena
  const aparece = (quando) => {
    const f = Math.round((p - quando) * dur * fps);
    return f < 0 ? 0 : spring({ frame: f, fps, config: { damping: 12, stiffness: 220, mass: 0.6 } });
  };
  const doAno = c.termos.length - c.ano_serie.length; // daqui em diante são os algarismos de 2027
  const linhas = [
    { termos: c.termos, soma: c.soma },
    ...c.passos,
  ];
  // janela de cada etapa: termos da 1ª linha entre 0,08 e 0,5; a soma logo depois;
  // cada redução num pedaço do que sobra até 0,78; "Ano N" em 0,8
  const fimTermos = 0.5;
  const passoRed = linhas.length > 1 ? (0.76 - 0.6) / (linhas.length - 1) : 0;
  const tamanho = 104;
  const Peca = ({ texto, quando, ouro, grande }) => {
    const a = aparece(quando);
    return (
      <span style={{ display: 'inline-block', opacity: a, transform: `translateY(${(1 - a) * 30}px) scale(${interpolate(a, [0, 1], [0.6, 1])})`, color: ouro ? OURO : CLARO, textShadow: ouro ? GLOW : `0 0 18px rgba(255,226,160,.5)`, fontSize: grande ? tamanho * 1.15 : tamanho }}>
        {texto}
      </span>
    );
  };
  const anoN = aparece(0.8);
  return (
    <div style={{ position: 'absolute', left: 70, right: 150, top: 230, height: 690, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', rowGap: 18, fontFamily: '"Instrument Serif", serif', lineHeight: 1 }}>
      <div style={{ fontFamily: 'Geist, sans-serif', fontWeight: 600, fontSize: 46, letterSpacing: '0.06em', color: TEXTO, opacity: aparece(0) * 0.9, marginBottom: 6 }}>
        EX.: {c.data} + {c.ano_serie}
      </div>
      {linhas.map((l, n) => {
        const base = n === 0 ? 0.08 : 0.6 + passoRed * (n - 1) + 0.02;
        const passo = n === 0 ? (fimTermos - 0.08) / Math.max(1, l.termos.length) : 0.025;
        const fimDaLinha = base + passo * l.termos.length;
        // linha anterior some um pouco quando a redução entra
        const apaga = n < linhas.length - 1 ? interpolate(aparece(0.6 + passoRed * n), [0, 1], [1, 0.45]) : 1;
        return (
          <div key={n} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', columnGap: 10, rowGap: 4, opacity: n === linhas.length - 1 ? interpolate(anoN, [0, 1], [1, 0.5]) : apaga, whiteSpace: 'nowrap' }}>
            {n > 0 && <Peca texto="→" quando={base - 0.01} />}
            {l.termos.map((d, i) => (
              <span key={i} style={{ display: 'inline-flex', columnGap: 10 }}>
                {i > 0 && <Peca texto="+" quando={base + passo * i - 0.005} />}
                <Peca texto={d} quando={base + passo * i} ouro={n === 0 && i >= doAno} />
              </span>
            ))}
            <Peca texto="=" quando={fimDaLinha + 0.02} />
            <Peca texto={String(l.soma)} quando={fimDaLinha + 0.05} ouro grande />
          </div>
        );
      })}
      <div style={{ fontStyle: 'italic', fontSize: 170, color: CLARO, WebkitTextStroke: `2px ${OURO}`, textShadow: GLOW, opacity: anoN, transform: `scale(${interpolate(anoN, [0, 1], [0.5, 1])})`, marginTop: 10, whiteSpace: 'nowrap' }}>
        Ano {c.ano}
      </div>
    </div>
  );
}

// Cena sem palavra gigante: o ícone ocupa o alto da tela, grande.
const ICONE_NO_ALTO = { top: 430, escala: 1.5 };

function Ilustracao({ cena, t, pop, noAlto }) {
  const Icone = ICONES[cena.icone];
  if (!Icone) return null;
  const local = t - (cena.inicioDaCena ?? cena.ini ?? 0);
  const boia = Math.sin(t * 2.4) * 8;
  const v = noAlto ? VARIANTES[(cena.variante || 0) % VARIANTES.length] : { s: 1, r: 0, y: 0 };
  const base = noAlto ? ICONE_NO_ALTO.escala * v.s : 1;
  return (
    <div style={{ position: 'absolute', left: 260, width: 560, top: noAlto ? ICONE_NO_ALTO.top : 1215, height: 300, transform: `translateY(${boia + v.y}px) scale(${base * interpolate(pop, [0, 1], [0.4, 1])}) rotate(${v.r}deg)`, filter: 'drop-shadow(0 0 14px rgba(255,217,138,.8)) drop-shadow(0 0 40px rgba(255,190,90,.45))' }}>
      <svg viewBox="0 0 560 300" width={560} height={300} overflow="visible">
        <Icone t={local} />
      </svg>
    </div>
  );
}

export function ReelBase(props) {
  return useFontesProntas() ? <Reel {...props} /> : null;
}

function Reel({ palavras = [], cenas = [], destaques = [], voz, trilha, ceu, marca = '@intuitive.concept', volumes = {} }) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const duracao = durationInFrames / fps;
  const t = frame / fps;
  const blocos = blocosDaLegenda(palavras);
  const cortes = cenasComRitmo(cenas, duracao);
  const k = cenaNoTempo(cortes, t);
  const cena = cortes[k] || { valor: '' };
  const primeiro = k === 0;
  const desdeCorte = Math.round((t - (cena.ini || 0)) * fps);
  // corte seco: sem fade; o elemento entra com pop (spring). A 1ª cena já começa pronta.
  const pop = primeiro ? 1 : spring({ frame: desdeCorte, fps, config: { damping: 11, stiffness: 200, mass: 0.7 } });
  const popIcone = primeiro || cena.sub ? 1 : spring({ frame: desdeCorte - 2, fps, config: { damping: 10, stiffness: 180, mass: 0.7 } });
  // clarão dourado de no máximo 4 quadros (some no 4º)
  const quadrosDesdeCorte = frame - Math.round((cena.ini || 0) * fps);
  const flash = primeiro || quadrosDesdeCorte >= 4 ? 0 : (1 - quadrosDesdeCorte / 4) * (cena.sub ? 0.5 : 1);
  const vol = { voz: 1, trilha: 0.12, whoosh: 0.3, whooshSub: 0.16, brilho: 0.16, ...volumes };

  return (
    <AbsoluteFill style={{ backgroundColor: FUNDO }}>
      <Fundo ceu={ceu} t={t} duracao={duracao} flash={flash} />
      {!primeiro && <Anel idade={t - cena.ini} />}
      {cena.forte && <Elemento cena={cena} pop={pop} t={t} />}
      {cena.conta && <Conta cena={cena} t={t} fps={fps} />}
      <Legenda palavras={palavras} blocos={blocos} destaques={new Set(destaques)} t={t} fps={fps} />
      {!cena.conta && <Ilustracao cena={cena} t={t} pop={cena.forte ? popIcone : pop} noAlto={!cena.forte} />}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center', fontFamily: 'Geist, sans-serif', fontWeight: 600, fontSize: 44, letterSpacing: '0.02em', color: TEXTO, opacity: 0.85, textShadow: `0 2px 18px ${FUNDO}` }}>{marca}</div>

      {voz && <Audio src={src(voz)} volume={vol.voz} />}
      {trilha && <Audio src={src(trilha)} volume={(f) => vol.trilha * interpolate(f, [0, 12, durationInFrames - 20, durationInFrames], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} loop />}
      {cortes.filter((c) => c.ini > 0).map((c) => (
        <Sequence key={`w${c.ini}`} from={Math.max(0, Math.round((c.ini - 0.2) * fps))} durationInFrames={20}>
          <Audio src={staticFile('sfx/whoosh.mp3')} volume={c.sub ? vol.whooshSub : vol.whoosh} />
        </Sequence>
      ))}
      {cortes.filter((c) => !c.sub && /^\d/.test(String(c.valor))).map((c) => (
        <Sequence key={`b${c.ini}`} from={Math.round(c.ini * fps)} durationInFrames={34}>
          <Audio src={staticFile('sfx/brilho.mp3')} volume={vol.brilho} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
