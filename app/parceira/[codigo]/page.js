// /parceira/[codigo]?t=<token> — painel da parceira (dez/2026): visitas,
// quizzes, vendas e comissão do mês, mais o histórico dos meses anteriores.
// Sem senha: o token (lib/parceiras.js, tokenPainelParceira) já diz qual
// código é esse e não expira na prática — o link vem só do e-mail de
// aprovação (lib/parceirasEmail.js). Server Component: a parte que só
// apresenta fica em PainelParceira.js, pra dar pra testar/printar com dados
// de exemplo sem precisar do banco.
import { createClient } from '@supabase/supabase-js';
import SiteNav from '@/app/components/SiteNav';
import { BASE_URL } from '@/lib/seoTarot';
import { codigoDoTokenPainel, normalizarCodigo, buscarParceiraAdmin, relatorioParceiras, mesesHistorico } from '@/lib/parceiras';
import { diaBrasilia } from '@/lib/quizEtapas';
import PainelParceira from './PainelParceira';
import b from '@/app/blog/blog.module.css';
import c from './parceira.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

function Mensagem({ titulo, texto }) {
  return (
    <div className={b.blog}>
      <SiteNav />
      <main className={b.ctr}>
        <div className={c.topo}>
          <h1 className={c.titulo}>{titulo}</h1>
          {texto && <p className={c.vazio}>{texto}</p>}
        </div>
      </main>
    </div>
  );
}

export default async function PainelParceiraPage({ params, searchParams }) {
  const { codigo: codigoBruto } = await params;
  const { t } = (await searchParams) || {};

  const codigo = normalizarCodigo(codigoBruto);
  const codigoDoToken = codigoDoTokenPainel(t);
  if (!codigo || !codigoDoToken || codigoDoToken !== codigo) {
    return <Mensagem titulo="Link inválido" texto="Esse link não é válido. Confira o link do e-mail de aprovação." />;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const sb = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } }) : null;
  const parceira = sb ? await buscarParceiraAdmin(sb, codigo) : null;

  if (!parceira) return <Mensagem titulo="Não encontramos essa parceira" />;
  if (parceira.status !== 'ativa') {
    return <Mensagem titulo="Inscrição ainda não aprovada" texto="Assim que for aprovada, você recebe um novo e-mail com o acesso ao painel." />;
  }

  const meses = mesesHistorico(diaBrasilia().slice(0, 7), 12);
  const relatorios = await Promise.all(meses.map((mes) => relatorioParceiras({ supabase: sb, mes, codigo })));
  const linhasMeses = relatorios.map((r, i) => {
    const l = r.linhas[0];
    return { mes: meses[i], visitas: l?.visitas || 0, quizzes: l?.quizzes || 0, vendas: l?.vendas || 0, comissao: l?.comissao || 0 };
  });

  return (
    <div className={b.blog}>
      <SiteNav />
      <main className={b.ctr}>
        <PainelParceira nome={parceira.nome} codigo={parceira.codigo} base={BASE_URL} meses={linhasMeses} />
      </main>
    </div>
  );
}
