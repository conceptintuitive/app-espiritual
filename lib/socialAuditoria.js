// lib/socialAuditoria.js — auditoria retroativa dos posts sociais (dez/2026):
// lê o texto das telas e da legenda que já saíram (social_conteudos) e aponta
// o que quebra as regras de clareza do GUIA_EDITORIAL (jargão técnico,
// afirmação mística absoluta, nota de compatibilidade em formato "X de Y", a
// capa sem nomear o assunto, a fase da Lua errada, contraste por negação,
// gênero marcado, travessão) usando o MESMO validarConteudo da automação —
// recalcula dadosDoDia(data, indice, tema) de cada linha e roda a checagem de
// novo. SÓ LEITURA: nunca reescreve nada, é pra Bianca revisar à mão.
// Usada por GET /api/admin/social-auditoria. Testes em tests/socialAuditoria.test.js.

import { dadosDoDia, validarConteudo, TEMAS } from './social.js';
import {
  problemasDoTexto, problemasDeClarezaSocial, problemasDeGeneroSocial, problemasDeTravessaoSocial, problemasDeCertezaSocial,
} from './socialEditorial.js';
import { acharContrastes } from './manualEstilo.js';
import { diaBrasilia } from './quizEtapas.js';

/** Os últimos `dias` dias (AAAA-MM-DD), do mais recente ao mais antigo, incluindo `hoje`. */
export function ultimosDias(hoje = diaBrasilia(), dias = 14) {
  const [ano, mes, dia] = hoje.split('-').map(Number);
  const out = [];
  for (let i = 0; i < dias; i++) {
    const d = new Date(Date.UTC(ano, mes - 1, dia - i));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`);
  }
  return out;
}

function textoDoPost(conteudo) {
  const telas = conteudo?.telas || [];
  const leg = conteudo?.legenda || {};
  return [
    ...telas.flatMap((t) => [t?.titulo, t?.texto]),
    leg.gancho, ...(leg.texto || []),
    conteudo?.story?.titulo, conteudo?.story?.frase, conteudo?.reels?.gancho, conteudo?.reels?.virada,
  ].filter(Boolean).join('\n');
}

/**
 * Problemas de 1 post (linha de `social_conteudos`: { data, tema, indice, conteudo })
 * contra as regras de hoje. Tenta recalcular os DADOS exatos do dia
 * (dadosDoDia) e rodar validarConteudo; se não der (linha antiga, tema
 * desconhecido), confere só o texto puro contra os proibidos e o jargão.
 */
export function problemasDoPost(linha) {
  try {
    const dados = dadosDoDia(linha.data, linha.indice ?? 0, linha.tema);
    return validarConteudo(linha.conteudo, dados).problemas;
  } catch {
    const tudo = textoDoPost(linha.conteudo);
    return [
      ...problemasDoTexto(tudo), ...problemasDeClarezaSocial(tudo),
      ...problemasDeGeneroSocial(tudo), ...problemasDeTravessaoSocial(tudo), ...problemasDeCertezaSocial(tudo),
    ].map((m) => `proibido: ${m}`).concat(acharContrastes(tudo).map((t) => `contraste por negação: "${t}"`));
  }
}

/** O .md inteiro: 1 seção por dia, com o texto de cada tela/legenda e os problemas achados. */
export function relatorioMarkdown(linhas) {
  const dias = [...linhas].sort((a, b) => (a.data < b.data ? 1 : -1));
  const comProblema = dias.filter((l) => problemasDoPost(l).length > 0).length;

  const partes = [
    '# Auditoria dos posts sociais — regras de clareza',
    '',
    `${dias.length} dias revisados, ${comProblema} com algum problema encontrado.`,
    '',
    'Critérios (dez/2026): a 1ª tela se entende sozinha, sem ver o resto do post, e nomeia o assunto (o número, o signo, ou os dois signos quando for um par); sem jargão técnico ("eixo", "modalidade", "cardinal", "fixo", "mutável", "patina na execução"); sem afirmação mística absoluta ("não é coincidência", "você atrai... sempre", "você veio pra", "quanto mais longe você está..., mais..."); a nota de compatibilidade, quando aparece, vem em porcentagem — nunca "nota X de Y"; a fase da Lua citada bate com os dias reais da semana; sem contraste por negação ("não é X, é Y"); sem adjetivo com gênero marcado sobre quem lê; sem travessão (dois-pontos ou ponto no lugar).',
    '',
  ];

  for (const linha of dias) {
    const problemas = problemasDoPost(linha);
    const tituloTema = TEMAS[linha.tema]?.rotulo || linha.tema;
    partes.push(`## ${linha.data} — ${tituloTema}${linha.item ? ` (${linha.item})` : ''}`);
    partes.push(problemas.length ? `**PROBLEMA (${problemas.length}):** ${problemas.join('; ')}` : '**OK**');
    partes.push('');
    const telas = (linha.conteudo?.telas || []).filter((t) => !t?.dias);
    telas.forEach((t, i) => partes.push(`${i + 1}. **${t?.titulo || ''}** — ${t?.texto || ''}`));
    const leg = linha.conteudo?.legenda;
    if (leg) {
      partes.push('');
      partes.push(`Legenda: ${leg.gancho || ''}`);
      for (const l of leg.texto || []) partes.push(`  ${l}`);
    }
    partes.push('');
  }

  return partes.join('\n');
}
