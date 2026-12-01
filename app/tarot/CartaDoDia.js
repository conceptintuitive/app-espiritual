// "Carta do dia" (/tarot): a carta coletiva do dia, igual pra todo mundo
// (lib/tarot.js#cartaDoDia, sorteio determinístico pela data). Server
// Component — nada de estado, dá pra render no servidor com revalidate diário
// (ver `export const revalidate` em page.js).

import { cartaDoDia } from '@/lib/tarot';
import CtaMapa from '@/app/components/CtaMapa';
import ImagemCarta from './ImagemCarta';
import b from '@/app/blog/blog.module.css';
import s from '@/app/components/seo/seo.module.css';

export default function CartaDoDia() {
  const carta = cartaDoDia();
  return (
    <section className={b.bloco} aria-label="Carta do dia">
      <span className={b.eyebrow}>Carta do dia</span>
      <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap', marginTop: 4 }}>
        <ImagemCarta id={carta.id} nome={carta.nome} simbolo={carta.simbolo} className={s.imagemPequena} />
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <p className={b.blocoFrase}>{carta.nome}</p>
          <p className={b.blocoTexto}>{carta.significado}</p>
        </div>
      </div>
      <p className={b.blocoTexto}>
        Essa é a carta de hoje pra todo mundo. A sua, pelo seu mapa, chega no seu e-mail às 7h.
      </p>
      <div className={b.blocoAcoes}>
        <CtaMapa className={b.btn} origem="tarot-carta-dia" />
      </div>
    </section>
  );
}
