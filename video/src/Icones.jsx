// Ilustrações simples do terço inferior, ligadas à frase da cena.
// Traço dourado com brilho, sem texto (texto pequeno não se lê no celular).
// Cada ícone recebe `t` = segundos desde o começo da cena (pra animar por dentro)
// e desenha numa caixa de 560x300 (viewBox), centralizada na tela.

const OURO = '#ffd98a';
const CLARO = '#fff1c9';
const linha = { fill: 'none', stroke: OURO, strokeWidth: 9, strokeLinecap: 'round', strokeLinejoin: 'round' };
const cheio = { fill: OURO, stroke: 'none' };
const entre = (v, a, b) => Math.max(a, Math.min(b, v));

/** Balão de mensagem com os dois vistos acendendo (mensagem visualizada). */
function Mensagem({ t }) {
  const v1 = entre((t - 0.15) / 0.2, 0, 1);
  const v2 = entre((t - 0.4) / 0.2, 0, 1);
  return (
    <g>
      <path d="M90 40 h380 a40 40 0 0 1 40 40 v110 a40 40 0 0 1 -40 40 h-300 l-60 45 v-45 h-20 a40 40 0 0 1 -40 -40 v-110 a40 40 0 0 1 40 -40 z" {...linha} />
      <path d="M120 105 h250 M120 160 h170" {...linha} strokeWidth={14} opacity={0.55} />
      <path d="M352 168 l22 22 l44 -50" {...linha} stroke={CLARO} strokeWidth={11} opacity={v1} />
      <path d="M392 168 l22 22 l44 -50" {...linha} stroke={CLARO} strokeWidth={11} opacity={v2} />
    </g>
  );
}

/** Lua crescente com estrelinhas: "só no dia seguinte". */
function Lua({ t }) {
  const brilho = (k) => 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + k));
  return (
    <g>
      <path d="M300 40 a115 115 0 1 0 110 150 a95 95 0 1 1 -110 -150 z" {...linha} fill="rgba(255,217,138,.12)" />
      {[[140, 70, 0], [110, 190, 1.7], [440, 70, 2.9]].map(([x, y, k]) => (
        <path key={k} d={`M${x} ${y - 20} L${x + 6} ${y - 6} L${x + 20} ${y} L${x + 6} ${y + 6} L${x} ${y + 20} L${x - 6} ${y + 6} L${x - 20} ${y} L${x - 6} ${y - 6} Z`} {...cheio} opacity={brilho(k)} />
      ))}
    </g>
  );
}

/** Estrela de 4 pontas pulsando: o número aparecendo. */
function Estrela({ t }) {
  const s = 1 + 0.08 * Math.sin(t * 5);
  return (
    <g transform={`translate(280 150) scale(${s}) rotate(${t * 20})`}>
      <path d="M0 -120 L22 -22 L120 0 L22 22 L0 120 L-22 22 L-120 0 L-22 -22 Z" {...linha} fill="rgba(255,217,138,.18)" />
      <circle r={14} {...cheio} />
    </g>
  );
}

/** Balão de pensamento com 3 pontos acendendo um por um: "pensa três vezes". */
function Pensamento({ t }) {
  return (
    <g>
      <path d="M130 200 a70 70 0 0 1 20 -130 a90 90 0 0 1 160 -20 a80 80 0 0 1 130 60 a65 65 0 0 1 -30 110 z" {...linha} />
      <circle cx={130} cy={255} r={16} {...linha} />
      <circle cx={95} cy={290} r={9} {...linha} />
      {[0, 1, 2].map((k) => (
        <circle key={k} cx={215 + k * 70} cy={150} r={20} {...cheio} opacity={t > 0.15 + k * 0.32 ? 1 : 0.18} />
      ))}
    </g>
  );
}

/** Três pessoas; a do meio some e volta: "some do grupo". */
function Grupo({ t }) {
  const meio = 0.15 + 0.85 * (0.5 + 0.5 * Math.cos(t * 4));
  const pessoa = (x, op, key) => (
    <g key={key} opacity={op}>
      <circle cx={x} cy={110} r={42} {...linha} />
      <path d={`M${x - 80} 270 a80 80 0 0 1 160 0`} {...linha} />
    </g>
  );
  return <g>{pessoa(130, 1, 'a')}{pessoa(280, meio, 'b')}{pessoa(430, 1, 'c')}</g>;
}

/** Círculo com o visto se desenhando: "volta com tudo resolvido". */
function Volta({ t }) {
  const p = entre(t / 0.5, 0, 1);
  return (
    <g>
      <circle cx={280} cy={150} r={120} {...linha} strokeDasharray={754} strokeDashoffset={754 * (1 - p)} transform="rotate(-90 280 150)" />
      <path d="M220 152 l42 42 l82 -92" {...linha} stroke={CLARO} strokeWidth={13} strokeDasharray={220} strokeDashoffset={220 * (1 - entre((t - 0.3) / 0.35, 0, 1))} />
    </g>
  );
}

/** Alto-falante cortado: "silêncio". */
function Silencio({ t }) {
  const corte = entre((t - 0.1) / 0.3, 0, 1);
  return (
    <g>
      <path d="M150 115 h55 l75 -60 v190 l-75 -60 h-55 z" {...linha} fill="rgba(255,217,138,.12)" />
      <path d="M330 95 a80 80 0 0 1 0 110 M370 65 a125 125 0 0 1 0 170" {...linha} opacity={1 - corte * 0.75} />
      <path d={`M120 270 L${120 + 330 * corte} ${270 - 240 * corte}`} {...linha} stroke={CLARO} strokeWidth={12} />
    </g>
  );
}

/** Avião de papel voando: "manda pra quem é". */
function Aviao({ t }) {
  const x = Math.sin(t * 2.2) * 18;
  const y = -Math.abs(Math.sin(t * 2.2)) * 14;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M90 170 L470 50 L330 270 L260 190 Z M470 50 L260 190 L250 260" {...linha} fill="rgba(255,217,138,.12)" />
      <path d="M60 230 q60 -10 110 -40" {...linha} strokeDasharray="6 22" opacity={0.6} />
    </g>
  );
}

export const ICONES = { mensagem: Mensagem, lua: Lua, estrela: Estrela, pensamento: Pensamento, grupo: Grupo, volta: Volta, silencio: Silencio, aviao: Aviao };
