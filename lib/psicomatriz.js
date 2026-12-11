// lib/psicomatriz.js — cálculo puro do Quadrado de Pitágoras / Psicomatriz
// (/quadrado-de-pitagoras), método moderno inspirado na numerologia
// pitagórica (não é um método milenar nem de Pitágoras — ver
// lib/psicomatrizTextos.js). Sem IA, sem import. Testado em
// tests/psicomatriz.test.js.
//
// Os 4 números de trabalho:
//   1º = soma de todos os algarismos da data (dia + mês + ano)
//   2º = soma dos algarismos do 1º
//   3º = 1º menos 2× o primeiro algarismo do dia (ver abaixo)
//   4º = soma dos algarismos do 3º
// "Primeiro algarismo do dia" = o dígito mais à esquerda do dia como ele é
// normalmente escrito, sem zero à esquerda (dia 1–9 é ele mesmo: dia 9 →
// primeiro algarismo 9; dia 10–31 → o da dezena, ex. dia 21 → 2).
//
// A fórmula do 3º é a mesma pra qualquer ano de nascimento. Pra quem nasceu
// a partir de 2000 ela pode dar um resultado negativo (o ano contribui com
// algarismos bem menores) — nesse caso usamos o valor absoluto (tiramos o
// sinal de menos), que é a convenção documentada pra essa faixa de anos.
// Não aplicamos nenhuma soma extra (tipo "+19"): não encontramos fonte pra
// essa variante — ver a nota na própria página.
//
// A grade 3×3 recebe TODOS os algarismos: os da data (dia+mês+ano) e os dos
// 4 números de trabalho, um a um. O dígito 0 nunca entra na grade (não tem
// casa própria). Layout clássico, em colunas: 1-2-3 | 4-5-6 | 7-8-9.

function somaDigitos(n) {
  return String(Math.abs(n)).split('').reduce((total, d) => total + Number(d), 0);
}

function primeiroAlgarismoDoDia(dia) {
  return Number(String(dia)[0]);
}

function partesDaData(dataISO) {
  const partes = String(dataISO || '').split('-').map(Number);
  if (partes.length < 3 || partes.some((p) => Number.isNaN(p))) return null;
  const [ano, mes, dia] = partes;
  if (!(dia >= 1 && dia <= 31) || !(mes >= 1 && mes <= 12) || !(ano >= 1000 && ano <= 9999)) return null;
  return { ano, mes, dia };
}

/**
 * Os 4 números de trabalho da Psicomatriz, a partir de uma data de nascimento.
 * @param {string} dataISO "YYYY-MM-DD"
 * @returns {{ primeiro: number, segundo: number, terceiro: number, quarto: number, terceiroNegativo: boolean }|null}
 */
export function calcularNumeros(dataISO) {
  const partes = partesDaData(dataISO);
  if (!partes) return null;
  const { ano, mes, dia } = partes;

  const digitosData = `${dia}${mes}${ano}`.split('').map(Number);
  const primeiro = digitosData.reduce((total, d) => total + d, 0);
  const segundo = somaDigitos(primeiro);
  const terceiroBruto = primeiro - 2 * primeiroAlgarismoDoDia(dia);
  const terceiro = Math.abs(terceiroBruto);
  const quarto = somaDigitos(terceiro);

  return { primeiro, segundo, terceiro, quarto, terceiroNegativo: terceiroBruto < 0 };
}

/**
 * A grade 3×3: quantas vezes cada dígito de 1 a 9 aparece (data + números de
 * trabalho). O dígito 0 é descartado (não tem casa).
 * @param {string} dataISO "YYYY-MM-DD"
 * @returns {Record<number, number>|null} ex.: { 1: 5, 2: 4, 3: 0, ... 9: 3 }
 */
export function calcularGrade(dataISO) {
  const partes = partesDaData(dataISO);
  const numeros = calcularNumeros(dataISO);
  if (!partes || !numeros) return null;
  const { ano, mes, dia } = partes;
  const { primeiro, segundo, terceiro, quarto } = numeros;

  const todosDigitos = `${dia}${mes}${ano}${primeiro}${segundo}${terceiro}${quarto}`.split('').map(Number);
  const grade = {};
  for (let n = 1; n <= 9; n++) grade[n] = 0;
  for (const d of todosDigitos) if (d >= 1 && d <= 9) grade[d] += 1;
  return grade;
}

/** Soma das 3 casas de uma linha (contagem, não valor), pra ler as 8 linhas. */
export function somaLinha(grade, casas) {
  if (!grade) return 0;
  return casas.reduce((total, c) => total + (grade[c] || 0), 0);
}

export const LINHAS = {
  linha1: [1, 2, 3],
  linha2: [4, 5, 6],
  linha3: [7, 8, 9],
  coluna1: [1, 4, 7],
  coluna2: [2, 5, 8],
  coluna3: [3, 6, 9],
  diagonal1: [1, 5, 9],
  diagonal2: [3, 5, 7],
};

/**
 * Resultado completo: números de trabalho, grade e a soma das 8 linhas.
 * @param {string} dataISO "YYYY-MM-DD"
 */
export function calcularPsicomatriz(dataISO) {
  const numeros = calcularNumeros(dataISO);
  const grade = calcularGrade(dataISO);
  if (!numeros || !grade) return null;
  const linhas = Object.fromEntries(Object.entries(LINHAS).map(([chave, casas]) => [chave, somaLinha(grade, casas)]));
  return { ...numeros, grade, linhas };
}
