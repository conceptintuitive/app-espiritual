// lib/numerologia.js — cálculo puro do Ano Pessoal 2027 (/ano-pessoal-2027):
// dia + mês de nascimento + o ano fixo 2027, reduzido até sobrar um número
// de 1 a 9. Essa página usa só 9 resultados possíveis de propósito — sem
// número mestre no conteúdo (as 9 páginas de SEO e as tabelas de conteúdo
// continuam as mesmas), diferente do Ano Pessoal do ano corrente de
// lib/calculos.js (calcularAnoPessoal), que preserva os mestres como
// resultado final. Aqui, quando a soma passa por 11 ou 22 antes de chegar
// no dígito final, isso fica marcado em `mestre` (11 | 22 | null), pra
// calculadora mostrar uma nota a mais sem mudar o número final (11 -> base
// 2, 22 -> base 4; 33 não entra em jogo nesta conta: o intervalo de somas
// possível aqui nunca passa por ele). Puro, sem import, testado em
// tests/numerologia.test.js.

const ANO_FIXO_2027 = 2027;

/** Reduz até 1–9, marcando se a soma passou por 11 ou 22 no caminho. */
function reduzirComMestre(numero) {
  let n = numero;
  let mestre = null;
  while (n > 9) {
    if (mestre === null && (n === 11 || n === 22)) mestre = n;
    n = String(n).split('').reduce((total, digito) => total + Number(digito), 0);
  }
  return { numero: n, mestre };
}

const reduzirA1a9 = (numero) => reduzirComMestre(numero).numero;

function partesDaData(dataNascimentoISO) {
  const partes = String(dataNascimentoISO || '').split('-').map(Number);
  if (partes.length < 3 || partes.some((p) => Number.isNaN(p))) return null;
  const [, mes, dia] = partes;
  if (!(dia >= 1 && dia <= 31) || !(mes >= 1 && mes <= 12)) return null;
  return { dia, mes };
}

/**
 * Ano Pessoal em 2027: soma os dígitos do dia e do mês de nascimento com os
 * de 2027 e reduz até sobrar um número de 1 a 9. O ano de nascimento não
 * entra na conta. `mestre` marca se a soma passou por 11 ou 22 no caminho
 * da redução (11 | 22 | null) — o `numero` final continua sempre 1–9.
 * @param {string} dataNascimentoISO "YYYY-MM-DD"
 * @returns {{ numero: number, mestre: 11|22|null }|null}
 */
export function anoPessoal2027(dataNascimentoISO) {
  const partes = partesDaData(dataNascimentoISO);
  if (!partes) return null;
  const soma = `${partes.dia}${partes.mes}${ANO_FIXO_2027}`.split('').reduce((total, d) => total + Number(d), 0);
  return reduzirComMestre(soma);
}

/**
 * A conta por extenso (dígitos somados e o resultado final, já 1–9), pra
 * mostrar como se chega no número.
 * @param {string} dataNascimentoISO "YYYY-MM-DD"
 * @returns {{ digitos: string[], soma: number, resultado: number }|null}
 */
export function contaAnoPessoal2027(dataNascimentoISO) {
  const partes = partesDaData(dataNascimentoISO);
  if (!partes) return null;
  const digitos = `${partes.dia}${partes.mes}${ANO_FIXO_2027}`.split('');
  const soma = digitos.reduce((total, d) => total + Number(d), 0);
  return { digitos, soma, resultado: reduzirA1a9(soma) };
}

/**
 * Mês Pessoal: o Ano Pessoal somado ao número do mês (1–12), reduzido a 1–9.
 * @param {number} anoPessoal 1–9
 * @param {number} mes 1–12
 * @returns {number|null}
 */
export function mesPessoal2027(anoPessoal, mes) {
  if (!Number.isInteger(anoPessoal) || !Number.isInteger(mes) || mes < 1 || mes > 12) return null;
  return reduzirA1a9(anoPessoal + mes);
}

/**
 * Os 12 meses de 2027 (janeiro a dezembro) com o Mês Pessoal de cada um.
 * @param {number} anoPessoal 1–9
 * @returns {{ mes: number, numero: number }[]}
 */
export function mesesPessoais2027(anoPessoal) {
  if (!Number.isInteger(anoPessoal)) return [];
  return Array.from({ length: 12 }, (_, i) => {
    const mes = i + 1;
    return { mes, numero: mesPessoal2027(anoPessoal, mes) };
  });
}
