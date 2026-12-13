import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Allowlist: só estes campos saem do servidor (o que as páginas resultado, manual,
// previsao-do-ano, human-design e compatibilidade-completa usam).
// Coluna nova que a página precisar tem que entrar aqui.
const PUBLICOS = [
  'id', 'nome', 'created_at', 'data_nascimento', 'hora_nascimento', 'local_nascimento',
  'latitude', 'longitude', 'fuso_iana', 'municipio_ibge', 'utc_offset_nascimento',
  'objetivo_principal', 'relacao_status', 'trabalho_status', 'signo', 'numero_vida',
  'ano_pessoal', 'numero_alma', 'numero_expressao', 'signo_lua', 'signo_venus',
  'signo_marte', 'signo_nodo', 'signo_mercurio', 'signo_ascendente', 'carta_tarot',
  'imagem_ia_url', 'preview_gerado', 'payment_status',
  'tier2_payment_status', 'hd_payment_status', 'compat_payment_status',
  'compat_pessoa2_nome', 'compat_pessoa2_data_nascimento',
];

// Só depois do pagamento (a página do manual usa no Purchase do pixel e no Seu Dia).
const SO_PAGO = ['email', 'paid_at', 'valor_pago', 'stripe_session_id', 'mp_payment_id'];

// Conteúdo pago. Antes do pagamento, só as chaves que a página de resultado usa como teaser.
const SECOES = {
  diagnostico_gerado:        ['frase_diagnostico', 'combinacao'],
  amor_gerado:               ['headline', 'pattern'],
  arquetipos_gerado:         ['dominante', 'emocional', 'sombra'],
  carta_tarot_interpretacao: ['titulo', 'body'],
  plano7_gerado:             ['headline', 'hook', 'days'],
  dinheiro_gerado:           ['headline', 'pattern'],
  sintese_gerada: [], tipo_pessoa_gerado: [], ponto_cego_gerado: [], bloqueios_gerado: [],
  rituais_gerado: [], objetivo_gerado: [], leitura_gerada: [], calendario_gerado: [],
  fechamento_gerado: [],
};

function teaser(valor, chaves) {
  if (!valor || !chaves.length) return null;
  try {
    const obj = typeof valor === 'string' ? JSON.parse(valor) : valor;
    return JSON.stringify(Object.fromEntries(chaves.filter((k) => k in obj).map((k) => [k, obj[k]])));
  } catch {
    return null;
  }
}

function filtrarAnalise(row) {
  const pago = row.payment_status === 'paid';
  const out = Object.fromEntries(PUBLICOS.map((k) => [k, row[k] ?? null]));
  for (const k of SO_PAGO) out[k] = pago ? row[k] ?? null : null;
  for (const [col, chaves] of Object.entries(SECOES)) {
    out[col] = pago ? row[col] ?? null : teaser(row[col], chaves);
  }
  // "Seu <ano>" (migração 0044): a chave só sai quando a coluna existe e está
  // paga. O /manual/[id] usa a presença da chave pra saber se pode pedir a
  // geração (sem a coluna, nunca pede).
  if (pago && 'seu_ano_gerado' in row) out.seu_ano_gerado = row.seu_ano_gerado ?? null;
  return out;
}

export async function GET(_request, { params }) {
  const { id } = await params;
  if (!UUID.test(id || '')) {
    return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );

  // select('*') + allowlist em JS: uma coluna listada que não exista não derruba a página.
  const { data, error } = await supabase
    .from('analises')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[api/analise] erro Supabase:', error.message);
    return NextResponse.json({ error: 'Erro ao carregar' }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Não encontrado' }, { status: 404 });
  }

  return NextResponse.json(filtrarAnalise(data), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
