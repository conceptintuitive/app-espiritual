// lib/reelsMapaVivo.js — o Reels "Mapa ao vivo" (dez/2026, chave
// SOCIAL_REELS_MAPA_VIVO=on, desligada de fábrica). Domingo, no lugar do
// "mapa" desenhado (lib/reelsMapa.js, que recria a UI num canvas capturado
// quadro a quadro): aqui o site de verdade é GRAVADO de verdade — Playwright
// em modo celular, navegando o quiz real e indo até o topo do /resultado/<id>
// de um dos 8 perfis de teste fixos — em vez de desenhar a tela. A gravação
// em si fica em scripts/reels/gravar-mapa-vivo.mjs (precisa do contexto de
// vídeo do Playwright, uma peça de infraestrutura diferente do resto do
// Reels, que filma quadro a quadro com window.__quadro(t); ver o cabeçalho
// daquele script). Único formato sem bot de comentário: termina em "Faz o
// seu, é grátis: link na bio." (FECHO_MAPA_VIVO), igual ao "mapa" de sempre.
//
// Puro (sem Playwright, sem rede): só decide QUAL dos 8 ids usar no dia e
// monta o texto da narração/legenda. A narração de verdade (ElevenLabs) é
// gerada por quem grava, fora daqui — por isso o teste cobre só o texto.
//
// SETUP MANUAL NECESSÁRIO antes de ligar a flag (não roda sozinho, não faz
// parte do pipeline automático): rodar
// scripts/reels/gerar-perfis-mapa-vivo.mjs com as credenciais de PRODUÇÃO
// (ver o cabeçalho do script — precisa de NEXT_PUBLIC_SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY e ANTHROPIC_API_KEY reais) e colar os 8 ids que
// ele imprime em SOCIAL_REELS_MAPA_VIVO_IDS (Vercel, separados por vírgula).
// Sem a env var, ou com ela vazia, `idDoDia` devolve null e quem chama cai
// pro "mapa" de sempre — nunca quebra, só não assume o domingo.

export const DURACAO_MAPA_VIVO = 16;
export const ETIQUETA_MAPA_VIVO = 'PERFIL FICTÍCIO DE EXEMPLO';
export const FECHO_MAPA_VIVO = 'Faz o seu, é grátis: link na bio.';

/**
 * SOCIAL_REELS_MAPA_VIVO_IDS: uuids dos perfis de teste fixos, separados por
 * vírgula (a ordem não importa pra rotação, só precisa ser estável entre
 * chamadas). [] se a env var faltar ou vier vazia.
 */
export function idsConfigurados(valor = process.env.SOCIAL_REELS_MAPA_VIVO_IDS) {
  return String(valor || '').split(',').map((s) => s.trim()).filter(Boolean);
}

/**
 * O id do dia, entre os configurados — rotação determinística pela semana
 * (nunca aleatória, pra dar pra testar e reproduzir). null sem nenhum id
 * configurado: quem chama cai pro "mapa" desenhado de sempre.
 * @param {string} dataISO
 * @param {string[]} ids
 * @returns {string|null}
 */
export function idDoDia(dataISO, ids = idsConfigurados()) {
  if (!ids.length) return null;
  const semana = Math.floor(Date.parse(`${dataISO}T12:00:00Z`) / (7 * 86400000));
  return ids[((semana % ids.length) + ids.length) % ids.length];
}

/**
 * O roteiro da narração (texto puro, sem IA): descreve o que a gravação
 * mostra — não cita o nome/dados do perfil específico (que varia por id,
 * e vem do servidor em `trabalho.mapaVivo`, não daqui).
 * @returns {{ partes: { id: string, texto: string }[] }}
 */
export function roteiroMapaVivo() {
  return {
    partes: [
      { id: 'abre', texto: 'Isso aqui é alguém fazendo o próprio mapa, agora, no site de verdade.' },
      { id: 'quiz', texto: 'O quiz leva menos de um minuto: a área travada, o padrão que se repete, a data de nascimento.' },
      { id: 'resultado', texto: 'E o mapa sai na hora: os 5 sistemas cruzados e onde eles concordam.' },
      { id: 'fecho', texto: FECHO_MAPA_VIVO },
    ],
  };
}

/** Todo o texto do roteiro junto, pros detectores de marca. */
export const textoDoRoteiroMapaVivo = (r) => r.partes.map((p) => p.texto).join(' ');

/**
 * Legenda do post ({ gancho, texto[], hashtags[], cta }, o formato do
 * montarLegenda). Usa `cta` (não `chamada`) de propósito: `cta` nunca vira
 * "Comenta MAPA…" mesmo com o bot ligado globalmente — este formato não tem
 * bot, então pedir comentário seria promessa vazia.
 */
export function legendaMapaVivo() {
  return {
    gancho: 'Alguém fazendo o próprio mapa, agora.',
    texto: [
      'Gravação real do site: o quiz, a data de nascimento e o resultado grátis na hora. O perfil é fictício, só de exemplo.',
      'Funciona sem a hora de nascimento.',
    ],
    hashtags: ['#mapaastral', '#numerologia', '#astrologia', '#autoconhecimento'],
    cta: FECHO_MAPA_VIVO,
  };
}
