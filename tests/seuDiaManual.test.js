// "Do seu Manual" na aba Hoje do Seu Dia (lib/seuDiaManual.js + frasesDoManual
// e perfilParaFront em lib/seuDiaServidor.js). Dez/2026, Fase 1 item 4.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PONTE_MANUAL, ROTULO_FONTE, ANCORA_FONTE, limparFrase, generoNaFrase, fonteDoDia, linhaDoManual,
} from '../lib/seuDiaManual.js';
import { frasesDoManual, manualDoPerfil } from '../lib/seuDiaServidor.js';
import { mapaDoPerfil } from '../lib/minhaArea.js';
import { ORDEM_TEMAS } from '../lib/seuDiaTextos.js';
import { montarPerfil, leituraDoDia, somarDias } from '../lib/seuDia.js';
import { slugSecao } from '../lib/manualLeitura.js';
import { problemasDeEstiloManual, acharContrastes } from '../lib/manualEstilo.js';

const PC = 'Você transforma a própria exigência em prova de valor e chama isso de responsabilidade.';
const PD = 'Você segura o mundo com uma mão e esconde da outra o quanto isso pesa.';
const MANUAL = { id: '11111111-2222-3333-4444-555555555555', pontoCego: PC, padrao: PD };

test('uma ponte por tema do Seu Dia e por fonte, dentro das regras do Manual', () => {
  assert.deepEqual(Object.keys(PONTE_MANUAL).sort(), [...ORDEM_TEMAS].sort());
  for (const tema of ORDEM_TEMAS) {
    for (const fonte of ['pontoCego', 'padrao']) {
     assert.equal(PONTE_MANUAL[tema][fonte].length, 2, `${tema}.${fonte}: duas variantes`);
     assert.notEqual(PONTE_MANUAL[tema][fonte][0], PONTE_MANUAL[tema][fonte][1]);
     for (const t of PONTE_MANUAL[tema][fonte]) {
      assert.ok(t && t.endsWith(':'), `${tema}.${fonte} termina em dois-pontos`);
      assert.deepEqual(problemasDeEstiloManual(t), [], `${tema}.${fonte}: ${t}`);
      assert.deepEqual(acharContrastes(t), [], `${tema}.${fonte}: ${t}`);
      assert.ok(!/[—–]/.test(t), `${tema}.${fonte} sem travessão`);
      assert.ok(!generoNaFrase(t), `${tema}.${fonte} sem gênero`);
      // Ponto cego fala de ponto cego; padrão fala do padrão do Manual.
      assert.match(t, fonte === 'pontoCego' ? /ponto cego/ : /padrão .*Manual|padrão do seu Manual/);
     }
    }
  }
  assert.deepEqual(Object.keys(ROTULO_FONTE).sort(), ['padrao', 'pontoCego']);
});

test('as âncoras batem com as seções do Manual', () => {
  assert.equal(ANCORA_FONTE.pontoCego, `s-${slugSecao({ title: ' Ponto cego ' })}`);
  assert.equal(ANCORA_FONTE.padrao, `s-${slugSecao({ title: ' Diagnóstico ' })}`);
});

test('limparFrase: aspas, espaços, pontuação final e lixo', () => {
  assert.equal(limparFrase(`  “${PC}”  `), PC);
  assert.equal(limparFrase('Você adia o simples   pra não errar no grande'), 'Você adia o simples pra não errar no grande.');
  assert.equal(limparFrase('"Você espera a certeza antes de começar!"'), 'Você espera a certeza antes de começar!');
  assert.equal(limparFrase(''), null);
  assert.equal(limparFrase('Curta.'), null);
  assert.equal(limparFrase('x'.repeat(300)), null);
  assert.equal(limparFrase('{"frase": "Você trava antes de pedir."}'), null);
  assert.equal(limparFrase(null), null);
  assert.equal(limparFrase(42), null);
});

test('generoNaFrase pega o gênero que sobrou dos Manuais antigos e deixa substantivo passar', () => {
  for (const ruim of [
    'Você se sente cobrada até quando ninguém está pedindo nada.',
    'Você fica sobrecarregado e chama isso de cuidado.',
    'O medo de ser deixada decide antes de você.',
    'Você já está cansada antes de começar.',
    'Você resolve sozinha o que poderia dividir.',
    'Você é muito exigida por você mesma.',
  ]) assert.ok(generoNaFrase(ruim), ruim);
  for (const ok of [PC, PD,
    'Você chama de cuidado o que é medo de perder espaço.',
    'Para você, parar é nada e correr é vida.',
    'O que você guarda pesa mais do que o que você entrega.',
    'Você é a saída que os outros procuram e esquece de procurar a sua.',
  ]) assert.ok(!generoNaFrase(ok), ok);
});

test('fonteDoDia: tensão = ponto cego, fluxo = padrão, misto alterna pela data', () => {
  const tem = { pontoCego: true, padrao: true };
  assert.equal(fonteDoDia({ tom: 'tensao', data: '2026-12-13', tem }), 'pontoCego');
  assert.equal(fonteDoDia({ tom: 'fluxo', data: '2026-12-13', tem }), 'padrao');
  const a = fonteDoDia({ tom: 'misto', data: '2026-12-13', tem });
  const b = fonteDoDia({ tom: 'misto', data: '2026-12-14', tem });
  const c = fonteDoDia({ tom: 'misto', data: '2026-12-15', tem });
  assert.notEqual(a, b);
  assert.equal(a, c);
  // Virada de mês e de ano seguem alternando.
  assert.notEqual(fonteDoDia({ tom: 'misto', data: '2026-12-31', tem }), fonteDoDia({ tom: 'misto', data: '2027-01-01', tem }));
  // Só uma salva = ela todo dia.
  assert.equal(fonteDoDia({ tom: 'fluxo', data: '2026-12-13', tem: { pontoCego: true } }), 'pontoCego');
  assert.equal(fonteDoDia({ tom: 'tensao', data: '2026-12-13', tem: { padrao: true } }), 'padrao');
  assert.equal(fonteDoDia({ tom: 'tensao', data: '2026-12-13', tem: {} }), null);
});

test('linhaDoManual monta a linha com a ponte do tema, a frase e o link da seção', () => {
  const l = { tema: 'dinheiro', tom: 'tensao', data: '2026-12-13' };
  const linha = linhaDoManual(MANUAL, l);
  assert.deepEqual(linha, {
    fonte: 'pontoCego',
    rotulo: 'Seu ponto cego',
    ponte: PONTE_MANUAL.dinheiro.pontoCego[0], // 13/12/2026 = dia par
    frase: PC,
    texto: `${PONTE_MANUAL.dinheiro.pontoCego[0]} “${PC}”`,
    href: `/manual/${MANUAL.id}#s-ponto-cego`,
  });
  const fluxo = linhaDoManual(MANUAL, { tema: 'acao', tom: 'fluxo', data: '2026-12-13' });
  assert.equal(fluxo.fonte, 'padrao');
  assert.equal(fluxo.rotulo, 'Seu padrão');
  assert.equal(fluxo.href, `/manual/${MANUAL.id}#s-diagnostico`);
  assert.ok(fluxo.texto.startsWith(PONTE_MANUAL.acao.padrao[0]));
  // No dia seguinte, a outra variante.
  assert.ok(linhaDoManual(MANUAL, { tema: 'acao', tom: 'fluxo', data: '2026-12-14' }).texto.startsWith(PONTE_MANUAL.acao.padrao[1]));

  assert.equal(linhaDoManual(null, l), null);
  assert.equal(linhaDoManual({ id: MANUAL.id }, l), null);
  assert.equal(linhaDoManual(MANUAL, null), null);
  assert.equal(linhaDoManual(MANUAL, { ...l, tema: 'outro' }), null);
  // Frase salva que não serve (curta) cai na outra.
  assert.equal(linhaDoManual({ ...MANUAL, pontoCego: 'Oi.' }, l).fonte, 'padrao');
});

test('nos dias de verdade, as duas frases aparecem, a linha passa nas regras e nunca repete no dia seguinte', () => {
  const conta = { pontoCego: 0, padrao: 0 };
  let rnd = 11;
  const r = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 120; i++) {
    const y = 1955 + Math.floor(r() * 50), m = 1 + Math.floor(r() * 12), d = 1 + Math.floor(r() * 28);
    const perfil = montarPerfil({ dataNascimento: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
    let anterior = null;
    for (let k = 0; k < 30; k++) {
      const l = leituraDoDia(perfil, somarDias('2026-12-01', k));
      const linha = linhaDoManual(MANUAL, l);
      assert.ok(linha, `${l.tema}/${l.tom}`);
      assert.notEqual(linha.texto, anterior, 'dois dias seguidos nunca dão a mesma linha');
      anterior = linha.texto;
      conta[linha.fonte]++;
      assert.deepEqual(problemasDeEstiloManual(linha.texto), []);
    }
  }
  const total = conta.pontoCego + conta.padrao;
  // Medido em dez/2026: ~46% ponto cego, ~54% padrão.
  assert.ok(conta.pontoCego / total > 0.35 && conta.padrao / total > 0.35, JSON.stringify(conta));
});

test('frasesDoManual lê as colunas salvas (JSON em texto ou objeto) e descarta o que quebra as regras', () => {
  assert.deepEqual(frasesDoManual({
    ponto_cego_gerado: JSON.stringify({ body: '…', frase: PC }),
    diagnostico_gerado: JSON.stringify({ combinacao: '…', frase_diagnostico: `“${PD}”` }),
  }), { pontoCego: PC, padrao: PD });
  assert.deepEqual(frasesDoManual({ ponto_cego_gerado: { frase: PC }, diagnostico_gerado: null }), { pontoCego: PC });
  // Gênero marcado dos Manuais antigos, hedge e saúde ficam de fora.
  assert.deepEqual(frasesDoManual({
    ponto_cego_gerado: JSON.stringify({ frase: 'Você se sente sobrecarregada e chama isso de amor.' }),
    diagnostico_gerado: JSON.stringify({ frase_diagnostico: PD }),
  }), { padrao: PD });
  assert.equal(frasesDoManual({
    ponto_cego_gerado: JSON.stringify({ frase: 'Você tende a guardar tudo até explodir.' }),
    diagnostico_gerado: JSON.stringify({ frase_diagnostico: 'Sua ansiedade decide antes de você.' }),
  }), null);
  assert.equal(frasesDoManual({ ponto_cego_gerado: '{quebrado', diagnostico_gerado: '' }), null);
  assert.equal(frasesDoManual(null), null);
});

// Supabase falso: devolve a linha da análise e guarda o que foi pedido.
function sbFalso(linha) {
  const consultas = [];
  const sb = {
    from(tabela) {
      const q = { tabela, colunas: null, filtros: [] };
      consultas.push(q);
      const b = {
        select(c) { q.colunas = c; return b; },
        eq(campo, valor) { q.filtros.push([campo, valor]); return b; },
        maybeSingle: async () => ({ data: linha, error: null }),
      };
      return b;
    },
  };
  return { sb, consultas };
}

test('manualDoPerfil: frases só do Manual pago da própria pessoa', async () => {
  const pago = {
    id: MANUAL.id, nome: 'Ana Souza', data_nascimento: '1990-05-10', payment_status: 'paid', created_at: '2026-11-01T00:00:00Z',
    ponto_cego_gerado: JSON.stringify({ body: '…', frase: PC }), diagnostico_gerado: JSON.stringify({ frase_diagnostico: PD }),
  };
  const perfil = { dataNascimento: '1990-05-10', nome: 'Ana' };

  // O mesmo caminho do perfilParaFront: mapaDoPerfil → manualDoPerfil.
  const { sb, consultas } = sbFalso(pago);
  const mapa = mapaDoPerfil([pago], perfil);
  assert.deepEqual(await manualDoPerfil(sb, mapa), MANUAL);
  assert.deepEqual(consultas, [{ tabela: 'analises', colunas: 'ponto_cego_gerado, diagnostico_gerado', filtros: [['id', MANUAL.id]] }]);

  // Sem pagar: nem consulta.
  const sem = sbFalso(pago);
  assert.equal(await manualDoPerfil(sem.sb, mapaDoPerfil([{ ...pago, payment_status: 'pending' }], perfil)), null);
  assert.equal(sem.consultas.length, 0);

  // Leitura de outra pessoa no mesmo e-mail (outra data) não vira mapa da pessoa.
  assert.equal(await manualDoPerfil(sbFalso(pago).sb, mapaDoPerfil([{ ...pago, data_nascimento: '1988-01-01' }], perfil)), null);

  // Manual pago ainda sem as seções geradas, ou banco fora: sem linha.
  assert.equal(await manualDoPerfil(sbFalso({ ponto_cego_gerado: null, diagnostico_gerado: null }).sb, mapa), null);
  const quebrado = { from() { throw new Error('fora do ar'); } };
  assert.equal(await manualDoPerfil(quebrado, mapa), null);
});
