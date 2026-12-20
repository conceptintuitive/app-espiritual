'use client';

// next/dynamic com ssr:false não pode ficar num Server Component — por isso
// este arquivo (mesmo padrão de app/blog/[slug]/BlocoCarregador.js). Reserva
// a altura do bloco pra o conteúdo de baixo não pular quando carregar.

import dynamic from 'next/dynamic';
import b from '@/app/blog/blog.module.css';

const Vaga = () => <div className={b.blocoVaga} aria-hidden="true" />;

export const TireSuaCartaCarregada = dynamic(() => import('./TireSuaCarta'), { ssr: false, loading: Vaga });
export const CartaNascimentoCarregada = dynamic(() => import('./CartaNascimento'), { ssr: false, loading: Vaga });
export const CartaDoAno2027Carregada = dynamic(() => import('./CartaDoAno2027'), { ssr: false, loading: Vaga });
export const TiragensCarregada = dynamic(() => import('./Tiragens'), { ssr: false, loading: Vaga });
