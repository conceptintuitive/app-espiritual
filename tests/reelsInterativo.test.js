// Testes do Reels interativo (lib/reelsInterativo.js) — `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FORMATO_POR_DIA, formatoDoDia, cartasDoDia, praticasDoDia, reduzirDia, exemploDoDia, numerosDoSite, essenciaCurta, porExtenso,
  roteiroInterativo, textoDoSegmento, textoDoRoteiro, linhaDoTempo, cenaCarta, cenaPausa, cenaNumero, legendaInterativa,
  CONTADOR_S, FLASH_S, N_FLASH,
  hashtagsDoInterativo, CHAMADA_INTERATIVO, FALA_CARTA,
  cenaEmbaralho, EMBARALHAR_S, MONTES_S, ENTRADA_1909, deslocarEventosCarta, deslocarPalavras, deslocarVozes, deslocarLinhaCarta1909,
} from '../lib/reelsInterativo.js';
import { existsSync } from 'node:fs';
import { contarPalavras, palavrasDoAlinhamento } from '../lib/reelsRoteiro.js';
import { problemasDoTexto, acharContrasteSocial, problemasDeTravessaoSocial, problemasDoPostSocial } from '../lib/socialEditorial.js';
import { acharContrastes } from '../lib/manualEstilo.js';
import { ARCANOS_MAIORES, imagemDaCarta } from '../lib/tarot.js';
import { TEMAS } from '../lib/seuDiaTextos.js';
import { NUMERO_PROFUNDO } from '../lib/manualgenerator.js';
import { numeroEscolhido, respostaInterativa, decidirResposta, CTA_RESPOSTA, CTA_NO_DIRETO, ABERTURAS_CARTA, variacaoDaCarta, CARTA_PUBLICAS, CARTA_SEM_DIRETO } from '../lib/socialComentarios.js';
import { REFLEXAO_ARCANOS } from '../lib/tarotReflexao.js';
import { montarLegenda, CHAMADA_DIRETO } from '../lib/social.js';

const F = { arcanos: ARCANOS_MAIORES, temasSeuDia: TEMAS, numeroProfundo: NUMERO_PROFUNDO };
// 30/11/2026 = segunda
const SEMANA = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];

test('rodízio dez/2026: carta 2x, pausa 1x, número 2x, narrado 2x (dom/qui, reservados pro Réveillon) — mais interativo que antes', () => {
  assert.deepEqual(SEMANA.map(formatoDoDia), ['narrado', 'numero', 'carta', 'pausa', 'narrado', 'numero', 'carta']);
  const conta = (f) => FORMATO_POR_DIA.filter((x) => x === f).length;
  assert.deepEqual([conta('carta'), conta('pausa'), conta('numero'), conta('narrado')], [2, 1, 2, 2]);
});

test('cartas: 3 diferentes, do tarô do site, sempre as mesmas no mesmo dia', () => {
  const a = cartasDoDia('2026-12-01', ARCANOS_MAIORES);
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((c) => c.id)).size, 3);
  assert.deepEqual(a.map((c) => c.posicao), [1, 2, 3]);
  for (const c of a) {
    const orig = ARCANOS_MAIORES.find((x) => x.id === c.id);
    assert.equal(c.nome, orig.nome);
    assert.ok(orig.significado.startsWith(c.frase), 'a mensagem é a 1ª frase do significado do site');
  }
  assert.deepEqual(cartasDoDia('2026-12-01', ARCANOS_MAIORES), a, 'determinístico');
  const outros = ['2026-12-05', '2026-12-08', '2026-12-12'].map((d) => cartasDoDia(d, ARCANOS_MAIORES).map((c) => c.id).join());
  assert.ok(new Set([a.map((c) => c.id).join(), ...outros]).size >= 3, 'muda de um dia pro outro');
});

test('práticas: 8, do "Faça" do Seu Dia, cobrindo os 6 temas, curtas pra 0,4s', () => {
  const p = praticasDoDia('2026-12-02', TEMAS);
  assert.equal(p.length, N_FLASH);
  assert.equal(new Set(p).size, p.length);
  const todas = Object.values(TEMAS).flatMap((t) => t.faca);
  assert.ok(p.every((x) => todas.includes(x)));
  const temas = new Set(p.map((x) => Object.keys(TEMAS).find((k) => TEMAS[k].faca.includes(x))));
  assert.equal(temas.size, Object.keys(TEMAS).length, 'uma de cada tema antes de repetir tema');
  assert.ok(p.every((x) => contarPalavras(x) <= 8));
});

test('número: redução do dia de nascimento e frases do site', () => {
  assert.deepEqual(reduzirDia(28), { numero: 1, passos: [[28, 10], [10, 1]] });
  assert.deepEqual(reduzirDia(13), { numero: 4, passos: [[13, 4]] });
  assert.deepEqual(reduzirDia(29), { numero: 2, passos: [[29, 11], [11, 2]] }, 'vai até 1 dígito');
  assert.deepEqual(reduzirDia(7), { numero: 7, passos: [] });
  assert.ok(exemploDoDia('2026-11-30') >= 10);
  assert.equal(essenciaCurta('autonomia, liderança e impulso de começo'), 'autonomia e liderança');
  const n = numerosDoSite(NUMERO_PROFUNDO);
  assert.deepEqual(n.map((x) => x.numero), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(n[3].essencia, NUMERO_PROFUNDO['4'].essencia);
  assert.deepEqual([1, 9, 13, 21, 28, 31].map(porExtenso), ['um', 'nove', 'treze', 'vinte e um', 'vinte e oito', 'trinta e um']);
});

test('roteiros: estrutura, pausa no lugar certo, fecho (carta já fecha com o mapa; pausa/número pedem comentário), nada proibido', () => {
  const carta = roteiroInterativo('2026-12-01', 'carta', F);
  assert.deepEqual(carta.segmentos.map((s) => s.id), ['escolha', 'revelacao']);
  assert.equal(carta.segmentos[0].pausaDepois, CONTADOR_S + 0.3, 'o contador mora no silêncio entre os trechos');
  assert.match(textoDoSegmento(carta.segmentos[0]), /um, dois ou três/);
  // vídeo: só a 1ª frase de cada carta (a leitura completa fica pro bot do
  // Instagram, lib/tarotReflexao.js — significado inteiro deixava o vídeo
  // acima de 45s); o fecho falado é o mapa grátis, nunca "comenta"
  assert.match(textoDoSegmento(carta.segmentos[1]), /^Carta um: .+ Carta dois: .+ Carta três: .+ Faz o seu mapa grátis: link na bio\.$/);
  for (const c of carta.cartas) assert.ok(textoDoSegmento(carta.segmentos[1]).includes(c.frase), `a 1ª frase está no vídeo: ${c.nome}`);
  assert.doesNotMatch(textoDoRoteiro(carta), /[Cc]omenta/);
  const pausa = roteiroInterativo('2026-12-02', 'pausa', F);
  assert.match(textoDoSegmento(pausa.segmentos[0]), /Pausa agora!$/);
  assert.ok(Math.abs(pausa.segmentos[0].pausaDepois - (N_FLASH * FLASH_S + 0.3)) < 1e-9);
  assert.match(textoDoRoteiro(pausa), /Comenta qual você pegou\.$/);
  const num = roteiroInterativo('2026-11-30', 'numero', F);
  assert.ok(num.segmentos[0].partes.some((p) => p.id === 'ex_passo1'));
  assert.deepEqual(num.segmentos[0].partes.filter((p) => /^n\d$/.test(p.id)).map((p) => p.id), ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9']);
  assert.match(textoDoRoteiro(num), /Comenta o seu número\.$/);
  for (const r of [carta, pausa, num]) {
    assert.deepEqual(problemasDoTexto(textoDoRoteiro(r)), []);
    assert.ok(!/\d/.test(textoDoRoteiro(r)), 'a voz fala os números por extenso');
  }
  for (const r of [carta, pausa, num]) {
    const w = contarPalavras(textoDoRoteiro(r));
    assert.ok(w >= 35 && w <= 95, `${r.formato}: ${w} palavras`);
  }
  assert.throws(() => roteiroInterativo('2026-12-01', 'xyz', F), /desconhecido/);
});

test('roteiros com o bot ligado (dez/2026): a fala troca o "link na bio" por um pedido de comentário, um só', () => {
  const op = { respostas: true };
  const carta = roteiroInterativo('2026-12-01', 'carta', F, op);
  // a carta já pede o número: o pedido é o número, com o link do mapa (vai no direct)
  assert.match(textoDoSegmento(carta.segmentos[1]), /Comenta o número da sua carta: a gente responde e manda o link do seu mapa\.$/);
  assert.equal(carta.fechamento, FALA_CARTA);
  const pausa = roteiroInterativo('2026-12-02', 'pausa', F, op);
  assert.match(textoDoRoteiro(pausa), /Comenta MAPA que a gente te manda o link\.$/);
  assert.doesNotMatch(textoDoRoteiro(pausa), /qual você pegou/);
  const num = roteiroInterativo('2026-11-30', 'numero', F, op);
  assert.match(textoDoRoteiro(num), /Comenta o seu número\.$/, 'o número não tinha "link na bio": fica igual');
  for (const r of [carta, pausa, num]) {
    const t = textoDoRoteiro(r);
    assert.doesNotMatch(t, /link na bio/i);
    assert.equal((t.match(/\bComenta\b/g) || []).length, 1, `${r.formato}: um pedido só`);
    assert.deepEqual(problemasDoPostSocial(t), [], t);
    assert.ok(!/\d/.test(t), 'a voz fala os números por extenso');
    const w = contarPalavras(t);
    assert.ok(w >= 35 && w <= 95, `${r.formato}: ${w} palavras`);
  }
  // os ids das partes não mudam (a linha do tempo marca os eventos por eles)
  assert.deepEqual(carta.segmentos.map((s) => s.partes.map((p) => p.id)), roteiroInterativo('2026-12-01', 'carta', F).segmentos.map((s) => s.partes.map((p) => p.id)));
});

// narração falsa: 0,06s por caractere
const narrar = (texto) => {
  const chars = [...texto];
  return palavrasDoAlinhamento({ characters: chars, character_start_times_seconds: chars.map((_, i) => i * 0.06), character_end_times_seconds: chars.map((_, i) => (i + 1) * 0.06) });
};
const linha = (r) => linhaDoTempo(r, r.segmentos.map((s) => ({ id: s.id, palavras: narrar(textoDoSegmento(s)) })));

test('linha do tempo da carta: trechos com o silêncio do contador, cada carta vira quando a voz diz "Carta N"', () => {
  const r = roteiroInterativo('2026-12-01', 'carta', F);
  const l = linha(r);
  assert.equal(l.vozes[0].inicio, 0.5);
  const fimEscolha = l.palavras[contarPalavras(textoDoSegmento(r.segmentos[0])) - 1].fim;
  assert.ok(Math.abs(l.vozes[1].inicio - (fimEscolha + CONTADOR_S + 0.3)) < 0.002);
  assert.ok(l.eventos.contador.ini > fimEscolha && l.eventos.contador.fim < l.vozes[1].inicio);
  // a carta 2 vira exatamente na palavra "Carta" do 2º anúncio
  const idx = l.palavras.findIndex((w, i) => w.texto === 'Carta' && l.palavras[i + 1].texto === 'dois:');
  assert.equal(l.eventos.revelar[1], l.palavras[idx].ini);
  assert.ok(l.eventos.revelar[0] < l.eventos.revelar[1] && l.eventos.revelar[1] < l.eventos.revelar[2]);
  // "um, dois ou três" do pedido: cada carta acende quando a voz diz o número dela
  const [a1, a2, a3] = l.eventos.apontar;
  assert.ok(a1 && a1 < a2 && a2 < a3 && a3 < l.eventos.contador.ini, 'aponta as 3 antes do contador');
  assert.equal(l.palavras.find((w) => w.ini === a2).texto, 'dois');
  assert.equal(l.duracao, Math.ceil((l.palavras.at(-1).fim + 1.2) * 30) / 30);
  // cena: de costas → contador 3,2,1 → vira
  assert.deepEqual(cenaCarta(l.eventos, 0).angulos, [0, 0, 0]);
  const c = l.eventos.contador;
  assert.deepEqual([c.ini + 0.1, c.ini + 1.1, c.ini + 2.1].map((t) => cenaCarta(l.eventos, t).contador), [3, 2, 1]);
  assert.equal(cenaCarta(l.eventos, c.fim + 0.01).contador, null);
  const r1 = l.eventos.revelar[0];
  assert.equal(cenaCarta(l.eventos, r1 + 0.3).angulos[0], 90);
  assert.deepEqual(cenaCarta(l.eventos, l.duracao).angulos, [180, 180, 180]);
});

test('linha do tempo da pausa e do número: rajada de 0,4s e número aceso quando a voz fala', () => {
  const lp = linha(roteiroInterativo('2026-12-02', 'pausa', F));
  const raj = lp.eventos.rajada;
  assert.equal(raj.n, N_FLASH);
  assert.equal(cenaPausa(lp.eventos, raj.ini - 0.01), -1);
  assert.equal(cenaPausa(lp.eventos, raj.ini + 0.01), 0);
  assert.equal(cenaPausa(lp.eventos, raj.ini + 0.41), 1);
  assert.equal(cenaPausa(lp.eventos, raj.ini + N_FLASH * FLASH_S - 0.01), N_FLASH - 1);
  assert.equal(cenaPausa(lp.eventos, raj.ini + N_FLASH * FLASH_S), -1);
  assert.ok(lp.vozes[1].inicio > raj.ini + N_FLASH * FLASH_S, 'a explicação vem depois da rajada');

  const rn = roteiroInterativo('2026-11-30', 'numero', F);
  const ln = linha(rn);
  assert.deepEqual(cenaNumero(ln.eventos, 0), { passosVisiveis: 0, listaVisivel: false, aceso: 0 });
  assert.equal(cenaNumero(ln.eventos, ln.eventos.exemplo[0] + 0.01).passosVisiveis, 1);
  assert.equal(cenaNumero(ln.eventos, ln.eventos.numeros[6] + 0.01).aceso, 7);
  assert.equal(cenaNumero(ln.eventos, ln.duracao).aceso, 9);
  assert.throws(() => linhaDoTempo(rn, [{ id: 'outro', palavras: [] }]), /faltou a narração/);
});

test('comentário: número escolhido (1–3 na carta, 1–9 no número), datas e frases longas ficam de fora', () => {
  const ok = { 2: '2', 3: 'carta 3', 1: 'Escolhi a 1!', 7: 'sou 7 ✨' };
  for (const [n, t] of Object.entries(ok)) assert.equal(numeroEscolhido(t, 9), Number(n), t);
  assert.equal(numeroEscolhido('a dois', 3), 2);
  assert.equal(numeroEscolhido('Três', 3), 3);
  assert.equal(numeroEscolhido('4', 3), null, 'fora das 3 cartas');
  assert.equal(numeroEscolhido('14/07/1990', 9), null, 'data não é escolha (o bot de data cuida)');
  assert.equal(numeroEscolhido('2 e 3', 3), null);
  assert.equal(numeroEscolhido('a 2 é linda demais, amei esse post', 3), null);
  assert.equal(numeroEscolhido('amei', 3), null);
  assert.equal(numeroEscolhido('10', 9), null);
});

test('resposta: carta (abertura + significado + prática + 1 pergunta) e número + chamada; outro formato não responde', () => {
  const cartas = cartasDoDia('2026-12-01', ARCANOS_MAIORES);
  const rc = respostaInterativa({ formato: 'carta', dataISO: '2026-12-01', texto: '2', id: 'c1' });
  const r2 = REFLEXAO_ARCANOS[cartas[1].id];
  const v = variacaoDaCarta('c1');
  assert.equal(rc, `${ABERTURAS_CARTA[v.abertura](2, cartas[1].nome)} ${r2.central} ${r2.pratica} ${r2.perguntas[v.pergunta]} ${CTA_RESPOSTA}`);
  // 40 comentários "2": abertura e pergunta variam, a carta é sempre a 2 do dia
  const modelos = Array.from({ length: 40 }, (_, k) => respostaInterativa({ formato: 'carta', dataISO: '2026-12-01', texto: 'carta 2', id: `id-${k}` }));
  assert.ok(new Set(modelos).size >= 10, `${new Set(modelos).size} textos diferentes em 40`);
  assert.equal(new Set(modelos.map((t) => t.split('.')[0])).size, ABERTURAS_CARTA.length, 'as 5 aberturas aparecem');
  for (const t of modelos) assert.ok(t.includes(cartas[1].nome) && t.includes(r2.central) && t.includes(r2.pratica) && r2.perguntas.some((q) => t.includes(q)), 'sempre a carta 2 do dia, com significado, prática e 1 pergunta');
  assert.equal(respostaInterativa({ formato: 'carta', dataISO: '2026-12-01', texto: 'carta 2', id: 'id-7' }), modelos[7], 'mesmo comentário, mesma resposta');
  const rn = respostaInterativa({ formato: 'numero', dataISO: '2026-11-30', texto: 'sou 4' });
  assert.equal(rn, `Número 4: ${NUMERO_PROFUNDO['4'].essencia}. ${CTA_RESPOSTA}`);
  // o dia inteiro ("28") é reduzido na resposta
  const r28 = respostaInterativa({ formato: 'numero', dataISO: '2026-11-30', texto: 'nasci dia 28' });
  assert.equal(r28, `2 + 8 = 10, 1 + 0 = 1. Número 1: ${NUMERO_PROFUNDO['1'].essencia}. ${CTA_RESPOSTA}`);
  assert.equal(respostaInterativa({ formato: 'numero', dataISO: '2026-11-30', texto: '32' }), null);
  assert.equal(respostaInterativa({ formato: 'carta', dataISO: '2026-12-01', texto: '4' }), null);
  assert.equal(respostaInterativa({ formato: 'pausa', dataISO: '2026-12-02', texto: '2' }), null);
  assert.equal(respostaInterativa({ formato: 'carta', dataISO: '2026-12-01', texto: 'amei' }), null);
  // a chamada é a mesma do bot de datas (CTA_RESPOSTA); a resposta inteira, chamada junto, não pode ter nada proibido
  for (const t of [...modelos, rn, r28]) assert.deepEqual(problemasDoTexto(t), []);
  assert.ok(modelos.every((t) => t.length <= 600), 'resposta curta o bastante pra ler no comentário');
});

test('bot: "2" só ganha resposta no Reels interativo do dia; ofensa e a própria conta continuam fora; data vale em qualquer post', () => {
  const interativo = { formato: 'carta', data: '2026-12-01' };
  assert.deepEqual(decidirResposta({ id: 'c1', texto: '2' }), { responder: false, motivo: 'sem data' }, 'fora do Reels interativo, "2" não é nada');
  const d = decidirResposta({ id: 'c1', texto: '2', interativo });
  assert.equal(d.responder, true);
  // dez/2026: a carta (nome, significado, prática, pergunta) vai só no direct;
  // em público, uma das 3 frases fixas, sem nada da carta — CARTA_PUBLICAS/
  // CARTA_SEM_DIRETO testadas de verdade logo abaixo
  assert.ok(CARTA_PUBLICAS.includes(d.texto), d.texto);
  assert.equal(d.textoSemDireto, CARTA_SEM_DIRETO);
  assert.ok(d.direto.includes(cartasDoDia('2026-12-01', ARCANOS_MAIORES)[1].nome), 'a leitura de verdade só está no direct');
  assert.match(d.direto, /https:\/\/intuitiveconcept\.com\.br\/comecar\?.*utm_medium=comentario/);
  assert.equal(d.tipo, 'carta');
  const dn = decidirResposta({ id: 'c9', texto: 'sou 4', interativo: { formato: 'numero', data: '2026-11-30' }, formatoPost: 'numero' });
  assert.equal(dn.tipo, 'numero');
  assert.match(dn.direto, /\/comecar\?.*utm_content=numero/);
  assert.ok(dn.texto.endsWith(CTA_NO_DIRETO));
  assert.equal(decidirResposta({ id: 'c1', texto: '2', interativo, proprio: true }).responder, false);
  assert.equal(decidirResposta({ id: 'c1', texto: '2 porra', interativo }).motivo, 'ofensivo ou spam');
  assert.equal(decidirResposta({ id: 'c1', texto: 'que lindo', interativo }).motivo, 'sem escolha');
  assert.equal(decidirResposta({ id: 'c1', texto: '2 www.x.com', interativo }).responder, false);
  // data de nascimento completa no Reels interativo: responde com o número de vida, como em qualquer post
  assert.match(decidirResposta({ id: 'c1', texto: '14/07/1990', interativo }, new Date('2026-12-01')).texto, /número de vida|Deu|Número|→/);
  // pausa: não tem escolha numérica pra responder
  assert.equal(decidirResposta({ id: 'c1', texto: '3', interativo: { formato: 'pausa', data: '2026-12-02' } }).responder, false);
});

test('"Escolhe uma carta": resposta pública não entrega nome, significado, prática nem pergunta da carta — só no direct', () => {
  const interativo = { formato: 'carta', data: '2026-12-01' };
  const cartas = cartasDoDia('2026-12-01', ARCANOS_MAIORES);
  const c2 = cartas[1];
  const r2 = REFLEXAO_ARCANOS[c2.id];
  for (let k = 0; k < 40; k++) {
    const id = `carta-${k}`;
    const d = decidirResposta({ id, texto: '2', interativo });
    // público: 1 das 3 frases fixas, nada do conteúdo da carta
    assert.ok(CARTA_PUBLICAS.includes(d.texto), d.texto);
    assert.ok(!d.texto.includes(c2.nome) && !d.texto.includes(r2.central) && !d.texto.includes(r2.pratica), 'nada da carta em público');
    assert.equal(d.textoSemDireto, CARTA_SEM_DIRETO);
    assert.ok(!CARTA_SEM_DIRETO.includes('bio'), 'sem "link na bio" quando o direct falha: a carta só existe lá');
    // direct: a leitura completa de sempre (nome, significado, prática, 1 pergunta) + o link do mapa
    assert.ok(d.direto.includes(c2.nome) && d.direto.includes(r2.central) && d.direto.includes(r2.pratica), d.direto);
    assert.ok(r2.perguntas.some((q) => d.direto.includes(q)), 'uma das 3 perguntas está no direct');
    assert.ok(d.direto.includes('comecar'), 'o link do mapa está no direct');
    // nenhuma das 3 frases públicas, nem a de falha, tem problema de marca (emoji incluso)
    for (const t of [...CARTA_PUBLICAS, CARTA_SEM_DIRETO]) assert.deepEqual(problemasDoTexto(t), [], t);
  }
  // mesmo comentário (mesmo id) sempre dá a mesma frase pública (determinístico, sem sortear de verdade)
  const d1 = decidirResposta({ id: 'carta-7', texto: '2', interativo });
  const d2 = decidirResposta({ id: 'carta-7', texto: '2', interativo });
  assert.equal(d1.texto, d2.texto);
  // as 3 frases aparecem em comentários diferentes (não trava sempre na mesma)
  const vistas = new Set(Array.from({ length: 40 }, (_, k) => decidirResposta({ id: `v-${k}`, texto: '2', interativo }).texto));
  assert.equal(vistas.size, CARTA_PUBLICAS.length);
});

test('legenda do post: chamada pro comentário (pausa/número), promessa de resposta só com o bot ligado', () => {
  for (const [data, formato] of [['2026-12-02', 'pausa'], ['2026-11-30', 'numero']]) {
    const r = roteiroInterativo(data, formato, F);
    const sem = legendaInterativa(r, { respostas: false });
    const com = legendaInterativa(r, { respostas: true });
    assert.ok(sem.gancho && sem.texto.length >= 2 && sem.hashtags.length, formato);
    assert.match(sem.texto.join(' '), /Comenta/);
    assert.doesNotMatch(sem.texto.join(' '), /responde/, 'sem o bot, não promete resposta');
    if (formato !== 'pausa') assert.match(com.texto.join(' '), /a gente te responde/);
    const final = montarLegenda(sem);
    // fecho = a frase do tema + "Link na bio." (sem o bot); com o bot, um pedido
    // de comentário só: o número pede o número (e o link vai no direct), a pausa
    // pede o "MAPA" (e não "qual você pegou", que ninguém responde)
    assert.ok(final.includes(`${CHAMADA_INTERATIVO[formato]} Link na bio.`), final);
    const finalCom = montarLegenda(com, { respostas: true });
    if (formato === 'pausa') {
      assert.ok(finalCom.includes(`${CHAMADA_INTERATIVO.pausa} Comenta MAPA que a gente te manda o link.`), finalCom);
      assert.doesNotMatch(finalCom, /qual você pegou/);
    } else {
      assert.ok(finalCom.includes(`${CHAMADA_INTERATIVO.numero} ${CHAMADA_DIRETO}`), finalCom);
      assert.doesNotMatch(finalCom, /Comenta MAPA/);
    }
    assert.equal((finalCom.match(/\bComenta\b/g) || []).length, 1, `um pedido de comentário só: ${finalCom}`);
    assert.ok(sem.hashtags.length >= 3 && sem.hashtags.length <= 5);
    assert.ok(final.length < 2200, 'limite de legenda do Instagram');
    for (const t of [sem.gancho, ...sem.texto, ...com.texto]) assert.deepEqual(problemasDoTexto(t), [], t);
  }
  const n = legendaInterativa(roteiroInterativo('2026-11-30', 'numero', F));
  const { dia, numero } = roteiroInterativo('2026-11-30', 'numero', F).cena.exemplo;
  assert.match(n.texto[0], new RegExp(`dia ${dia}: .*Número ${numero}\\.`));
});

test('legenda da carta: Instagram pede comentário (bot responde com tarotReflexao); sem bot (TikTok/YouTube), sem pedir e "link no perfil"', () => {
  const r = roteiroInterativo('2026-12-01', 'carta', F);
  // Instagram (comBot padrão true): pede comentário, só promete resposta com SOCIAL_RESPOSTAS ligado
  const semResp = legendaInterativa(r, { respostas: false });
  const comResp = legendaInterativa(r, { respostas: true });
  assert.ok(semResp.texto.includes('Comenta o número da sua carta.'), 'sem o bot, não promete resposta');
  assert.ok(comResp.texto.includes('Comenta o número da sua carta que a gente te manda a pergunta de reflexão dela.'));
  // com o bot: a carta já pede o número, então a legenda não pede "MAPA" também
  const finalCom = montarLegenda(comResp, { respostas: true });
  assert.ok(finalCom.includes(`${CHAMADA_INTERATIVO.carta} ${CHAMADA_DIRETO}`), finalCom);
  assert.doesNotMatch(finalCom, /Comenta MAPA/);
  for (const legenda of [semResp, comResp]) {
    const final = montarLegenda(legenda);
    assert.ok(final.includes(`${CHAMADA_INTERATIVO.carta} Link na bio.`), final);
    assert.match(final, /#tarot/);
    assert.ok(final.length < 2200, 'limite de legenda do Instagram');
    for (const t of [legenda.gancho, ...legenda.texto]) assert.deepEqual(problemasDoTexto(t), [], t);
  }
  // TikTok/YouTube (comBot:false): sem pedir comentário, CTA "link no perfil"
  const semBot = legendaInterativa(r, { comBot: false });
  assert.doesNotMatch(semBot.texto.join(' '), /[Cc]omenta|responde/);
  assert.ok(semBot.gancho && semBot.texto.length >= 1 && semBot.hashtags.length);
  const finalSemBot = montarLegenda(semBot);
  assert.match(finalSemBot, /Faz o seu mapa grátis: link no perfil/);
  assert.doesNotMatch(finalSemBot, /link na bio/);
  assert.match(finalSemBot, /#tarot/);
  assert.ok(finalSemBot.length < 2200, 'limite de legenda do Instagram');
  for (const t of [semBot.gancho, ...semBot.texto]) assert.deepEqual(problemasDoTexto(t), [], t);
});

test('hashtags do interativo (dez/2026): 3 a 5 do formato, mudando com o conteúdo do dia', () => {
  for (const formato of ['carta', 'pausa', 'numero']) {
    const blocos = new Set();
    for (let k = 0; k < 14; k++) {
      const data = `2027-01-${String(1 + k).padStart(2, '0')}`;
      const tags = hashtagsDoInterativo(roteiroInterativo(data, formato, F));
      assert.ok(tags.length >= 3 && tags.length <= 5, `${formato} ${data}: ${tags.join(' ')}`);
      assert.equal(new Set(tags).size, tags.length);
      blocos.add(tags.join(' '));
    }
    assert.ok(blocos.size >= 3, `${formato}: o mesmo bloco todo dia`);
  }
  for (const ch of Object.values(CHAMADA_INTERATIVO)) assert.deepEqual(problemasDoPostSocial(ch), [], ch);
  // a frase do dia roda pelo texto da frase
  const frases = new Set(['Uma frase.', 'Outra frase bem diferente.', 'Mais uma.'].map((frase) => hashtagsDoInterativo({ formato: 'frase', cena: { frase } }).join(' ')));
  assert.ok(frases.size >= 2);
});

test('tabela das 22 cartas pro bot: significado em 1–2 frases, prática de hoje, 3 perguntas diferentes, dentro do guia', () => {
  assert.deepEqual(Object.keys(REFLEXAO_ARCANOS).map(Number).sort((a, b) => a - b), ARCANOS_MAIORES.map((c) => c.id));
  const frases = (t) => t.split(/(?<=[.!?])\s+/).filter(Boolean).length;
  const GENERO = /\b(sozinha|sozinho|mesma|pronta|pronto|preso|presa|cansada|cansado|sua própria)\b/i;
  for (const c of ARCANOS_MAIORES) {
    const r = REFLEXAO_ARCANOS[c.id];
    assert.ok(frases(r.central) >= 1 && frases(r.central) <= 2, `${c.nome}: significado em 1–2 frases`);
    assert.ok(!r.central.includes(c.nome), `${c.nome}: o significado não repete o nome (a abertura já diz)`);
    assert.match(r.pratica, /^Hoje, /, `${c.nome}: prática começa com "Hoje,"`);
    assert.equal(frases(r.pratica), 1, `${c.nome}: prática em 1 frase`);
    assert.equal(r.perguntas.length, 3, c.nome);
    assert.equal(new Set(r.perguntas).size, 3, `${c.nome}: perguntas diferentes`);
    for (const q of r.perguntas) assert.match(q, /\?$/, `${c.nome}: "${q}" é pergunta`);
    for (const t of [r.central, r.pratica, ...r.perguntas]) {
      assert.deepEqual(problemasDoTexto(t), [], `${c.nome}: ${t}`);
      assert.doesNotMatch(t, GENERO, `${c.nome}: sem marcar gênero: ${t}`);
      // vai também pra legenda do TikTok (lib/tiktokLegendas.js): sem "não é X, é Y" nem travessão
      assert.deepEqual(acharContrasteSocial(t), [], `${c.nome}: contraste: ${t}`);
      assert.deepEqual(acharContrastes(t), [], `${c.nome}: contraste: ${t}`);
      assert.deepEqual(problemasDeTravessaoSocial(t), [], `${c.nome}: travessão: ${t}`);
    }
    // todas as 15 combinações de cada carta passam e cabem
    for (let a = 0; a < ABERTURAS_CARTA.length; a++) {
      for (const q of r.perguntas) {
        const resp = `${ABERTURAS_CARTA[a](1, c.nome)} ${r.central} ${r.pratica} ${q} ${CTA_RESPOSTA}`;
        assert.deepEqual(problemasDoTexto(resp), []);
        assert.ok(resp.length <= 600, `${c.nome}: ${resp.length} caracteres`);
      }
    }
  }
});

// ── Vídeo do TikTok (dez/2026): termina antes da chamada falada ───────────
import { inicioDaChamadaFalada, CHAMADAS_SO_INSTAGRAM, CTA_FALADO } from '../lib/reelsInterativo.js';
import { FALA_MAPA } from '../lib/reelsRoteiro.js';
import { argumentosCorteTikTok, CORTE_CARD } from '../lib/reelsVideo.js';
import { CORTE_TIKTOK_MAPA, TEMPOS_MAPA } from '../lib/reelsMapa.js';

// palavras "faladas" de 0,4 em 0,4s, como o alinhamento do ElevenLabs as deixa
const falado = (texto) => texto.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).map((w, k) => ({ texto: w, ini: k * 0.4, fim: k * 0.4 + 0.3 }));

test('TikTok: o corte cai no começo da chamada falada (Comenta MAPA, a carta com o bot, link na bio)', () => {
  assert.deepEqual(CHAMADAS_SO_INSTAGRAM, [FALA_MAPA, FALA_CARTA, CTA_FALADO]);
  const op = { fraseDoDia: () => ({ id: 'x', frase: 'Uma frase curta de teste.', hoje: 'Hoje, faça uma coisa só.' }), creditoDaFrase: () => 'Autor, Livro', creditoFalado: () => 'Autor, no livro Livro.' };
  for (const [formato, fontes] of [['carta', F], ['frase', { ...F, ...op }]]) {
    for (const respostas of [true, false]) {
      const r = roteiroInterativo('2026-12-15', formato, fontes, { respostas });
      const p = falado(r.segmentos.map(textoDoSegmento).join(' '));
      const corte = inicioDaChamadaFalada(p);
      assert.ok(corte, `${formato} ${respostas}: achou a chamada`);
      const fica = p.filter((w) => w.ini < corte.ate).map((w) => w.texto).join(' ');
      const sai = p.filter((w) => w.ini >= corte.ate).map((w) => w.texto).join(' ');
      assert.equal(sai, r.fechamento, `${formato} ${respostas}: sai exatamente a chamada`);
      assert.doesNotMatch(fica, /Comenta MAPA|a gente responde|link na bio/i, `${formato} ${respostas}: nada do bot antes do corte`);
      assert.ok(corte.fade >= 0.1 && corte.fade <= 0.35);
    }
  }
  // a voz recebe "mapa" em minúscula; a comparação ignora maiúscula e pontuação
  assert.ok(inicioDaChamadaFalada(falado('Seu número é 7. Comenta mapa que a gente te manda o link')));
  // fechamento que não fala do bot nem da bio: o vídeo vai inteiro
  assert.equal(inicioDaChamadaFalada(falado('Seu número é 7. Salva pra ler de novo amanhã.')), null);
  assert.equal(inicioDaChamadaFalada(falado('Comenta o seu número.')), null);
  assert.equal(inicioDaChamadaFalada([]), null);
});

// ── Tarô 1909 animado (dez/2026, SOCIAL_REELS_TAROT_1909) ──────────────────

test('Tarô 1909: as 22 ilustrações existem de verdade em public/tarot/1909/', () => {
  for (const carta of ARCANOS_MAIORES) {
    const caminho = new URL(`../public${imagemDaCarta(carta.id)}`, import.meta.url);
    assert.ok(existsSync(caminho), `falta a ilustração da carta ${carta.id} (${carta.nome}): ${imagemDaCarta(carta.id)}`);
  }
});

test('cenaEmbaralho: embaralha até EMBARALHAR_S, monta até ENTRADA_1909, depois null (a cena de sempre assume)', () => {
  assert.equal(ENTRADA_1909, EMBARALHAR_S + MONTES_S);
  assert.deepEqual(cenaEmbaralho(0), { fase: 'embaralha', progresso: 0 });
  assert.ok(Math.abs(cenaEmbaralho(EMBARALHAR_S / 2).progresso - 0.5) < 1e-9);
  assert.equal(cenaEmbaralho(EMBARALHAR_S - 0.001).fase, 'embaralha');
  assert.equal(cenaEmbaralho(EMBARALHAR_S).fase, 'montes');
  assert.ok(Math.abs(cenaEmbaralho(EMBARALHAR_S + MONTES_S / 2).progresso - 0.5) < 1e-9);
  assert.equal(cenaEmbaralho(ENTRADA_1909 - 0.001).fase, 'montes');
  assert.deepEqual(cenaEmbaralho(ENTRADA_1909), { fase: null, progresso: 1 });
  assert.deepEqual(cenaEmbaralho(50), { fase: null, progresso: 1 });
});

test('deslocarLinhaCarta1909: desloca duração, palavras, vozes e os 3 eventos da carta em ENTRADA_1909 — nunca muda a linha original', () => {
  const r = roteiroInterativo('2026-12-01', 'carta', F);
  const original = linha(r);
  const deslocada = deslocarLinhaCarta1909(original);
  assert.equal(deslocada.duracao, Math.round((original.duracao + ENTRADA_1909) * 1000) / 1000);
  assert.deepEqual(deslocada.palavras.map((p) => p.texto), original.palavras.map((p) => p.texto));
  assert.ok(deslocada.palavras.every((p, i) => Math.abs(p.ini - (original.palavras[i].ini + ENTRADA_1909)) < 1e-9));
  assert.ok(deslocada.palavras.every((p, i) => Math.abs(p.fim - (original.palavras[i].fim + ENTRADA_1909)) < 1e-9));
  assert.deepEqual(deslocada.vozes.map((v) => v.id), original.vozes.map((v) => v.id));
  assert.ok(deslocada.vozes.every((v, i) => Math.abs(v.inicio - (original.vozes[i].inicio + ENTRADA_1909)) < 1e-9));
  assert.equal(deslocada.eventos.contador.ini, original.eventos.contador.ini + ENTRADA_1909);
  assert.equal(deslocada.eventos.contador.fim, original.eventos.contador.fim + ENTRADA_1909);
  assert.deepEqual(deslocada.eventos.revelar, original.eventos.revelar.map((m) => m + ENTRADA_1909));
  assert.deepEqual(deslocada.eventos.apontar, original.eventos.apontar.map((m) => (m == null ? null : m + ENTRADA_1909)));
  // cenaCarta lido com o `t` bruto na linha deslocada dá o mesmo resultado que
  // a linha original lida ENTRADA_1909 segundos antes (é exatamente essa a ideia)
  for (const t of [0.2, original.eventos.contador.ini + 1, original.eventos.revelar[2] + 0.5]) {
    assert.deepEqual(cenaCarta(deslocada.eventos, t + ENTRADA_1909), cenaCarta(original.eventos, t));
  }
  // a linha original (o fallback "carta" de sempre) continua intacta
  assert.equal(original.duracao, linha(r).duracao);
});

test('deslocarEventosCarta/deslocarPalavras/deslocarVozes: cada um só move o que é seu', () => {
  const eventos = { contador: { ini: 1, fim: 4 }, revelar: [5, 6, 7], apontar: [2, null, 3] };
  assert.deepEqual(deslocarEventosCarta(eventos, 10), { contador: { ini: 11, fim: 14 }, revelar: [15, 16, 17], apontar: [12, null, 13] });
  assert.deepEqual(deslocarPalavras([{ texto: 'a', ini: 1, fim: 1.5 }], 2), [{ texto: 'a', ini: 3, fim: 3.5 }]);
  assert.deepEqual(deslocarVozes([{ id: 'x', inicio: 1 }], 2), [{ id: 'x', inicio: 3 }]);
});

test('TikTok: ffmpeg corta no instante pedido, com fade no vídeo e no áudio; card e "Por dentro do seu mapa" antes da chamada da tela', () => {
  const a = argumentosCorteTikTok({ entrada: 'in.mp4', saida: 'out.mp4', ate: 11.2, fade: 0.1 });
  assert.equal(a[a.indexOf('-t') + 1], '11.2');
  assert.equal(a[a.indexOf('-vf') + 1], 'fade=t=out:st=11.1:d=0.1');
  assert.equal(a[a.indexOf('-af') + 1], 'afade=t=out:st=11.1:d=0.1');
  assert.ok(a.includes('+faststart') && a.at(-1) === 'out.mp4' && a.includes('yuv420p'));
  // o card de 9s: a virada termina em 7,2s e a chamada ("link na bio") entra em 7,3s
  assert.ok(CORTE_CARD.ate > 7.2 && CORTE_CARD.ate <= 7.3);
  assert.equal(CORTE_TIKTOK_MAPA.ate, TEMPOS_MAPA.fecho[0]);
});
