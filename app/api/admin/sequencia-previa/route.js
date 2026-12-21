import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { calcularAnoPessoal } from '@/lib/calculos';
import { cartaDoAnoPessoal2027 } from '@/lib/tarotAnoPessoal2027';
import { ARCANOS_MAIORES } from '@/lib/tarot';
import { sistemasDaPessoa, destaqueDoMapa } from '@/lib/mapaSintese';
import { primeirasFrases } from '@/lib/resultadoManual';
import { getBaseUrl } from '@/lib/baseUrl';
import {
  montarEmailDia2, montarEmailDia4, montarEmailDia6, blocoDivisao, problemasDeMarca, JANELA_SEQUENCIA_D6_HORAS,
} from '@/lib/sequenciaMapa';

export const runtime = 'nodejs';

// Prévia (dry-run, não manda nada) dos 3 e-mails da sequência de quem fez o
// mapa e não comprou, pra Bianca ver com um mapa real antes de ligar
// SEQUENCIA_MAPA_EMAIL:
//   GET /api/admin/sequencia-previa?secret=CRON_SECRET&email=voce@x.com
//     → os 3 e-mails (dia 2, 4 e 6) renderizados com os dados REAIS dessa
//       análise (a mais recente com esse e-mail), com os problemas de marca
//       conferidos (vazio = passou)
//   ...&email=voce@x.com&dia=6&ver=html
//     → devolve só o HTML de um dos 3 (pra abrir no navegador e ver de verdade)
// Protegida por CRON_SECRET, como as outras rotas de admin do projeto.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const cronSecret = process.env.CRON_SECRET;
  const provided = searchParams.get('secret');
  if (!cronSecret || provided !== cronSecret) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const emailBusca = searchParams.get('email');
  if (!emailBusca) return NextResponse.json({ error: 'Passe &email=voce@x.com (uma análise que já existe na base)' }, { status: 400 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: 'Variáveis do Supabase ausentes' }, { status: 500 });
  const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

  const alvo = String(emailBusca).trim().toLowerCase();
  const { data: linhas, error } = await sb
    .from('analises')
    .select('id, nome, email, created_at, data_nascimento, hora_nascimento, fuso_iana, longitude, amor_gerado')
    .ilike('email', alvo)
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) return NextResponse.json({ error: 'Erro ao consultar', detalhe: error.message }, { status: 500 });
  const row = linhas?.[0];
  if (!row) return NextResponse.json({ encontrada: false, motivo: 'E-mail não encontrado em analises.' });

  const base = getBaseUrl();
  const link2 = `${base}/resultado/${row.id}`;
  const link4 = `${base}/resultado/${row.id}`;
  const link6 = `${base}/resultado/${row.id}#comprar`;
  const descadastro = `${base}/api/unsubscribe?id=${row.id}`;

  // Dia 2: trecho real do amor_gerado, se já existir.
  let amor;
  try { amor = JSON.parse(row.amor_gerado); } catch { amor = null; }
  const excerto = amor?.pattern ? primeirasFrases(amor.pattern, 1).texto : null;
  const dia2 = excerto ? montarEmailDia2({ nome: row.nome, excerto, link: link2, descadastro }) : null;

  // Dia 4: Ano Pessoal 2027 + a carta do tarô, se houver data de nascimento.
  let dia4 = null;
  if (row.data_nascimento) {
    const anoPessoal = calcularAnoPessoal(row.data_nascimento, 2027);
    const carta = anoPessoal ? cartaDoAnoPessoal2027(anoPessoal) : null;
    const arcano = carta ? ARCANOS_MAIORES[carta.arcanoId] : null;
    if (arcano) dia4 = montarEmailDia4({ nome: row.nome, anoPessoal, nomeCarta: carta.nome, voce: arcano.voce, conselho: arcano.conselho, link: link4, descadastro });
  }

  // Dia 6: "onde você se divide" no mesmo formato do /resultado + garantia + preço reaberto (simulando o envio agora).
  let dia6 = null;
  if (row.data_nascimento) {
    try {
      const cidade = row.fuso_iana ? { tz: row.fuso_iana, lon: typeof row.longitude === 'number' ? row.longitude : null } : null;
      const sistemas = sistemasDaPessoa({ dataNascimento: row.data_nascimento, hora: row.hora_nascimento || null, cidade });
      const divisao = blocoDivisao(destaqueDoMapa(sistemas));
      if (divisao) {
        const agora = Date.now();
        const expiraEm = new Date(agora + JANELA_SEQUENCIA_D6_HORAS * 3600000).toISOString();
        dia6 = montarEmailDia6({ nome: row.nome, divisao, link: link6, descadastro, expiraEm, agora });
      }
    } catch { /* sem dado suficiente — dia6 fica null */ }
  }

  const amostra = {
    encontrada: true, email: alvo, analiseId: row.id,
    dia2: dia2 && { subject: dia2.subject, html: dia2.html, problemasDeMarca: [...new Set([...problemasDeMarca(dia2.html), ...problemasDeMarca(dia2.text)])] },
    dia4: dia4 && { subject: dia4.subject, html: dia4.html, problemasDeMarca: [...new Set([...problemasDeMarca(dia4.html), ...problemasDeMarca(dia4.text)])] },
    dia6: dia6 && { subject: dia6.subject, html: dia6.html, problemasDeMarca: [...new Set([...problemasDeMarca(dia6.html), ...problemasDeMarca(dia6.text)])] },
    avisos: [
      !dia2 && 'Dia 2 sem conteúdo: amor_gerado ainda não existe nessa análise (gerado em gerar-analise, pode levar alguns segundos após o quiz).',
      !dia4 && 'Dia 4 sem conteúdo: falta data_nascimento ou o Ano Pessoal não resolveu nenhuma carta.',
      !dia6 && 'Dia 6 sem conteúdo: falta data_nascimento ou o mapa não teve tensão nem convergência suficiente pra calcular "onde você se divide".',
    ].filter(Boolean),
  };

  const diaVer = searchParams.get('dia');
  if (diaVer && searchParams.get('ver') === 'html') {
    const msg = { '2': dia2, '4': dia4, '6': dia6 }[diaVer];
    if (!msg) return NextResponse.json({ error: `Sem conteúdo pro dia ${diaVer} com esse e-mail.` }, { status: 404 });
    return new Response(msg.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }

  return NextResponse.json(amostra);
}
