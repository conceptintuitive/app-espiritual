import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  idsConfigurados, idDoDia, roteiroMapaVivo, textoDoRoteiroMapaVivo, legendaMapaVivo, FECHO_MAPA_VIVO,
} from '../lib/reelsMapaVivo.js';
import { problemasDoPostSocial } from '../lib/socialEditorial.js';

test('idsConfigurados: lê a env var separada por vírgula, com espaços e vazios tolerados; [] sem nada', () => {
  assert.deepEqual(idsConfigurados(''), []);
  assert.deepEqual(idsConfigurados(undefined), []);
  assert.deepEqual(idsConfigurados('a, b ,, c'), ['a', 'b', 'c']);
});

test('idDoDia: null sem ids configurados; nunca quebra com 1 só; rotação determinística e estável entre chamadas', () => {
  assert.equal(idDoDia('2027-01-03', []), null);
  assert.equal(idDoDia('2027-01-03', ['x']), 'x');
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const d1 = idDoDia('2027-01-03', ids);
  const d2 = idDoDia('2027-01-03', ids);
  assert.equal(d1, d2);
  assert.ok(ids.includes(d1));
  // muda de semana em semana (não trava sempre no mesmo id)
  const vistos = new Set();
  for (let i = 0; i < 16; i++) {
    const dataISO = new Date(Date.parse('2027-01-03T12:00:00Z') + i * 7 * 86400000).toISOString().slice(0, 10);
    vistos.add(idDoDia(dataISO, ids));
  }
  assert.ok(vistos.size > 1, 'devia variar entre semanas diferentes');
});

test('roteiroMapaVivo: passa nos detectores de marca (sem contraste, sem travessão, sem gênero marcado, sem promessa)', () => {
  const texto = textoDoRoteiroMapaVivo(roteiroMapaVivo());
  assert.equal(problemasDoPostSocial(texto).length, 0, JSON.stringify(problemasDoPostSocial(texto)));
  assert.ok(texto.includes(FECHO_MAPA_VIVO));
});

test('legendaMapaVivo: usa `cta` (nunca `chamada`) — nunca vira "Comenta MAPA" mesmo com o bot ligado globalmente', () => {
  const l = legendaMapaVivo();
  assert.equal(l.cta, FECHO_MAPA_VIVO);
  assert.equal(l.chamada, undefined);
  const textoCompleto = [l.gancho, ...l.texto].join(' ');
  assert.equal(problemasDoPostSocial(textoCompleto).length, 0, JSON.stringify(problemasDoPostSocial(textoCompleto)));
});
