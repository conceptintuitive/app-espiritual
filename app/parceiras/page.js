// /parceiras — programa de parceiras (influenciadoras), dez/2026. Server
// Component, visual da Minha Área (base em app/blog/blog.module.css).
// Explica o programa e tem o formulário de inscrição (FormularioParceira,
// client); a inscrição entra como pendente e Bianca aprova por e-mail
// (lib/parceiras.js, app/api/parceiras/inscrever).
import SiteNav from '@/app/components/SiteNav';
import { BASE_URL } from '@/lib/seoTarot';
import FormularioParceira from './FormularioParceira';
import b from '@/app/blog/blog.module.css';
import c from './parceiras.module.css';

const url = `${BASE_URL}/parceiras`;
const title = 'Programa de Parceiras | Intuitive Concept';
const description = 'Divulgue o Manual do seu Mapa pra quem te segue: preço especial de 7 dias pra quem entra pelo seu link e 40% de comissão em cada venda.';

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title,
  description,
  alternates: { canonical: url },
  robots: { index: true, follow: true },
  openGraph: { title, description, url, locale: 'pt_BR', type: 'website' },
};

const BENEFICIOS = [
  { valor: 'R$ 27', texto: 'Preço especial por 7 dias pra quem faz o mapa pelo seu link (em vez das 24h de sempre).' },
  { valor: '40%', texto: 'De comissão em cada venda feita pelo seu link, sobre o valor pago de verdade.' },
  { valor: 'Todo mês', texto: 'A comissão é paga por Pix até o dia 10 do mês seguinte.' },
  { valor: 'De presente', texto: 'Depois da sua primeira venda pelo link, o seu Manual do seu Mapa sai de presente, fazendo o seu próprio mapa por ele.' },
];

const REGRAS = [
  'Comprar pelo seu próprio link não conta como venda sua pra comissão nem pro presente.',
  'Ao divulgar, não prometa resultado nem dinheiro: fale do Manual pelo que ele é.',
  'O pagamento da comissão é mensal, por Pix, até o dia 10 do mês seguinte, sobre as vendas do mês anterior.',
];

const FAQ = [
  { p: 'Como funciona o meu link?', r: 'Depois de aprovada, você recebe um link (intuitiveconcept.com.br/p/seucodigo). Quem clica cai direto no quiz do Mapa grátis, e o preço especial de 7 dias já fica guardado pra essa pessoa.' },
  { p: 'Preciso ter um número mínimo de seguidores?', r: 'Não tem um número fixo. Conta pra avaliação, mas o que importa de verdade é se a sua audiência combina com o Manual.' },
  { p: 'Como eu vejo minhas vendas e a comissão?', r: 'No seu painel, com um link próprio que a gente manda por e-mail depois da aprovação: visitas, quizzes, vendas e a comissão do mês, mais o histórico dos meses anteriores.' },
  { p: 'E se eu quiser fazer o meu próprio mapa?', r: 'Você pode fazer a qualquer momento. Depois da sua primeira venda pelo link, o Manual do seu Mapa sai de presente, uma vez.' },
];

export default function ParceirasPage() {
  return (
    <div className={b.blog}>
      <SiteNav />

      <main className={b.ctr}>
        <header className={c.topo}>
          <span className={b.eyebrow}>Programa de Parceiras</span>
          <h1 className={c.titulo}>Divulgue o <em>Manual do seu Mapa</em> pra quem te segue</h1>
          <p className={c.resumo}>Você indica, a sua audiência ganha um preço especial, e cada venda feita pelo seu link vira comissão pra você.</p>
        </header>

        <ul className={c.beneficios}>
          {BENEFICIOS.map((be) => (
            <li key={be.valor} className={c.beneficio}>
              <span className={c.beneficioValor}>{be.valor}</span>
              <span className={c.beneficioTexto}>{be.texto}</span>
            </li>
          ))}
        </ul>

        <section className={c.secao} aria-labelledby="regras">
          <h2 id="regras" className={c.secaoTitulo}>As regras</h2>
          <ul className={c.regras}>
            {REGRAS.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </section>

        <section className={c.secao} aria-labelledby="inscricao">
          <h2 id="inscricao" className={c.secaoTitulo}>Quero ser parceira</h2>
          <FormularioParceira base={BASE_URL} btnClass={b.btn} />
        </section>

        <section className={`${c.secao} ${c.faq}`} aria-labelledby="duvidas">
          <h2 id="duvidas" className={c.secaoTitulo}>Dúvidas</h2>
          {FAQ.map(({ p: pergunta, r }) => (
            <details key={pergunta}>
              <summary>{pergunta}</summary>
              <p>{r}</p>
            </details>
          ))}
        </section>

        <section className={c.fim} />
      </main>
    </div>
  );
}
