// /admin/parceiras/decidir?t=<token> — o link Aprovar/Recusar do e-mail de
// nova inscrição (lib/parceirasEmail.js). Só MOSTRA os dados e um botão: o
// GET nunca decide nada (um robô de e-mail que pré-carrega o link não aprova
// ninguém), só o POST do formulário (app/api/admin/parceiras/decidir) grava.
// Token já carrega a ação (aprovar/recusar) — não dá pra trocar no caminho.
import { createClient } from '@supabase/supabase-js';
import { dadosDoTokenAprovacao, buscarParceiraAdmin } from '@/lib/parceiras';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

const estilo = {
  pagina: { minHeight: '100vh', background: '#07040d', color: '#f3e9da', fontFamily: 'Georgia, "Times New Roman", serif', padding: '60px 20px' },
  caixa: { maxWidth: 480, margin: '0 auto' },
  eyebrow: { margin: '0 0 10px', fontFamily: "'Courier New', monospace", fontSize: 11, letterSpacing: '.24em', textTransform: 'uppercase', color: '#f2c77b' },
  h1: { margin: '0 0 18px', fontWeight: 400, fontSize: 28, lineHeight: 1.2 },
  linha: { margin: '0 0 6px', fontFamily: 'Arial, sans-serif', fontSize: 15, color: '#d9cbb8' },
  rotulo: { color: '#8d7fa3' },
  botao: { display: 'inline-block', marginTop: 22, background: '#f2c77b', color: '#1a1020', textDecoration: 'none', padding: '15px 26px', borderRadius: 999, fontFamily: "'Courier New', monospace", fontSize: 13, letterSpacing: '.14em', textTransform: 'uppercase', border: 0, cursor: 'pointer' },
  aviso: { marginTop: 18, color: '#b9a9c9', fontFamily: 'Arial, sans-serif', fontSize: 14, lineHeight: 1.6 },
};

function Pagina({ titulo, aviso, children }) {
  return (
    <main style={estilo.pagina}>
      <div style={estilo.caixa}>
        <p style={estilo.eyebrow}>Programa de Parceiras</p>
        <h1 style={estilo.h1}>{titulo}</h1>
        {aviso && <p style={estilo.aviso}>{aviso}</p>}
        {children}
      </div>
    </main>
  );
}

export default async function DecidirParceiraPage({ searchParams }) {
  const { t, feito } = (await searchParams) || {};
  const dados = dadosDoTokenAprovacao(t);

  if (!dados) return <Pagina titulo="Link inválido ou vencido" />;

  if (feito === '1') {
    return (
      <Pagina
        titulo={dados.acao === 'aprovar' ? 'Aprovada.' : 'Recusada.'}
        aviso={dados.acao === 'aprovar' ? 'O e-mail com o link e o painel dela já foi enviado.' : 'Nenhum e-mail foi enviado pra ela.'}
      />
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const sb = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } }) : null;
  const parceira = sb ? await buscarParceiraAdmin(sb, dados.codigo) : null;

  if (!parceira) return <Pagina titulo="Inscrição não encontrada" />;
  if (parceira.status !== 'pendente') {
    return <Pagina titulo="Já decidido" aviso={`${parceira.nome} já está com status "${parceira.status}".`} />;
  }

  return (
    <Pagina titulo={`${dados.acao === 'aprovar' ? 'Aprovar' : 'Recusar'} ${parceira.nome}?`}>
      <p style={estilo.linha}><span style={estilo.rotulo}>Instagram:</span> @{parceira.instagram}</p>
      <p style={estilo.linha}><span style={estilo.rotulo}>Seguidores:</span> {Number(parceira.seguidores || 0).toLocaleString('pt-BR')}</p>
      <p style={estilo.linha}><span style={estilo.rotulo}>E-mail:</span> {parceira.email}</p>
      <p style={estilo.linha}><span style={estilo.rotulo}>Pix:</span> {parceira.pix}</p>
      <p style={estilo.linha}><span style={estilo.rotulo}>Código:</span> /p/{parceira.codigo}</p>
      <form method="post" action="/api/admin/parceiras/decidir">
        <input type="hidden" name="t" value={t} />
        <button type="submit" style={estilo.botao}>Confirmar {dados.acao === 'aprovar' ? 'aprovação' : 'recusa'}</button>
      </form>
    </Pagina>
  );
}
