'use client';

// Ilustração de 1909 no topo de /tarot/[naipe]/[slug] — mesmo padrão de
// app/tarot/ImagemCarta.js (Arcanos Maiores), mas recebendo o caminho da
// imagem e o símbolo de fallback direto (os Menores não têm um `id`
// numérico 0-21 pra calcular o caminho como lib/tarot.js#imagemDaCarta).

import { useEffect, useRef, useState } from 'react';
import s from '@/app/components/seo/seo.module.css';

export default function ImagemCartaMenor({ imagem, nome, simbolo, className }) {
  const [ok, setOk] = useState(true);
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth === 0) setOk(false);
  }, [imagem]);

  if (!ok) {
    return <span className={s.flipSimbolo} aria-hidden="true">{simbolo}</span>;
  }
  return <img ref={ref} src={imagem} alt={nome} className={className || s.imagemCarta} onError={() => setOk(false)} />;
}
