// Painel da parceira — só apresentação (sem consulta ao banco), pra poder
// printar com dados de exemplo. page.js busca os dados de verdade.
import c from './parceira.module.css';

function formatarReais(valor) {
  return (Number(valor) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const NOME_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function rotuloMes(mes) {
  const [ano, m] = mes.split('-').map(Number);
  return `${NOME_MES[m - 1]} de ${ano}`;
}

export default function PainelParceira({ nome, codigo, base, meses }) {
  const [atual, ...historico] = meses;

  return (
    <>
      <header className={c.topo}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--apagado)' }}>Painel da parceira</span>
        <h1 className={c.titulo}>Olá, {nome}</h1>
        <p className={c.link}>{base}/p/{codigo}</p>
      </header>

      <section className={`${c.mes} ${c.mesAtual}`}>
        <h2 className={`${c.mesTitulo} ${c.mesTituloAtual}`}>{rotuloMes(atual.mes)} (mês atual)</h2>
        <ul className={c.stats}>
          <li className={c.stat}>
            <span className={c.statValor}>{atual.visitas}</span>
            <span className={c.statRotulo}>Visitas no seu link</span>
          </li>
          <li className={c.stat}>
            <span className={c.statValor}>{atual.quizzes}</span>
            <span className={c.statRotulo}>Mapas feitos</span>
          </li>
          <li className={c.stat}>
            <span className={c.statValor}>{atual.vendas}</span>
            <span className={c.statRotulo}>Manuais vendidos</span>
          </li>
          <li className={c.stat}>
            <span className={`${c.statValor} ${c.statValorDestaque}`}>{formatarReais(atual.comissao)}</span>
            <span className={c.statRotulo}>Sua comissão do mês</span>
          </li>
        </ul>
      </section>

      <section className={c.historico}>
        <h2 className={c.historicoTitulo}>Meses anteriores</h2>
        {historico.every((m) => !m.visitas && !m.quizzes && !m.vendas) ? (
          <p className={c.vazio}>Ainda não tem histórico de meses anteriores.</p>
        ) : (
          <div className={c.tabelaWrap}>
            <table className={c.tabela}>
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Visitas</th>
                  <th>Mapas</th>
                  <th>Vendas</th>
                  <th>Comissão</th>
                </tr>
              </thead>
              <tbody>
                {historico.map((m) => (
                  <tr key={m.mes}>
                    <td>{rotuloMes(m.mes)}</td>
                    <td>{m.visitas}</td>
                    <td>{m.quizzes}</td>
                    <td>{m.vendas}</td>
                    <td className={c.tabelaComissao}>{formatarReais(m.comissao)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={c.vazio} style={{ paddingTop: 24 }}>A comissão do mês fechado é paga por Pix até o dia 10 do mês seguinte.</p>
      </section>
    </>
  );
}
