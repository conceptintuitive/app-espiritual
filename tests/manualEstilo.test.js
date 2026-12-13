// Regras de estilo do Manual (lib/manualEstilo.js) e os prompts de lib/ia.js
// com a API da Anthropic falsa (nada sai da máquina) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGRA_SEM_CONTRASTE, REGRA_DE_CITACAO, REGRA_VOCABULARIO, acharContrastes, contarCitacoes, problemasDeEstiloManual, resumoEstiloIA } from '../lib/manualEstilo.js';
import { regeneracoesEstilo } from '../lib/manualEstiloServidor.js';
import * as ia from '../lib/ia.js';
import * as mg from '../lib/manualgenerator.js';
import { cruzadoDaLinha, astroDaLinha } from '../lib/manualCruzadoServidor.js';
import { buildSeuAnoCtx } from '../lib/seuAnoServidor.js';

test('acharContrastes: pega o "não é X, é Y" e as variações', () => {
  for (const t of [
    'Não é fuga consciente: é o jeito que você aprendeu.',
    'O que te exaure não é o trabalho, é a sensação de que tudo para.',
    'Isso não é pouco. É o seu ciclo.',
    'Isso não é fraqueza, mas proteção.',
    'Você não é fria, só demora a confiar.',
    'Você não briga: desaparece.',
    'Quando o resultado demora, você não espera: você assume mais.',
    'Você adia, não por falta de vontade, mas porque mede demais.',
    'O ajuste é não um sentimento, e sim uma ação.',
    'Não se trata de força de vontade.',
  ]) assert.equal(acharContrastes(t).length, 1, t);
});

test('acharContrastes: deixa passar negação comum', () => {
  for (const t of [
    'Você não precisa de ninguém e faz questão de mostrar isso.',
    'Quando você não sabe, pergunta duas vezes.',
    'O que te trava é excesso de critério.',
    'Não é à toa que você cansa no fim da semana.',
    'Você some quando alguém pede que você fique.',
  ]) assert.deepEqual(acharContrastes(t), [], t);
});

test('contarCitacoes: conta sistema pelo nome', () => {
  assert.equal(contarCitacoes('Isso aparece no seu Sol em Sagitário e de novo no seu número 11.'), 2);
  assert.equal(contarCitacoes('Três sistemas dizem isso: o seu signo, a sua astrologia chinesa e o seu Kin, Terra.'), 3);
  assert.equal(contarCitacoes('Você some quando alguém pede que você fique.'), 0);
});

// ── problemasDeEstiloManual (REGRA_VOCABULARIO, dez/2026) ──────────────────

test('problemasDeEstiloManual: gênero marcado perto de você/sua/seu', () => {
  for (const t of [
    'Você está sobrecarregada demais essa semana.',
    'Você fica sobrecarregado quando ninguém ajuda.',
    'Sua forma de lidar com isso é ficar perdida no meio do caminho.',
    'Você vive sozinha com esse peso, sem dividir com ninguém.',
    'Quem te vê de fora acha que você é vista como alguém tranquila.',
  ]) assert.ok(problemasDeEstiloManual(t).includes('gênero marcado'), t);
  // sem "você"/"sua"/"seu" por perto, não pega (mesmo limite do GENERO_SOCIAL)
  assert.deepEqual(problemasDeEstiloManual('A resposta certa pra isso nem sempre existe.'), []);
});

test('problemasDeEstiloManual: certeza de destino, hedge, promessa e saúde', () => {
  assert.ok(problemasDeEstiloManual('Você veio pra construir coisas que duram.').includes('certeza de destino (você veio pra)'));
  assert.ok(problemasDeEstiloManual('Você está aqui pra ensinar isso aos outros.').includes('certeza de destino (você veio pra)'));
  assert.ok(problemasDeEstiloManual('Você tende a se fechar quando alguém insiste demais.').includes('hedge (tende a / pode levar a)'));
  assert.ok(problemasDeEstiloManual('Isso pode levar a um afastamento com o tempo.').includes('hedge (tende a / pode levar a)'));
  assert.ok(problemasDeEstiloManual('Com esse ritual, sua sorte vai mudar de verdade.').includes('promessa de cura/sorte como fato'));
  assert.ok(problemasDeEstiloManual('O universo vai conspirar a seu favor se você seguir o plano.').includes('promessa de cura/sorte como fato'));
  assert.ok(problemasDeEstiloManual('Esse padrão costuma gerar ansiedade no fim do dia.').includes('linguagem de diagnóstico de saúde'));
  assert.ok(problemasDeEstiloManual('Isso vem de um trauma antigo que você carrega.').includes('linguagem de diagnóstico de saúde'));
});

test('problemasDeEstiloManual: contraste por negação conta como problema de estilo também', () => {
  assert.ok(problemasDeEstiloManual('Você não briga: desaparece.').includes('contraste por negação (não é X, é Y)'));
});

test('problemasDeEstiloManual: anda recursivo por objeto e array (a saída inteira da IA); texto limpo não acusa nada', () => {
  const objeto = {
    body: 'Você constrói devagar e com cuidado, sem pressa de provar nada a ninguém.',
    items: ['Parar de adiar decisões importantes.', 'Você veio pra resolver isso sozinho.'],
    aninhado: { frase: 'Isso pode levar a um desgaste real com o tempo.' },
  };
  const achados = problemasDeEstiloManual(objeto);
  assert.ok(achados.includes('certeza de destino (você veio pra)'), JSON.stringify(achados));
  assert.ok(achados.includes('hedge (tende a / pode levar a)'), JSON.stringify(achados));
  assert.deepEqual(problemasDeEstiloManual({ body: 'Texto limpo, direto e sem nenhum dos vícios da lista.', items: ['Começar a agir diferente amanhã.'] }), []);
  assert.deepEqual(problemasDeEstiloManual(null), []);
  assert.deepEqual(problemasDeEstiloManual(undefined), []);
});

// ── Prompts ─────────────────────────────────────────────────────────────────

const LINHA = {
  id: 'x', nome: 'Mariana Souza', data_nascimento: '1994-12-21', hora_nascimento: '07:25', longitude: -40.31,
  utc_offset_nascimento: -2, fuso_iana: 'America/Sao_Paulo',
  signo: 'Sagitário', numero_vida: 11, ano_pessoal: 5, numero_alma: 6, numero_expressao: 3,
  signo_lua: 'Câncer', signo_venus: 'Escorpião', signo_marte: 'Capricórnio', signo_mercurio: 'Sagitário',
  signo_nodo: 'Escorpião', signo_ascendente: 'Capricórnio',
  objetivo_principal: 'Amor e Relacionamentos', relacao_status: 'Solteira', trabalho_status: 'Empreendedora',
};

async function capturar(fn) {
  const antes = { fetch: globalThis.fetch, key: process.env.ANTHROPIC_API_KEY };
  let corpo = null;
  process.env.ANTHROPIC_API_KEY = 'teste';
  globalThis.fetch = async (_url, opc) => {
    corpo = JSON.parse(opc.body);
    return { ok: true, json: async () => ({ content: [{ text: '{}' }] }) };
  };
  try { await fn(); } finally {
    globalThis.fetch = antes.fetch;
    if (antes.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = antes.key;
  }
  return { system: corpo?.system || '', user: corpo?.messages?.[0]?.content || '' };
}

const linha = { ...LINHA, __cruzado: cruzadoDaLinha(LINHA), __astro: astroDaLinha(LINHA), __resumoAnterior: '' };
const SECOES = {
  sintese: () => ia.gerarSinteseIA(mg.buildMapaCtx(linha)),
  diagnostico: () => ia.gerarDiagnosticoIA(mg.buildDiagnosticoCtx(linha)),
  tipoPessoa: () => ia.gerarTipoPessoaIA(mg.buildTipoPessoaCtx(linha)),
  arquetipos: () => ia.gerarArquetiposIA(mg.buildArquetiposCtx(linha)),
  amor: () => ia.gerarAmorIA(mg.buildAmorCtx(linha)),
  objetivo: () => ia.gerarObjetivoIA(mg.buildObjetivoCtx(linha)),
  leitura: () => ia.gerarLeituraIA(mg.buildLeituraCtx(linha)),
  plano7: () => ia.gerarPlano7IA(mg.buildPlano7Ctx(linha)),
  pontoCego: () => ia.gerarPontoCegoIA(mg.buildPontoCegoCtx(linha)),
  bloqueios: () => ia.gerarBloqueiosIA(mg.buildBloqueiosCtx(linha)),
  dinheiro: () => ia.gerarDinheiroIA(mg.buildDinheiroCtx(linha)),
  rituais: () => ia.gerarRituaisIA(mg.buildRituaisCtx(linha)),
  calendario: () => ia.gerarCalendarioIA(mg.buildCalendarioCtx(linha)),
  fechamento: () => ia.gerarFechamentoIA(mg.buildFechamentoCtx(linha)),
  seuAno: () => ia.gerarSeuAnoIA(buildSeuAnoCtx(linha, new Date('2026-12-13T12:00:00Z'))),
  preview: () => ia.gerarPreviewIA({ signo: 'Sagitário', signoLua: 'Câncer', signoVenus: 'Escorpião', signoMarte: 'Capricórnio', numN: 11 }),
  tarot: () => ia.gerarInterpretacaoTarotIA({
    carta: { nome: 'A Estrela', palavrasChave: ['esperança'], significado: 'calma depois do barulho', significadoInvertido: 'desânimo' },
    invertida: false, signo: 'Sagitário', numN: 11, objetivo: 'Amor', firstName: 'Mariana',
  }),
};

test('todas as seções proíbem o contraste por negação; os exemplos dos prompts não ensinam o vício', async () => {
  for (const [nome, chamar] of Object.entries(SECOES)) {
    const { system, user } = await capturar(chamar);
    assert.ok(system.length > 200, `${nome}: prompt capturado`);
    assert.ok(system.includes(REGRA_SEM_CONTRASTE.trim()), `${nome}: tem a regra`);
    // Tirando o texto das regras (que cita o vício pra proibir), nada no
    // prompt (instruções, exemplos, dados) pode ter o padrão.
    const resto = `${system}\n${user}`.replace(REGRA_SEM_CONTRASTE.trim(), '').replace(REGRA_DE_CITACAO.trim(), '');
    assert.deepEqual(acharContrastes(resto), [], `${nome}: prompt sem o padrão`);
  }
});

test('todas as seções têm o REGRA_VOCABULARIO (gênero, destino, hedge, promessa, saúde); a antiga regra de feminino sumiu', async () => {
  for (const [nome, chamar] of Object.entries(SECOES)) {
    const { system } = await capturar(chamar);
    assert.ok(system.includes(REGRA_VOCABULARIO.trim()), `${nome}: tem o REGRA_VOCABULARIO`);
    assert.doesNotMatch(system, /feminino como padr[ãa]o/i, `${nome}: sem a regra antiga de gênero`);
  }
});

test('nenhum prompt de lib/ia.js (instruções, few-shot) ensina os vícios que o REGRA_VOCABULARIO proíbe', async () => {
  for (const [nome, chamar] of Object.entries(SECOES)) {
    const { system, user } = await capturar(chamar);
    // Tira o texto das 3 regras (cada uma cita o vício pra proibir, inclusive
    // com exemplo do padrão errado) e as linhas "RUIM:"/"POR QUÊ:" (anti-exemplo
    // de propósito, mesma técnica das próprias regras) antes de checar o resto.
    const resto = `${system}\n${user}`
      .replace(REGRA_SEM_CONTRASTE.trim(), '')
      .replace(REGRA_DE_CITACAO.trim(), '')
      .replace(REGRA_VOCABULARIO.trim(), '')
      .replace(/^RUIM:.*$/gm, '')
      .replace(/^POR QU[ÊE]:.*$/gm, '');
    // "linguagem de diagnóstico de saúde" fica de fora aqui: o contexto que
    // lib/manualgenerator.js injeta (ex. buildAmorCtx) ainda tem "ansiedade"
    // espalhado por dezenas de lugares (inclusive como palavra-chave que
    // casa com o objetivo digitado no quiz) — auditoria própria, separada
    // desta (ver CLAUDE.md, "manualgenerator.js — como funciona"). O
    // detector dentro de chamarClaude (lib/ia.js) ainda pega isso na saída
    // da IA e manda regenerar.
    const achados = problemasDeEstiloManual(resto).filter((p) => p !== 'linguagem de diagnóstico de saúde');
    assert.deepEqual(achados, [], `${nome}: prompt sem os vícios do REGRA_VOCABULARIO`);
  }
});

test('Diagnóstico e Leitura integrada pedem a fonte de cada afirmação; as outras seções não', async () => {
  for (const [nome, chamar] of Object.entries(SECOES)) {
    const { system, user } = await capturar(chamar);
    const cita = nome === 'diagnostico' || nome === 'leitura';
    assert.equal(system.includes(REGRA_DE_CITACAO.trim()), cita, nome);
    if (cita) {
      assert.match(user, /REGRA DE CITAÇÃO/, `${nome}: o bloco dos outros sistemas manda citar`);
      assert.doesNotMatch(`${system}\n${user}`, /NUNCA cite planetas pelo nome/, nome);
    }
  }
  // A Leitura diz de qual planeta vem o padrão emocional (senão a IA não tem como citar a Lua).
  const { user } = await capturar(SECOES.leitura);
  assert.match(user, /Lua em Câncer, padrão emocional/);
});

test('textos fixos que entram na pergunta da IA também não têm o padrão (todos os Day Masters, Tipos, Autoridades e tensões)', async () => {
  const { DIA_MESTRE } = await import('../lib/baziTextos.js');
  const { TIPO_DESCRICAO, AUTORIDADE_DESCRICAO } = await import('../lib/humanDesignTextos.js');
  const { TENSOES, TEMAS } = await import('../lib/mapaSintese.js');
  const textos = [
    ...Object.values(DIA_MESTRE).flatMap((d) => [d.essencia, d.sombra]),
    ...Object.values(TIPO_DESCRICAO).map((t) => t.comoAgir || ''),
    ...Object.values(AUTORIDADE_DESCRICAO).map((a) => a.comoAgir || ''),
    ...TENSOES.flatMap((t) => [t.frase, t.conselho]),
    ...Object.values(TEMAS).map((t) => t.frase),
  ];
  for (const t of textos) assert.deepEqual(acharContrastes(t), [], t);
});

test('Human Design e Kin Maia nunca como milenares: regra no Manual, nas redes e no Oráculo', async () => {
  const { REGRA_SISTEMAS_MODERNOS } = await import('../lib/manualEstilo.js');
  assert.match(REGRA_SISTEMAS_MODERNOS, /milenar, antigo ou ancestral/);
  // Manual: as 5 seções que recebem os outros sistemas
  for (const nome of ['diagnostico', 'tipoPessoa', 'pontoCego', 'leitura', 'fechamento']) {
    const { user } = await capturar(SECOES[nome]);
    assert.ok(user.includes(REGRA_SISTEMAS_MODERNOS), nome);
  }
  const { GUIA_EDITORIAL } = await import('../lib/socialEditorial.js');
  assert.ok(GUIA_EDITORIAL.includes(REGRA_SISTEMAS_MODERNOS), 'posts das redes');
  const fonte = (await import('node:fs')).readFileSync(new URL('../lib/assistente.js', import.meta.url), 'utf8');
  assert.match(fonte, /\$\{REGRA_SISTEMAS_MODERNOS\}/, 'Oráculo');
});

// ── resumoEstiloIA / regeneracoesEstilo (migração 0040, dez/2026) ──────────

test('resumoEstiloIA: soma por seção, resolvido/não resolvido, total no fim', () => {
  const r = resumoEstiloIA([
    { secao: 'diagnostico', resolvido: true },
    { secao: 'diagnostico', resolvido: false },
    { secao: 'diagnostico', resolvido: true },
    { secao: 'amor', resolvido: true },
    { secao: null, resolvido: false },
  ]);
  const por = Object.fromEntries(r.linhas.map((l) => [l.secao, l]));
  assert.deepEqual(por.diagnostico, { secao: 'diagnostico', total: 3, resolvido: 2, naoResolvido: 1 });
  assert.deepEqual(por.amor, { secao: 'amor', total: 1, resolvido: 1, naoResolvido: 0 });
  assert.deepEqual(por.desconhecida, { secao: 'desconhecida', total: 1, resolvido: 0, naoResolvido: 1 });
  assert.deepEqual(r.total, { secao: 'total', total: 5, resolvido: 3, naoResolvido: 2 });
  // mais regenerações primeiro
  assert.equal(r.linhas[0].secao, 'diagnostico');
  assert.deepEqual(resumoEstiloIA([]).total, { secao: 'total', total: 0, resolvido: 0, naoResolvido: 0 });
});

function falsoSupabaseEstilo(linhas, { semTabela = false } = {}) {
  return {
    from: () => ({
      select: () => ({
        gte: () => ({
          limit: async () => (semTabela
            ? { data: null, error: { message: 'relation "ia_estilo_regeneracoes" does not exist' } }
            : { data: linhas, error: null }),
        }),
      }),
    }),
  };
}

test('regeneracoesEstilo: lê o período e resume; avisa sem a migração', async () => {
  const linhas = [
    { secao: 'diagnostico', resolvido: true },
    { secao: 'diagnostico', resolvido: false },
    { secao: 'amor', resolvido: true },
  ];
  const r = await regeneracoesEstilo({ supabase: falsoSupabaseEstilo(linhas), hoje: '2026-12-08' });
  assert.equal(r.desde, '2026-11-25'); // 14 dias contando hoje
  assert.equal(r.total.total, 3);
  assert.equal(r.erro, undefined);
  const sem = await regeneracoesEstilo({ supabase: falsoSupabaseEstilo([], { semTabela: true }), hoje: '2026-12-08' });
  assert.match(sem.erro, /0040/);
  assert.equal(sem.total.total, 0);
});

// ── chamarClaude: valida a saída e regenera 1x (dez/2026) ──────────────────

async function comFetchDeRespostas(respostas, fn) {
  const antes = { fetch: globalThis.fetch, key: process.env.ANTHROPIC_API_KEY };
  let chamadas = 0;
  process.env.ANTHROPIC_API_KEY = 'teste';
  globalThis.fetch = async () => {
    const texto = respostas[Math.min(chamadas, respostas.length - 1)];
    chamadas++;
    return { ok: true, json: async () => ({ content: [{ text: texto }] }) };
  };
  let resultado;
  try { resultado = await fn(); } finally {
    globalThis.fetch = antes.fetch;
    if (antes.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = antes.key;
  }
  return { resultado, chamadas };
}

test('chamarClaude: saída com problema de estilo gera de novo 1x e fica com a tentativa melhor', async () => {
  const comProblema = JSON.stringify({ body: 'Você veio pra construir isso sozinha, sem ajuda de ninguém.' });
  const limpa = JSON.stringify({ body: 'Você constrói isso por conta própria, sem ajuda de ninguém.' });
  const { resultado, chamadas } = await comFetchDeRespostas([comProblema, limpa], () => ia.chamarClaude('system', 'user'));
  assert.equal(chamadas, 2, 'chamou a API de novo depois do problema');
  assert.equal(resultado.body, 'Você constrói isso por conta própria, sem ajuda de ninguém.');
});

test('chamarClaude: problema nas duas tentativas ainda devolve um resultado (nunca trava o Manual)', async () => {
  const comProblema1 = JSON.stringify({ body: 'Você veio pra isso, e tende a esquecer quando se distrai.' });
  const comProblema2 = JSON.stringify({ body: 'Você tende a esquecer disso quando se distrai no meio do caminho.' });
  const { resultado, chamadas } = await comFetchDeRespostas([comProblema1, comProblema2], () => ia.chamarClaude('system', 'user'));
  assert.equal(chamadas, 2);
  assert.ok(resultado?.body, 'devolveu algo mesmo com o problema persistindo');
});

test('chamarClaude: saída sem problema não gera de novo', async () => {
  const limpa = JSON.stringify({ body: 'Você constrói devagar e com cuidado, sem pressa de provar nada.' });
  const { resultado, chamadas } = await comFetchDeRespostas([limpa], () => ia.chamarClaude('system', 'user'));
  assert.equal(chamadas, 1, 'não precisou chamar de novo');
  assert.equal(resultado.body, 'Você constrói devagar e com cuidado, sem pressa de provar nada.');
});

// chamarClaude registra a regeneração no Supabase (migração 0040) — mocka o
// fetch da Anthropic E o do Supabase (createClient de verdade também usa
// fetch por baixo pro REST), distinguindo pela URL.
async function comFetchEEstiloLog(respostasAnthropic, fn) {
  const antes = {
    fetch: globalThis.fetch,
    key: process.env.ANTHROPIC_API_KEY,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
  let chamadasAnthropic = 0;
  const insercoesSupabase = [];
  process.env.ANTHROPIC_API_KEY = 'teste';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://fake.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'chave-falsa';
  globalThis.fetch = async (url, opc) => {
    const u = String(url);
    if (u.includes('api.anthropic.com')) {
      const texto = respostasAnthropic[Math.min(chamadasAnthropic, respostasAnthropic.length - 1)];
      chamadasAnthropic++;
      return { ok: true, json: async () => ({ content: [{ text: texto }] }) };
    }
    if (u.includes('ia_estilo_regeneracoes')) {
      insercoesSupabase.push(JSON.parse(opc.body));
      return { ok: true, status: 201, json: async () => ([]), text: async () => '[]' };
    }
    return { ok: true, status: 200, json: async () => ([]), text: async () => '[]' };
  };
  let resultado;
  try { resultado = await fn(); } finally {
    globalThis.fetch = antes.fetch;
    for (const [k, v] of Object.entries({ ANTHROPIC_API_KEY: antes.key, NEXT_PUBLIC_SUPABASE_URL: antes.url, SUPABASE_SERVICE_ROLE_KEY: antes.service })) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
  return { resultado, chamadasAnthropic, insercoesSupabase };
}

test('chamarClaude: regeneração vira 1 linha em ia_estilo_regeneracoes, com a seção', async () => {
  const comProblema = JSON.stringify({ body: 'Você veio pra construir isso sozinha.' });
  const limpa = JSON.stringify({ body: 'Você constrói isso por conta própria.' });
  const { insercoesSupabase } = await comFetchEEstiloLog([comProblema, limpa], () => ia.chamarClaude('system', 'user', { secao: 'diagnostico' }));
  assert.equal(insercoesSupabase.length, 1);
  assert.equal(insercoesSupabase[0].secao, 'diagnostico');
  assert.equal(insercoesSupabase[0].resolvido, true);
  assert.equal(insercoesSupabase[0].tentativas, 2);
  assert.ok(insercoesSupabase[0].problemas_iniciais.length > 0);
  assert.deepEqual(insercoesSupabase[0].problemas_finais, []);
});

test('chamarClaude: sem problema de estilo, não grava nada no log', async () => {
  const limpa = JSON.stringify({ body: 'Você constrói isso por conta própria, sem pressa.' });
  const { insercoesSupabase } = await comFetchEEstiloLog([limpa], () => ia.chamarClaude('system', 'user', { secao: 'amor' }));
  assert.deepEqual(insercoesSupabase, []);
});

test('seção "O que os seus sistemas repetem" sem "tradições que nunca conversaram"', async () => {
  const { dadosCruzados, secaoSistemas } = await import('../lib/manualCruzado.js');
  const s = secaoSistemas(dadosCruzados({ dataNascimento: '1994-12-21', hora: '07:25', tz: 'America/Sao_Paulo', lon: -40.3 }));
  const texto = JSON.stringify(s);
  assert.doesNotMatch(texto, /nunca conversaram/);
  assert.deepEqual(acharContrastes(texto), []);
});
