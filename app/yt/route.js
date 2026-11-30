// Link curto do perfil do YouTube: intuitiveconcept.com.br/yt → o site com
// utm_source=youtube&utm_medium=bio (lib/utmSocial.js). Temporário (307) de
// propósito: o destino pode mudar sem trocar o link no canal.
import { NextResponse } from 'next/server';
import { destinoDaBio } from '@/lib/utmSocial';

export function GET(request) {
  return NextResponse.redirect(new URL(destinoDaBio('youtube'), request.url), {
    status: 307, headers: { 'Cache-Control': 'public, max-age=300' },
  });
}
