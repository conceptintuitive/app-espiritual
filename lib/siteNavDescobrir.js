// lib/siteNavDescobrir.js — dados do menu Descobrir (app/components/SiteNav.js),
// separados num módulo puro (sem JSX) pra poder testar sem precisar montar o
// componente: tests/reveillon2027.test.js confere descobrirAtual().

// Dois grupos (nov/2026): ferramentas que calculam na hora e guias que
// explicam cada sistema (os de Previsão do Ano e Compatibilidade Completa
// levam pro resultado de quem já tem mapa). Tudo aqui é grátis de abrir.
export const DESCOBRIR_BASE = [
  { href: '/ceu', label: 'Céu do nascimento', key: 'ceu', selo: 'porta principal', grupo: 'calcular' },
  { href: '/anjo-da-guarda', label: 'Anjo da Guarda', key: 'anjo', grupo: 'calcular' },
  { href: '/kin-maia', label: 'Kin Maia', key: 'kin-maia', grupo: 'calcular' },
  { href: '/astrologia-chinesa', label: 'Astrologia Chinesa', key: 'astrologia-chinesa', grupo: 'calcular' },
  { href: '/compatibilidade', label: 'Compatibilidade', key: 'compatibilidade', grupo: 'calcular' },
  { href: '/hexagrama-do-dia', label: 'Hexagrama do Dia', key: 'hexagrama', grupo: 'calcular' },
  { href: '/ano-pessoal-2027', label: 'Ano Pessoal 2027', key: 'ano-pessoal-2027', grupo: 'calcular' },
  { href: '/quadrado-de-pitagoras', label: 'Quadrado de Pitágoras', key: 'quadrado-pitagoras', grupo: 'calcular' },
  { href: '/signos', label: 'Signos', key: 'signos', grupo: 'guias' },
  { href: '/numerologia', label: 'Numerologia', key: 'numerologia', grupo: 'guias' },
  { href: '/tarot', label: 'Tarô', key: 'tarot', grupo: 'guias' },
  { href: '/human-design', label: 'Human Design', key: 'human-design', grupo: 'guias' },
  { href: '/previsao-do-ano', label: 'Previsão do Ano', key: 'previsao-guia', grupo: 'guias' },
  { href: '/compatibilidade-completa', label: 'Compatibilidade Completa', key: 'compat-completa-guia', grupo: 'guias' },
  { href: '/blog', label: 'Blog', key: 'blog', grupo: 'guias' },
];
export const GRUPOS_DESCOBRIR = [
  { chave: 'calcular', rotulo: 'Grátis, na hora' },
  { chave: 'guias', rotulo: 'Entenda cada sistema' },
];

// Item temporário do Réveillon (dez/2026–jan/2027): primeiro da coluna
// "Grátis, na hora", some sozinho depois do corte, sem precisar de deploy —
// reveillonAtivo() (lib/reveillon2027.js) é a mesma checagem da faixa da
// home (app/page.js) e do link na Previsão do Ano.
import { reveillonAtivo } from './reveillon2027.js';

const ITEM_REVEILLON = { href: '/cor-do-reveillon-2027', label: 'Cor do Réveillon 2027', key: 'reveillon-cor', selo: 'réveillon', grupo: 'calcular' };
export const descobrirAtual = (agora = new Date()) => (reveillonAtivo(agora) ? [ITEM_REVEILLON, ...DESCOBRIR_BASE] : DESCOBRIR_BASE);

export const CHAVES_DESCOBRIR = new Set([...DESCOBRIR_BASE.map((i) => i.key), ITEM_REVEILLON.key, 'explorar']);
