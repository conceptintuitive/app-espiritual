'use client';

// Ilustração de 1909 no topo de /tarot/[slug], com fallback pro número grande
// de sempre se o arquivo não existir (public/tarot/1909/).

import { useEffect, useRef, useState } from 'react';
import { imagemDaCarta } from '@/lib/tarot';
import s from '@/app/components/seo/seo.module.css';

export default function ImagemCarta({ id, nome, simbolo, className }) {
  const [ok, setOk] = useState(true);
  const ref = useRef(null);

  // Imagem já tinha falhado antes da hidratação terminar (comum em dev, onde
  // o 404 local é quase instantâneo): o evento "error" não dispara de novo,
  // então confere o estado do <img> assim que monta.
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth === 0) setOk(false);
  }, [id]);

  if (!ok) {
    if (simbolo) return <span className={s.flipSimbolo} aria-hidden="true">{simbolo}</span>;
    return <span className={s.numeroGrande} aria-hidden="true">{id}</span>;
  }
  return <img ref={ref} src={imagemDaCarta(id)} alt={nome} className={className || s.imagemCarta} onError={() => setOk(false)} />;
}
