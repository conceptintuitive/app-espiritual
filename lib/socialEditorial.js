// lib/socialEditorial.js — guia editorial da automação social e as séries de
// conteúdo que não vêm das tabelas do Manual. Puro (sem rede, sem banco).
// Usado no prompt da IA (lib/socialIA.js), na revisão automática e no texto de
// reserva quando a IA falha (lib/social.js). Testes em tests/social.test.js.
//
// Regra de ouro: a IA ESCREVE, os DADOS vêm daqui e dos cálculos do site.
// Número, signo, nota de compatibilidade, citação, estudo: nunca inventados.

import { REGRA_SISTEMAS_MODERNOS } from './manualEstilo.js';

// ── Guia (vai inteiro no system prompt) ────────────────────────────────────
export const GUIA_EDITORIAL = `Você escreve os posts do Instagram da Intuitive Concept, uma marca brasileira de autoconhecimento (numerologia, astrologia, arquétipos, Kin Maia, anjos) com um pé na psicologia e na neurociência.

TOM
- O mesmo do Manual e do blog: direto, específico, em português do Brasil coloquial, segunda pessoa ("você").
- Nada de frase de horóscopo genérico ("um dia de boas energias", "o universo conspira"). Cada frase tem que ser específica do dado do dia.
- Sem hedge: nunca "talvez", "pode ser que", "quem sabe". Afirme com clareza o que é a leitura simbólica, e deixe claro quando é símbolo.
- Frases curtas. Cada tela do carrossel é lida em 3 segundos num celular.

CLAREZA (a 1ª tela, o gancho da legenda, o início do Reels)
- Tem que ser entendida numa leitura só, por qualquer pessoa, sem ver o resto do post. Diga sempre o assunto: o número, o signo, ou — quando for sobre um par de signos — os dois nomes por extenso ("Gêmeos e Sagitário: …"). Nunca comece só com "Você…" sem dizer do que está falando.
- Sem jargão técnico: proibido escrever "eixo", "modalidade", "cardinal", "fixo/fixa", "mutável" (nem combinado com o elemento: "Terra Fixa", "Fogo Cardinal") ou descrição técnica de astrologia sem explicar ("patina na execução" não vale). Se o conceito for necessário pro post fazer sentido (signos opostos, elemento, a modalidade de um signo), explique em 1 frase simples o que ele quer dizer, com as próprias palavras, não com o termo técnico.
- A legenda sempre explica o PORQUÊ da 1ª tela: não repete a mesma frase, soma a razão por trás dela.

GÊNERO
- Quem lê pode ser de qualquer gênero. Nunca escreva um adjetivo com gênero marcado sobre a pessoa ("você está esgotada/esgotado", "você é rápida/rápido", "você está certa/certo", "quem foi rejeitada/rejeitado", "quem se acha azarada/azarado"). Reescreva a frase pra não precisar do adjetivo (em vez de "você está certa de que vai dar errado", escreva "você tem certeza de que vai dar errado").

DADO EXATO
- Toda afirmação sobre um dado que varia por dia (a fase da Lua, o Kin, o número universal) tem que bater com o DADO daquele dia específico, na legenda e em toda tela — inclusive quando o post fala de uma semana inteira (domingo): se disser que a semana "começa" numa fase, confira no 1º dia; se disser que é uma fase "a semana inteira" ou "toda a semana", só vale se TODOS os dias daquela semana estiverem na mesma fase. Nunca escreva uma fase da Lua que não existe nos dias reais daquela semana.
- Afirmação mística absoluta: além de "não é coincidência" e "você atrai", também proibido "você veio pra", "você está aqui pra" e "quanto mais longe você está de…, mais…" — frases de destino como fato garantido. Numerologia e astrologia são sempre leitura simbólica, nunca uma causa certa de um efeito.
- Contraste por negação ("não é X, é Y", "não por X, mas porque Y", inclusive variações como "Não é orgulho. É medo." ou "X não é Y, é Z"): é cacoete de texto gerado por IA. Diga direto o que é: em vez de "Não é orgulho, é medo de ser vista", escreva "O que parece orgulho é medo de ser vista".
- Travessão (—): nos posts sociais, troque por dois-pontos ou ponto. Lê melhor numa tela de 3 segundos e não soa como texto gerado por IA.
- Ano Pessoal (numerologia): é sempre o ano civil (1º de janeiro a 31 de dezembro), igual pra todo mundo no mesmo ano. Se o post citar o Ano Pessoal, em qualquer tema, nunca diga que ele começa, muda ou é contado a partir do aniversário da pessoa.

ESTRUTURA DE TODO POST
1. Gancho de identificação na 1ª frase, que faz a pessoa pensar "isso sou eu". Modelos: "Se você é 7, você provavelmente…", "Ninguém te conta que…", "O erro mais comum de quem…".
2. Um MECANISMO: por que esse padrão acontece (a lógica por trás, não só a descrição).
3. Um exemplo concreto, de vida real (trabalho, relação, dinheiro, rotina), sem nomes de pessoas.
4. Uma virada que contradiz o senso comum sobre o tema.
5. Uma prática de 1 frase pra fazer hoje, simples e possível.
6. A chamada final é fixa e entra sozinha (uma frase do tema + "Comenta MAPA que a gente te manda o link"): não escreva chamada, "link na bio" nem "Comenta MAPA".

PROIBIDO
- Promessa de cura, de dinheiro ou de resultado ("vai atrair", "garante", "cura", "enriquece").
- Diagnóstico ou conselho de saúde, física ou mental. Nada de "isso é ansiedade/depressão/TDAH".
- Fatalismo: "você nunca vai…", "está destinada a…", "não tem jeito". Também determinismo: o número, o signo, o ano ou a cor nunca "define" nem "determina" nada ("o seu número define você", "o Ano Pessoal determina o seu ano"). Diga o que o símbolo descreve ou mostra.
- Afirmação mística absoluta, como se fosse um fato garantido: "não é coincidência", "você atrai [X] o tempo todo", "estava escrito". Fale da leitura simbólica como leitura simbólica, nunca como causa certa de um efeito.
- Afirmação científica falsa ou exagerada ("comprovado pela física quântica", "a ciência prova que o pensamento cria a realidade").
- ${REGRA_SISTEMAS_MODERNOS}
- Quando falar de neurociência, psicologia ou de um pensador: separe com clareza o que a pesquisa sustenta do que é crença, tradição ou linguagem simbólica. Use SÓ o que estiver nos dados sobre ciência; não cite estudo, autor ou número que não esteja nos dados.
- Citação: só a que vier nos dados, palavra por palavra, com o autor. Nunca invente nem "melhore" uma citação. Sem citação nos dados = sem citação no post.
- Nunca dizer ou sugerir que um pensador, autor ou cientista recomenda o site.
- Emojis.

VOCABULÁRIO DA MARCA
- "Mapa" = o resultado GRÁTIS do site. "Manual do seu Mapa" = o produto PAGO.
- Proibido como nome de produto: "diagnóstico completo", "análise completa", "mapa completo".
- A chamada final é fixa e entra sozinha no fim da legenda e na última tela: não escreva nenhuma.`;

export const CHECKLIST_REVISAO = `Revise o post contra o guia. Reprove se QUALQUER item falhar:
1. Genérico: alguma frase serviria pra qualquer número/signo/tema? (efeito Barnum)
2. Clareza: a 1ª tela (o título da capa) se entende sozinha, por alguém que não viu mais nada do post? Ela diz do que ou de quem está falando (o número, o signo, ou os dois signos quando for um par)? Tem jargão técnico sem explicar (ex.: "eixo", "modalidade", "cardinal", "fixo", "mutável") ou alguma afirmação mística absoluta ("não é coincidência", "você atrai", "você veio pra", "quanto mais longe você está…, mais…")? Reescreva a capa se qualquer uma dessas falhar.
3. Promessa de cura, dinheiro ou resultado, ou conselho de saúde.
4. Fatalismo, determinismo ("define", "determina") ou hedge ("talvez", "pode ser que", "nunca vai").
5. Erro de dado: número, signo, nota, data, Lua, Kin, autor ou citação diferente dos DADOS, ou algo inventado que não está nos DADOS (estudo, porcentagem, citação, nome). Na Lua: a fase citada (na legenda e em cada tela) bate com o dia exato a que ela se refere, inclusive quando o post fala de uma semana inteira?
6. Ciência: afirmou como comprovado algo que os DADOS tratam como crença ou simbólico.
7. Contraste por negação: alguma frase no formato "não é X, é Y" (ou "não por X, mas porque Y", "Não é X. É Y.", "X não é Y, é Z")? Reescreva pra afirmar direto o que é.
8. Gênero: algum adjetivo com gênero marcado sobre a pessoa ("você está esgotada/esgotado", "rápida/rápido", "certa/certo", "quem foi rejeitada/rejeitado", "azarada/azarado")? Reescreva sem o adjetivo.
9. Travessão (—) em algum texto? Troque por dois-pontos ou ponto.
10. Faltou alguma parte da estrutura (gancho de identificação, mecanismo, exemplo concreto, virada, prática de 1 frase).
11. Vocabulário da marca errado ou emoji.
12. Texto grande demais pra tela (título > 80 caracteres, texto > 300).`;

// ── Reels narrado (até 20s, lib/reelsRoteiro.js) ───────────────────────
// Vai no system prompt da geração do roteiro, junto com o GUIA_EDITORIAL.
// dez/2026 (revisão dos posts): no máximo 20s, a 1ª frase falada é a capa do
// Reels (cover_url) e nunca abre com previsão ("Hoje alguém vai…").
export const GUIA_REELS = `ESTE TEXTO É FALADO (um Reels narrado de NO MÁXIMO 20 segundos). O objetivo não é explicar o tema: é mudar como a pessoa enxerga a própria situação, usando o tema como lente. Escreva pra ouvir, não pra ler: cada frase tem que ser entendida numa escuta só, sem precisar reler ou pausar o vídeo.
- Frases curtas, ordem direta, sem parênteses, sem siglas, sem símbolos (nada de ×, %, /, aspas, hashtags). Números como se fala.
- Comparações e imagens só com coisas concretas do dia a dia que qualquer pessoa reconhece na hora (maré, panela no fogo, porta trancada, volante de carro). PROIBIDA uma comparação que exige conhecer outro sistema pra entender (ex. errado: "trava igual Áries evita freio" — quem não sabe astrologia não entende na hora).
- Antes de escrever, defina a ideia central numa frase contraintuitiva (algo que contradiz o que a pessoa acredita sobre o tema). Se a ideia servisse pra qualquer número ou signo, ela está fraca: reescreva.
- O ouvinte tem que sair com algo pra fazer HOJE. Profundo e útil, não bonito e vago. Cada palavra conta: são 20 segundos.

ESTRUTURA (formato fixo, o assunto vem dos DADOS do tema):
a) GANCHO CONTRAINTUITIVO (0 a 3s): a 1ª frase falada é TAMBÉM a capa do Reels (aparece escrita na miniatura e na 1ª linha da legenda). Diz o assunto logo de cara (o número, "Se você é 7…", ou o signo, "Quem tem Gêmeos no mapa…") E afirma o oposto do senso comum sobre ele, não só identifica. Até 11 palavras. Ex.: "Ano 7 pede desacelerar, não correr mais rápido." NUNCA no molde "não é X, é Y" (o detector de contraste por negação proíbe; use a forma direta: "X pede Y" em vez de "X não é pra Z, é pra Y").
   PROIBIDO abrir com previsão: "Hoje alguém vai…", "Hoje você vai…", "algo vai acontecer", "uma notícia vai chegar". Numerologia e astrologia descrevem um padrão, não adivinham o que vai acontecer no dia. Proibido também pergunta, "você sabia", "já parou pra pensar".
b) A REDEFINIÇÃO (a virada, comprimida numa frase): mostre que o que parece um problema é outra coisa, com uma IMAGEM CONCRETA do dia a dia (maré baixa, panela no fogo, porta trancada) — não um mecanismo explicado, uma imagem que a pessoa visualiza na hora, sem precisar de contexto nenhum. NUNCA no molde "não é X, é Y" (mesmo detector do gancho): escreva "o que parece X é Y". Ex.: "O que parece estagnação é maré baixa: o fundo aparece." Cruzar com outro sistema que a pessoa já tem no mapa (numerologia, astrologia, astrologia chinesa, anjo, Kin) é OPCIONAL, NUNCA obrigatório. Só cruze quando tiver algo CONCRETO a dizer sobre o que aquele sistema mostra ("o Kin de hoje é regido por X, que também pede pausa"). PROIBIDO "confirma"/"diz o mesmo" sem conteúdo: "o Kin confirma essa profundidade" ou "a astrologia chinesa confirma o mesmo peso" não dizem nada — ou você diz o que aparece, ou não cita o sistema. Deixe claro o que é leitura simbólica ("na numerologia…", "simbolicamente…"), nunca fato garantido.
c) A PRÁTICA: OBRIGATORIAMENTE "Quando [gatilho que vai acontecer hoje], [ação]." Gatilho claro e ação concreta que leva menos de 2 minutos, e que RESOLVE o que a redefinição nomeou, na mesma direção dela — nunca o oposto nem algo desconectado. Ex.: se a redefinição diz que Touro trava por medo de decidir de novo, a prática ajuda a destravar a decisão ("permite mudar de ideia sem se sentir fraco"), não a ir mais devagar.
d) O FECHAMENTO é fixo e entra sozinho no fim (já vem pronto nos DADOS); não escreva outro.`;

// Gancho do Reels em Remotion (dez/2026, aprovado na Fase 1 do motor novo):
// abre pelo COMPORTAMENTO e só revela o número/signo na 2ª frase. Ainda NÃO
// entra no GUIA_REELS (o narrado de hoje usa o gancho como capa e exige o
// número na 1ª frase, ganchoNomeiaAssunto). Entra no prompt do roteiro do
// Remotion na Fase 2, junto com ganchoPorComportamento (lib/reelsRoteiro.js).
export const GUIA_GANCHO_COMPORTAMENTO = `GANCHO (regra do vídeo novo):
- A 1ª frase descreve um COMPORTAMENTO concreto e reconhecível, falado direto pra pessoa ("Você lê a mensagem e só responde no dia seguinte?"). Pode ser pergunta. NÃO diz o número nem o signo.
- A 2ª frase revela o assunto: o número ou o signo dito com todas as letras ("Isso tem cara de número de vida 7.").
- O comportamento tem que ser típico daquele número ou signo (não serve pra qualquer um) e cotidiano (mensagem, grupo, trabalho, casa), nunca previsão.
- A última frase retoma o gancho com outras palavras, pra o vídeo emendar em loop.`;

// Roteiro do Reels em Remotion (Fase 2, dez/2026). Vale SÓ pro vídeo novo
// (SOCIAL_REELS_REMOTION): substitui o GUIA_REELS e a chamada fixa do
// GUIA_EDITORIAL nesse formato. Validado por lib/reelsRemotion.js.
export const GUIA_REMOTION = `ESTE TEXTO É FALADO num vídeo vertical de 12 a 20 segundos (Reels e TikTok). A meta é a pessoa pensar "nossa, sou eu" ou "preciso mandar pra alguém". Escreva pra ouvir: frases curtas, ordem direta, jeito de conversa.

REGRAS DO ROTEIRO:
1. GANCHO = a 1ª frase, com no máximo 7 palavras. É um COMPORTAMENTO concreto e reconhecível, falado direto pra pessoa, que só quem é daquele número ou signo faz ("Você visualiza e responde só amanhã?"). Pode ser pergunta. A 1ª frase NÃO diz o número nem o signo.
2. A 2ª frase revela o assunto com todas as letras ("Isso tem cara de número de vida 7.").
3. Uma ideia só por vídeo. A narração inteira tem de 35 a 55 palavras (uns 15 a 20 segundos).
4. Específico, nunca genérico. PROIBIDO: "energia do dia", "momento de reflexão", "tende a", "pode", "potencial", e qualquer frase que serviria pra qualquer número ou signo.
5. Linguagem fácil. PROIBIDO nota ou pontuação sem explicação ("nota 81 de 94"). Termo técnico só com explicação em meia frase.
6. Tom levemente provocador e bem-humorado, sem ofender e sem rir de ninguém.
7. A ÚLTIMA frase é o pedido de ação do dia (vem nos DADOS). Nada de "link na bio", "link no perfil" nem "Comenta MAPA": o link entra sozinho quando for a vez.
8. Leitura simbólica, nunca fato garantido: nada de promessa, previsão, saúde ou "define você".
9. Linguagem neutra de gênero em TODA a narração, no texto de tela e nas legendas: nada de "dele", "dela", "deles", "delas" nem "ele"/"ela" se referindo ao número, ao signo ou à pessoa; nenhum adjetivo com gênero ("sozinho", "cansada", "sobrecarregado", "preso", "perdida") e nada de "si mesmo", "consigo mesmo", "você mesma". Troque por verbo ou expressão neutra: "por conta própria" (não "sozinho"), "no limite" (não "sobrecarregada"), "cobrar tudo de si" (não "dureza consigo mesmo"), "dessa pessoa", "de quem é 7", "o 7", "você" ("perde a melhor versão dessa pessoa", nunca "perde a melhor versão dele").
10. Português falado de verdade, na ordem natural: "mas nunca pede ajuda?", nunca "mas pede ajuda nunca?". Leia cada frase em voz alta: se ninguém falaria assim numa conversa, reescreva. Sem erro de concordância nem de regência.
11. Série "Ano Pessoal 2027" (quando o ASSUNTO for um Ano Pessoal): o vídeo é pra todo mundo fazer a conta. Ordem: gancho que convida todos ("Faz essa conta antes de 2027 começar."), a conta ("Soma o dia e o mês do seu aniversário com 2027."; nunca soletre 2, 0, 2, 7 na fala: a tela anima a conta detalhada), "Deu N?", uma coisa concreta pra fazer em 2027 e uma pra evitar ("Evita …"), tiradas do tema do ano nos DADOS (nada abstrato tipo "parado incomoda"), e o fechamento fixo da série que vem no pedido. Fale do que o ano pede, nunca do que "vai acontecer" (sem previsão).

CENAS: exatamente 1 cena por frase da narração, na mesma ordem.
- "visual": a ilustração da frase, uma destas: mensagem (balão de mensagem visualizada), lua (noite, dia seguinte, demora), estrela (o número ou o signo aparecendo), pensamento (pensar demais, dúvida), grupo (pessoas, grupo, família), volta (resolver, voltar, concluir), silencio (silêncio, pausa, desligar), aviao (mandar, compartilhar).
- "texto_tela": a palavra gigante da tela, no máximo 10 letras, SÓ em até 3 cenas: a 1ª (a palavra que resume o gancho, nunca o número), a 2ª (o número, ou o nome do signo) e a da virada. Nas outras cenas, "" (vazio): o desenho faz o papel visual.

LEGENDAS:
- "legenda_instagram": 2 a 3 linhas curtas que explicam o conceito do vídeo de um jeito simples; a última pede pra salvar ou pra mandar pra alguém ("Manda pra alguém que some do grupo."). Sem hashtags (vão no campo próprio) e sem "link na bio".
- "legenda_tiktok": 1 frase curta que termina com uma pergunta direta pra pessoa, sobre o MESMO comportamento da fala, que alguém responderia nos comentários ("Você também pede ajuda só quando já não aguenta mais?"). Precisa fazer sentido sozinha: nada de "ou só eu?" (a pergunta fala com "você", não com "eu").
- Hashtags: não escreva; entram sozinhas, as do tema.`;

export const CHECKLIST_REVISAO_REMOTION = `Revise o roteiro do vídeo contra as regras. Reprove se QUALQUER item falhar:
1. O gancho (1ª frase) tem mais de 7 palavras, já diz o número ou o signo, ou é um comportamento genérico que serviria pra qualquer um.
2. A 2ª frase não revela o assunto com todas as letras.
3. Mais de uma ideia no vídeo, ou alguma frase genérica ("energia do dia", "tende a", "pode", "potencial").
4. Alguma frase precisa de releitura (termo técnico sem explicar, nota sem explicar, frase comprida).
5. O tom ficou neutro demais (ninguém pensaria "sou eu") ou ofensivo.
6. A última frase não é o pedido de ação do dia.
7. As cenas não batem 1 por frase, usam visual fora da lista, ou têm texto_tela em mais de 3 cenas.
8. Promessa, previsão, saúde, determinismo ("define"), gênero marcado em qualquer lugar, inclusive no texto de tela ("sozinho", "cansada", "preso", "si mesmo", "dele", "dela", "ele"/"ela" pro número ou pra pessoa), travessão ou o molde "não é X, é Y".
9. Alguma frase soa como ninguém fala (ordem invertida tipo "pede ajuda nunca", erro de concordância ou de regência) ou a legenda do TikTok não faz sentido sozinha / não fala do mesmo comportamento da fala.
10. Na série Ano Pessoal 2027: o gancho não convida todo mundo a fazer a conta, a narração não diz a conta, falta o "Deu N?", o que fazer e o que evitar não são ações concretas, ou fala do ano como previsão ("vai acontecer", "vai chegar").`;

export const CHECKLIST_REVISAO_REELS = `Revise o roteiro falado contra o guia. Reprove se QUALQUER item falhar:
1. Genérico: alguma frase serviria pra qualquer dia, número ou signo? (efeito Barnum) A ideia central é mesmo contraintuitiva, ou é só uma descrição?
2. O GANCHO ESCOLHIDO não diz o assunto (o número ou o signo dos DADOS), não contradiz o senso comum (é só identificação, sem virada nenhuma), é pergunta, ou abre com previsão ("Hoje alguém vai…", "Hoje você vai…", "algo vai acontecer"). Ele vira a capa do Reels: tem que se entender sozinho, sem mais nenhum contexto.
3. A PRÁTICA não tem gatilho claro ("Quando…") + ação concreta de menos de 2 minutos, ou a ação vai na direção ERRADA da redefinição (resolve o oposto do que ela nomeou) ou não tem relação nenhuma com ela.
4. A redefinição não tem uma imagem concreta do dia a dia (é um mecanismo explicado, não uma imagem, ou a comparação exige conhecer outro sistema pra entender, tipo comparar com outro signo), usa jargão técnico sem explicar (ex.: "eixo", "modalidade", "cardinal", "fixo", "mutável") ou afirma algo como "não é coincidência"/"você atrai"/"você veio pra"/"quanto mais longe você está…, mais…" em vez de leitura simbólica.
5. Cruzou outro sistema (numerologia, astrologia, astrologia chinesa, anjo, Kin) só pra dizer que ele "confirma" ou "diz o mesmo", sem dizer O QUE esse sistema mostra de concreto. Cruzar é opcional: sem algo concreto pra dizer, não cite o sistema.
6. O gancho e a redefinição dizem a MESMA coisa com outras palavras? A redefinição tem que acrescentar uma imagem ou um sentido que o gancho ainda não tinha dado, não só reformular a mesma ideia.
7. Alguma expressão se repete mais de uma vez no roteiro inteiro (gancho + redefinição + prática), tipo "de novo" usado duas vezes? Reescreva pra não repetir a mesma palavra ou frase feita.
8. Alguma frase precisaria de releitura pra ser entendida (jargão sem explicar, frase comprida demais, ordem confusa)? Lembre que é falado uma vez só, sem pausar.
9. Promessa de cura, dinheiro ou resultado; conselho de saúde; fatalismo ou determinismo ("define", "determina"); hedge ("talvez", "pode ser que").
10. Erro de dado: número, signo, Lua, Kin, anjo, autor ou citação diferente dos DADOS, ou algo inventado (estudo, porcentagem, citação, nome, sistema cruzado que não bate com o que a pessoa tem no mapa).
11. Contraste por negação ("não é X, é Y" e variações, mesmo na redefinição: use "o que parece X é Y" em vez disso), adjetivo com gênero marcado sobre a pessoa (rápida/rápido, esgotada/esgotado, certa/certo, rejeitada/rejeitado, azarada/azarado) ou travessão (troque por dois-pontos ou ponto).
12. Faltou parte da estrutura (gancho, redefinição, prática) ou o total ficou fora da faixa de palavras (contando o fechamento): passou disso, o vídeo passa de 20 segundos.
13. Texto que não soa natural falado (símbolos, siglas, parênteses, frase longa demais) ou emoji.
Escolha também o gancho MAIS ESPECÍFICO dos 3 (o que só faz sentido com estes dados).`;

// ── Mente e ciência (quarta) ────────────────────────────────────────────────
// Cada item: o mecanismo, o que a pesquisa sustenta (com o tamanho certo da
// evidência), o símbolo que conecta com o site, e um texto de reserva pronto
// (gancho → mecanismo → exemplo → virada → prática).
export const MECANISMOS = [
  {
    id: 'confirmacao', nome: 'Viés de confirmação', simbolo: 'o seu signo',
    ciencia: 'Bem estabelecido na psicologia: a mente procura, nota e lembra mais o que confirma o que já acredita.',
    gancho: 'Ninguém te conta que a história que você conta sobre você mesma escolhe o que você enxerga.',
    mecanismo: 'O viés de confirmação faz a mente notar e lembrar mais o que confirma a crença que você já tem. O resto passa batido.',
    exemplo: 'Quem acha que não tem sorte no amor lembra de cada fora e esquece quem demonstrou interesse e foi ignorado.',
    virada: 'Por isso um mapa não serve pra te rotular: serve pra escolher, de propósito, o que você vai observar.',
    pratica: 'Hoje, anote 3 fatos que contradizem a frase que você mais repete sobre você.',
  },
  {
    id: 'profecia', nome: 'Profecia autorrealizável', simbolo: 'a Lua (expectativa)',
    ciencia: 'Conceito clássico da sociologia (Merton): a expectativa muda o comportamento, que muda o resultado. O tamanho do efeito varia bastante entre estudos.',
    gancho: 'O erro mais comum de quem espera rejeição é agir como se a rejeição já tivesse acontecido.',
    mecanismo: 'Expectativa muda comportamento: quem espera ser deixado de lado fala menos, sorri menos, se expõe menos. E aí é deixado de lado de verdade.',
    exemplo: 'Você entra na reunião com certeza de que sua ideia vai ser cortada, apresenta pela metade, e ela é cortada.',
    virada: 'A previsão não adivinhou o futuro. Ela fabricou o futuro.',
    pratica: 'Antes do próximo encontro importante, escreva o que você faria se tivesse certeza de que vai dar certo, e faça só isso.',
  },
  {
    id: 'barnum', nome: 'Efeito Barnum', simbolo: 'o horóscopo genérico',
    ciencia: 'Bem documentado (Forer, 1949): as pessoas aceitam descrições vagas como se fossem feitas sob medida pra elas.',
    gancho: 'Se um horóscopo "acertou em cheio" sobre você, desconfie dele.',
    mecanismo: 'O efeito Barnum: frases vagas ("você é forte, mas às vezes inseguro") servem pra quase todo mundo, e a mente sente como pessoais.',
    exemplo: 'Leia "você tem um potencial que ainda não usou" e tente achar alguém pra quem isso não vale.',
    virada: 'Leitura simbólica boa é específica: ela arrisca dizer algo que poderia estar errado sobre você.',
    pratica: 'Hoje, diante de qualquer conselho sobre você, pergunte: isso valeria pra qualquer pessoa?',
  },
  {
    id: 'habito', nome: 'Loop do hábito', simbolo: 'o número 4 (estrutura)',
    ciencia: 'Pesquisas sobre hábitos (Wendy Wood e outros) estimam que uma parte grande das ações do dia é feita no automático, disparada por contexto. O modelo gatilho-rotina-recompensa é uma simplificação útil.',
    gancho: 'Se você "não tem força de vontade", você provavelmente está brigando com o gatilho errado.',
    mecanismo: 'Hábito é contexto + rotina + recompensa. O gatilho (lugar, hora, emoção) dispara a ação antes de você decidir.',
    exemplo: 'O celular na mesa de cabeceira decide mais o seu início de dia do que qualquer meta de ano novo.',
    virada: 'Mudar o ambiente rende mais do que tentar ser mais disciplinada.',
    pratica: 'Hoje, mude de lugar uma coisa que dispara um hábito que você quer largar.',
  },
  {
    id: 'respiracao', nome: 'Sistema nervoso e respiração', simbolo: 'a Lua (emoção)',
    ciencia: 'A respiração lenta, com expiração mais longa, está associada a mais atividade parassimpática (o modo de descanso). Os efeitos são reais, mas moderados, e não substituem tratamento.',
    gancho: 'Ninguém te conta que você não consegue pensar com clareza com o corpo em modo de alerta.',
    mecanismo: 'Em alerta, o sistema nervoso prioriza reagir, não refletir. A respiração é um dos poucos controles desse sistema que estão na sua mão.',
    exemplo: 'A resposta atravessada na mensagem do trabalho sai em 10 segundos de alerta, não de quem você é.',
    virada: 'Muitas vezes, o que pesa é o estado do corpo em que você está pensando.',
    pratica: 'Antes de responder algo que te irritou hoje, faça 5 respirações com a expiração mais longa que a inspiração.',
  },
  {
    id: 'nomear', nome: 'Nomear a emoção', simbolo: 'a Lua em signos de Água',
    ciencia: 'Estudos de laboratório (Lieberman e colegas, 2007) mostram que pôr a emoção em palavras reduz a reatividade emocional no momento. É um efeito de curto prazo, medido em laboratório.',
    gancho: 'Se você sente tudo muito forte, você provavelmente está sentindo sem nomear.',
    mecanismo: 'Pôr a emoção em palavras ("isso é frustração", "isso é medo de ficar de fora") diminui a intensidade da reação na hora.',
    exemplo: 'O aperto no peito vira "estou com ciúme porque não fui chamada". E o aperto diminui.',
    virada: 'Dar o nome exato ao que você sente acalma mais do que tentar ignorar.',
    pratica: 'Hoje, quando uma emoção forte vier, diga baixinho o nome exato dela, em uma palavra.',
  },
  {
    id: 'intencao', nome: 'Intenção "se… então"', simbolo: 'o seu Ano Pessoal (planos)',
    ciencia: 'Uma das técnicas mais testadas da psicologia (Gollwitzer): planos no formato "se X acontecer, então eu faço Y" aumentam bastante a chance de cumprir o que se quer.',
    gancho: 'O erro mais comum de quem tem muitos planos é não decidir QUANDO vai fazer.',
    mecanismo: 'Intenção vaga ("vou meditar") compete com tudo. Intenção amarrada a um gatilho ("depois do café, sento 5 minutos") roda quase sozinha.',
    exemplo: '"Vou guardar dinheiro" não acontece. "Se o salário cair, transfiro 10% no mesmo dia" acontece.',
    virada: 'Motivação é a parte menos importante do plano.',
    pratica: 'Hoje, reescreva uma meta no formato: "Se [momento], então eu [ação]".',
  },
  {
    id: 'plasticidade', nome: 'Neuroplasticidade', simbolo: 'a onda de 13 dias do Kin',
    ciencia: 'O cérebro muda com a prática repetida (neuroplasticidade): isso é bem estabelecido. O que não é comprovado: que pensar sozinho muda o corpo ou o DNA, como prometem alguns autores.',
    gancho: 'Ninguém te conta que "eu sou assim" é, em boa parte, "eu pratiquei muito ser assim".',
    mecanismo: 'Caminhos que você repete ficam mais fáceis de repetir. Cada vez que você reage igual, o mesmo caminho fica mais rápido.',
    exemplo: 'Quem pede desculpa por tudo não nasceu assim: treinou por anos, todos os dias.',
    virada: 'A boa notícia é a mesma: o que foi treinado pode ser treinado de outro jeito, com repetição, não com um insight.',
    pratica: 'Escolha uma reação pequena pra treinar diferente nos próximos 13 dias, e comece hoje.',
  },
  {
    id: 'atencao', nome: 'Atenção seletiva', simbolo: 'a manifestação',
    ciencia: 'Atenção seletiva é bem estabelecida: o cérebro filtra a maior parte do que vê e prioriza o que é relevante pra você. A versão popular de que um "sistema" do cérebro atrai o que você deseja é uma simplificação sem base.',
    gancho: 'Se você decidiu comprar um carro vermelho, você provavelmente começou a ver carro vermelho em todo lugar.',
    mecanismo: 'O cérebro filtra quase tudo o que vê. Quando algo fica importante pra você, ele passa a deixar isso entrar.',
    exemplo: 'Os carros vermelhos sempre estiveram lá. O que mudou foi o que você estava procurando.',
    virada: 'Clareza de intenção não atrai coisas magicamente: faz você notar oportunidades que já estavam na sua frente.',
    pratica: 'Hoje, escreva em uma frase o que você quer encontrar, e repare no que aparece até a noite.',
  },
  {
    id: 'negatividade', nome: 'Viés de negatividade', simbolo: 'Saturno e a sombra',
    ciencia: 'Bem documentado: informações e experiências negativas pesam mais na mente do que positivas de mesma intensidade.',
    gancho: 'Ninguém te conta que uma crítica pesa mais que dez elogios por um motivo antigo.',
    mecanismo: 'O viés de negatividade: a mente dá mais peso ao que ameaça do que ao que agrada. Foi útil pra sobreviver, não pra ser feliz.',
    exemplo: 'O dia teve 9 coisas boas e 1 comentário atravessado. Adivinha o que você vai contar no jantar.',
    virada: 'Lembrar do bom corrige uma balança que já vem torta.',
    pratica: 'Hoje à noite, anote uma coisa boa do dia e o que você fez pra ela acontecer.',
  },
  {
    id: 'autocompaixao', nome: 'Autocompaixão', simbolo: 'o número 6 (cuidado)',
    ciencia: 'Estudos de psicologia (Kristin Neff, Breines e Chen, 2012) associam tratar o próprio erro com gentileza a mais motivação pra melhorar, e não a menos.',
    gancho: 'Se você é dura com você mesma "pra não se acomodar", isso provavelmente está te travando.',
    mecanismo: 'Autocrítica pesada ativa vergonha, e vergonha faz a gente esconder o erro em vez de corrigir.',
    exemplo: 'Errou no orçamento do mês e passou a evitar olhar o extrato. A bronca não consertou nada.',
    virada: 'Gentileza com o erro é o que deixa você olhar pra ele de frente.',
    pratica: 'Hoje, fale do seu último erro como falaria com uma amiga que errou a mesma coisa.',
  },
  {
    id: 'distancia', nome: 'Falar consigo na 3ª pessoa', simbolo: 'Mercúrio (a mente que conversa)',
    ciencia: 'Estudos de Ethan Kross mostram que falar consigo mesma pelo próprio nome, em vez de "eu", ajuda a pensar com mais distância em situações de estresse.',
    gancho: 'O erro mais comum de quem rumina é conversar consigo na 1ª pessoa.',
    mecanismo: 'Usar o próprio nome ("Ana, o que você vai fazer?") cria distância, e com distância a gente aconselha melhor, como faria com outra pessoa.',
    exemplo: '"Eu não aguento mais" trava. "Ana, qual é o próximo passo?" mexe.',
    virada: 'Sair um pouco da própria cabeça deixa você se ajudar como ajudaria alguém querido.',
    pratica: 'Hoje, na próxima preocupação, pergunte a você mesma pelo seu nome qual é o próximo passo.',
  },
  {
    id: 'luz', nome: 'Luz da manhã e ritmo do corpo', simbolo: 'o Sol',
    ciencia: 'A exposição à luz natural de manhã ajuda a alinhar o relógio biológico (ritmo circadiano), que regula sono e energia. Efeito bem estabelecido.',
    gancho: 'Ninguém te conta que a sua noite começa às 8 da manhã.',
    mecanismo: 'A luz da manhã acerta o relógio interno do corpo, que decide a que horas você vai sentir sono à noite.',
    exemplo: 'Dia inteiro em ambiente fechado e tela até tarde: o corpo não sabe que horas são, e o sono atrasa.',
    virada: 'Às vezes o que parece falta de disciplina pra dormir é falta de Sol pra acordar.',
    pratica: 'Amanhã, fique 10 minutos na luz do dia antes de olhar o celular.',
  },
  {
    id: 'yerkes', nome: 'Pressão na medida certa', simbolo: 'Marte (impulso)',
    ciencia: 'A relação clássica de Yerkes-Dodson: um pouco de ativação melhora o desempenho, ativação demais piora. É um modelo simplificado, mas útil.',
    gancho: 'Se você só funciona "no desespero", você provavelmente está pagando caro por isso.',
    mecanismo: 'Um pouco de pressão foca. Pressão demais estreita a atenção e faz errar no que você sabe fazer.',
    exemplo: 'Deixar o projeto pra véspera funciona até o dia em que o arquivo não abre.',
    virada: 'Você não precisa de mais pressão. Precisa de prazos menores e mais cedo.',
    pratica: 'Hoje, crie um prazo falso pra amanhã em algo que vence na semana que vem.',
  },
  {
    id: 'exposicao', nome: 'Efeito de mera exposição', simbolo: 'Vênus (o que atrai)',
    ciencia: 'Bem documentado (Zajonc): a gente tende a gostar mais do que é familiar, só por ver com frequência.',
    gancho: 'Ninguém te conta que o "tipo" que você atrai às vezes é só o tipo que te é familiar.',
    mecanismo: 'A mente confunde familiar com seguro. O que você conhece desde cedo parece "certo", mesmo quando não faz bem.',
    exemplo: 'Quem cresceu tendo que conquistar atenção sente química justamente por quem dá atenção pela metade.',
    virada: 'Química forte nem sempre é sinal de combinar. Às vezes é sinal de repetir.',
    pratica: 'Hoje, liste 3 traços das pessoas que mais te atraíram e veja quais você já conhecia de casa.',
  },
  {
    id: 'identidade', nome: 'Identidade e hábito', simbolo: 'o seu número de vida',
    ciencia: 'Há estudos sugerindo que se ver como "alguém que faz X" ajuda a manter o comportamento, mas os resultados são mistos e alguns não se repetiram. Vale como ferramenta, não como lei.',
    gancho: 'O erro mais comum de quem quer mudar é mirar no resultado e não em quem vai fazer.',
    mecanismo: '"Quero correr 5 km" é uma meta. "Sou alguém que se mexe todo dia" é uma identidade, e cada ação pequena vira um voto nela.',
    exemplo: 'Dois minutos de caminhada não mudam o corpo. Mudam a história que você conta sobre você.',
    virada: 'A ação pequena já vale como prova.',
    pratica: 'Hoje, faça a versão de 2 minutos de quem você quer ser.',
  },
];

// ── Pensadores (sexta) ─────────────────────────────────────────────────────
// Ideia central em linguagem simples + como aplicar + o cuidado (o que é crença
// e o que a pesquisa sustenta). Citação só quando temos fonte; tradução livre.
// Nada aqui sugere que algum autor recomenda o site.
export const PENSADORES = [
  {
    id: 'jung-sombra', autor: 'Carl Jung', ideia: 'A sombra',
    gancho: 'O que te irrita demais no outro aponta uma parte sua.', ganchoDestaque: 'uma parte sua',
    resumo: 'Partes de você que você rejeita não somem: ficam fora da consciência e aparecem projetadas nos outros, no que te irrita demais.',
    aplicar: 'Quando alguém te irritar de um jeito desproporcional, pergunte que parte disso você não se permite.',
    cuidado: 'Conceito da psicologia analítica: uma lente simbólica pra se observar, não um fato medido em laboratório.',
    citacao: { texto: 'Quem olha para fora, sonha; quem olha para dentro, desperta.', fonte: 'Carl Jung, carta de 1916 (tradução livre)' },
  },
  {
    id: 'jung-sincronicidade', autor: 'Carl Jung', ideia: 'Sincronicidade',
    gancho: 'Quando duas coisas sem ligação nenhuma acontecem juntas, alguma parte sua liga os pontos.', ganchoDestaque: 'liga os pontos',
    resumo: 'Coincidências que parecem ter sentido: dois acontecimentos sem causa comum que você liga pelo significado.',
    aplicar: 'Anote as coincidências da semana e pergunte o que elas apontam em você, não fora.',
    cuidado: 'Ideia simbólica de Jung. A ciência explica muitas coincidências por acaso e atenção seletiva; o valor está na pergunta que ela provoca.',
  },
  {
    id: 'neville-fim', autor: 'Neville Goddard', ideia: 'Viver no fim',
    gancho: 'Imaginar o resultado pronto muda como você se sente agora.', ganchoDestaque: 'muda como você se sente',
    resumo: 'Imaginar, com sensação, a cena do desejo já realizado, como se fosse agora.',
    aplicar: 'Imagine por 1 minuto a cena do objetivo cumprido e, em seguida, anote o primeiro passo concreto pra chegar nela.',
    cuidado: 'É uma crença espiritual. O que a psicologia sustenta: ensaiar mentalmente ajuda; só fantasiar o resultado, sem plano, pode diminuir o esforço (pesquisas de Gabriele Oettingen).',
    citacao: { texto: 'O sentimento é o segredo.', fonte: 'Neville Goddard, título do livro de 1944 (tradução livre)' },
  },
  {
    id: 'neville-revisao', autor: 'Neville Goddard', ideia: 'A revisão',
    gancho: 'Reviver uma cena do dia de outro jeito treina a resposta de amanhã.', ganchoDestaque: 'resposta de amanhã',
    resumo: 'À noite, rever uma cena do dia que deu errado e reimaginar como você gostaria de ter agido.',
    aplicar: 'Antes de dormir, escolha uma cena do dia e ensaie mentalmente a resposta que você queria ter dado.',
    cuidado: 'Neville via a revisão como forma de mudar a realidade, o que é crença. O ensaio mental como preparo pra próxima vez tem apoio na psicologia do esporte.',
  },
  {
    id: 'dispenza-habito', autor: 'Joe Dispenza', ideia: 'O hábito de ser você mesma',
    gancho: 'Boa parte do seu jeito de ser é só repetição até virar automático.', ganchoDestaque: 'virar automático',
    resumo: 'A personalidade é, em parte, um conjunto de pensamentos, emoções e ações repetidos todos os dias até ficarem automáticos.',
    aplicar: 'Repare numa reação que você tem todo dia e faça, hoje, uma pequena versão diferente dela.',
    cuidado: 'Que hábitos e reações são treináveis é bem sustentado. Afirmações dele de que o pensamento, sozinho, muda o corpo, com base em termos da física moderna, não têm sustentação científica.',
  },
  {
    id: 'dispenza-pausa', autor: 'Joe Dispenza', ideia: 'Observar antes de reagir',
    gancho: 'Perceber o pensamento antes de reagir já muda a resposta.', ganchoDestaque: 'já muda a resposta',
    resumo: 'Meditar treina perceber o pensamento antes de ser levada por ele, e isso abre espaço pra escolher outra resposta.',
    aplicar: 'Sente 5 minutos hoje e só conte quantas vezes a mente fugiu. Perceber já é o treino.',
    cuidado: 'Meditação tem efeitos moderados e documentados sobre estresse e atenção. Promessas maiores ficam no campo da crença.',
  },
  {
    id: 'watts-inseguranca', autor: 'Alan Watts', ideia: 'A sabedoria da insegurança',
    gancho: 'Buscar segurança total só aumenta a angústia: a vida muda sozinha.', ganchoDestaque: 'a vida muda sozinha',
    resumo: 'Buscar segurança total gera mais angústia, porque a vida muda o tempo todo. A saída é parar de brigar com a mudança.',
    aplicar: 'Escolha uma incerteza de hoje e, em vez de tentar controlar o resultado, decida só o próximo passo.',
    cuidado: 'Filosofia, não ciência. Conversa com terapias modernas baseadas em aceitação, que têm boa evidência.',
    citacao: { texto: 'A única maneira de entender a mudança é mergulhar nela, mover-se com ela e entrar na dança.', fonte: 'Alan Watts, A Sabedoria da Insegurança, 1951 (tradução livre)' },
  },
  {
    id: 'watts-musica', autor: 'Alan Watts', ideia: 'A vida não é uma corrida até o fim',
    gancho: 'Tratar hoje como preparação pro amanhã faz hoje nunca valer por si.', ganchoDestaque: 'nunca valer por si',
    resumo: 'A gente trata a vida como preparação pra algo que vem depois, como se a música só valesse no último acorde.',
    aplicar: 'Faça uma tarefa de hoje sem pensar no que vem depois dela, só nela.',
    cuidado: 'Ideia filosófica. O que a pesquisa sustenta é que atenção ao momento presente se associa a mais bem-estar.',
  },
  {
    id: 'murphy-repeticao', autor: 'Joseph Murphy', ideia: 'O poder do subconsciente',
    gancho: 'O que você repete com emoção antes de dormir vira automático.', ganchoDestaque: 'vira automático',
    resumo: 'O que você repete com emoção, principalmente antes de dormir, vira o modo automático da mente.',
    aplicar: 'Antes de dormir, repita uma frase sobre você que seja ao mesmo tempo boa e crível.',
    cuidado: 'Murphy promete saúde e dinheiro pelo pensamento, o que não tem base. Atenção: estudos (Wood e colegas, 2009) mostram que afirmações exageradas podem piorar o humor de quem tem autoestima baixa. Por isso: crível.',
  },
  {
    id: 'murphy-preocupacao', autor: 'Joseph Murphy', ideia: 'Preocupação é imaginação ao contrário',
    gancho: 'Preocupação é só imaginação ensaiando o que você não quer.', ganchoDestaque: 'o que você não quer',
    resumo: 'Se preocupar é usar a imaginação pra ensaiar o que você não quer.',
    aplicar: 'Na próxima preocupação, termine a cena: o que você faria se aquilo acontecesse?',
    cuidado: 'Ideia de autoajuda. Pensar no plano pro pior cenário, em vez de só ruminar, é uma técnica usada em terapia.',
  },
  {
    id: 'shinn-bumerangue', autor: 'Florence Scovel Shinn', ideia: 'O jogo do bumerangue',
    gancho: 'O que você manda pro mundo volta na mesma moeda.', ganchoDestaque: 'na mesma moeda',
    resumo: 'O que você manda pro mundo, em palavra e atitude, tende a voltar pra você.',
    aplicar: 'Hoje, faça por alguém, sem anunciar, o que você gostaria que fizessem por você.',
    cuidado: 'Crença espiritual. O que a psicologia social sustenta é a reciprocidade: gentileza tende a gerar gentileza.',
    citacao: { texto: 'O jogo da vida é um jogo de bumerangues.', fonte: 'Florence Scovel Shinn, O Jogo da Vida e Como Jogá-lo, 1925 (tradução livre)' },
  },
  {
    id: 'shinn-palavra', autor: 'Florence Scovel Shinn', ideia: 'A palavra como decreto',
    gancho: 'Falar sempre do que você teme é ensaiar o medo em voz alta.', ganchoDestaque: 'em voz alta',
    resumo: 'Falar o tempo todo do que você teme é ensaiar o medo em voz alta.',
    aplicar: 'Repare hoje em quantas vezes você descreve a sua vida pelo que dá errado, e troque uma delas.',
    cuidado: 'Crença sobre o poder das palavras. O que se sustenta: a forma como a gente se descreve influencia o próprio comportamento e humor.',
  },
  {
    id: 'hay-aprovacao', autor: 'Louise Hay', ideia: 'Se aprovar',
    gancho: 'Anos de autocrítica não mudaram nada: o teste é o contrário.', ganchoDestaque: 'o teste é o contrário',
    resumo: 'Décadas de autocrítica não fizeram você mudar. A proposta dela é testar o contrário: se aprovar.',
    aplicar: 'Hoje, diga uma frase gentil sobre você olhando no espelho, mesmo que soe estranho.',
    cuidado: 'Ela também atribuía causas emocionais a doenças, o que não tem base científica: isso não entra aqui. A autocompaixão, sim, tem boa pesquisa por trás.',
    citacao: { texto: 'Você vem se criticando há anos e não funcionou. Experimente se aprovar e veja o que acontece.', fonte: 'Louise Hay, 1984 (tradução livre)' },
  },
  {
    id: 'hay-afirmacao', autor: 'Louise Hay', ideia: 'Afirmações no presente',
    gancho: 'Falar de você no presente muda o que você pratica ser.', ganchoDestaque: 'muda o que você pratica ser',
    resumo: 'Falar de você no presente, como quem já está a caminho.',
    aplicar: 'Troque "eu preciso parar de…" por "eu estou aprendendo a…", numa frase de hoje.',
    cuidado: 'Afirmações funcionam melhor quando são críveis; frases exageradas podem ter efeito contrário (Wood e colegas, 2009).',
  },
  {
    id: 'tolle-agora', autor: 'Eckhart Tolle', ideia: 'Você não é os seus pensamentos',
    gancho: 'Existe quem pensa e quem percebe que está pensando: a distância acalma.', ganchoDestaque: 'a distância acalma',
    resumo: 'Existe quem pensa e quem percebe que está pensando. Perceber cria uma distância que acalma.',
    aplicar: 'Hoje, quando a mente acelerar, diga por dentro: "olha o pensamento".',
    cuidado: 'Linguagem espiritual. Práticas de atenção plena, que vão na mesma direção, têm efeitos moderados e documentados.',
    citacao: { texto: 'Perceba profundamente que o momento presente é tudo o que você tem.', fonte: 'Eckhart Tolle, O Poder do Agora, 1997 (tradução livre)' },
  },
  {
    id: 'tolle-dor', autor: 'Eckhart Tolle', ideia: 'O corpo de dor',
    gancho: 'Uma reação grande demais pra um fato pequeno vem de outro lugar.', ganchoDestaque: 'vem de outro lugar',
    resumo: 'Dores emocionais antigas viram um padrão que se reacende com pouca coisa, e a reação é maior que o fato.',
    aplicar: 'Na próxima reação desproporcional, repare onde ela aparece no corpo antes de responder.',
    cuidado: 'Metáfora espiritual, não conceito médico. Reconhecer padrões emocionais antigos é parte de várias abordagens de terapia.',
  },
];

// Capa dos Reels (dez/2026): frase-gancho curta por signo, SEM citar o signo
// (fica no kicker "Sombra · <Signo>", que mostra Capa não repete) — diferente
// de SIGNO_PROFUNDO (lib/manualgenerator.js), que é do Manual. Validado em
// tests/social.test.js contra as mesmas regras de marca do social.
export const GANCHO_SOMBRA = {
  'Áries': { texto: 'Pressa sem direção quase sempre vira recomeço do zero.', destaque: 'recomeço do zero' },
  'Touro': { texto: 'Se ficar como está parece mais seguro, repare no que isso já está custando.', destaque: 'já está custando' },
  'Gêmeos': { texto: 'O erro mais comum de quem tem muitas ideias é não terminar nenhuma.', destaque: 'não terminar nenhuma' },
  'Câncer': { texto: 'Se tudo ao redor pesa em cima de você, o cansaço pode não ser só seu.', destaque: 'não ser só seu' },
  'Leão': { texto: 'Ninguém te conta que esperar aplauso adia reconhecer o próprio valor.', destaque: 'próprio valor' },
  'Virgem': { texto: 'Esperar o momento perfeito pra começar vira um jeito de nunca começar.', destaque: 'nunca começar' },
  'Libra': { texto: 'Adiar uma escolha óbvia também é escolher, só que sem direção.', destaque: 'sem direção' },
  'Escorpião': { texto: 'Segurar tudo com força só parece controle.', destaque: 'só parece controle' },
  'Sagitário': { texto: 'Uma ideia grande sem repetição diária continua sendo só uma ideia.', destaque: 'repetição diária' },
  'Capricórnio': { texto: 'Carregar tudo sem ajuda pesa mais do que parece.', destaque: 'pesa mais' },
  'Aquário': { texto: 'Uma ideia à frente do seu tempo também precisa de um passo de hoje.', destaque: 'um passo de hoje' },
  'Peixes': { texto: 'Sentir tudo profundamente pede um passo concreto hoje.', destaque: 'passo concreto' },
};

// ── Relações (quinta): pares de signos ─────────────────────────────────────
const SIGNOS_ORDEM = ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'];

/** Os 78 pares (com o mesmo signo duas vezes), embaralhados de forma fixa. */
export const PARES_SIGNOS = (() => {
  const todos = [];
  for (let i = 0; i < 12; i++) for (let j = i; j < 12; j++) todos.push([SIGNOS_ORDEM[i], SIGNOS_ORDEM[j]]);
  // 29 é primo com 78: k → (k*29) % 78 percorre todos sem repetir e não deixa
  // semanas seguidas com o mesmo signo de abertura.
  return todos.map((_, k) => todos[(k * 29) % todos.length]);
})();

// ── Validação automática (depois da IA e da revisão) ───────────────────────
export const PROIBIDOS = [
  { re: /\bcur(a|ar|ou|e|am)\b/i, motivo: 'promessa de cura' },
  { re: /\bgaranti\w*|\bgarante\b/i, motivo: 'promessa de resultado' },
  { re: /\benriquec\w*|\bficar ric[ao]\b|\bmilion[aá]ri\w*/i, motivo: 'promessa de dinheiro' },
  { re: /\btalvez\b|\bpode ser que\b|\bquem sabe\b/i, motivo: 'hedge' },
  { re: /\b(nunca|jamais) (vai|vão|irá|irão|conseguir\w*)\b|\bestá destinad[ao]\b|\bnão tem jeito\b/i, motivo: 'fatalismo' },
  { re: /\bn[aã]o [ée] coincid[eê]ncia\b|\bestava escrito\b|\bvoc[eê][^.!?]{0,15}\batrai\b[^.!?]{0,30}\b(sempre|o tempo todo)\b|\bvoc[eê][^.!?]{0,15}\b(sempre|o tempo todo)\b[^.!?]{0,15}\batrai\b/i, motivo: 'afirmação mística absoluta' },
  { re: /\bf[ií]sica qu[aâ]ntica\b|\b(a ci[eê]ncia|cientificamente) (prova|provado|comprova)\w*/i, motivo: 'ciência falsa' },
  { re: /\bdiagn[oó]stico completo\b|\ban[aá]lise completa\b|\bmapa completo\b/i, motivo: 'vocabulário da marca' },
  { re: /\b(ansiedade|depress[aã]o|tdah|transtorno)\b/i, motivo: 'tema de saúde' },
  { re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u, motivo: 'emoji' },
];

/** Problemas de um texto contra a lista de proibidos. */
export function problemasDoTexto(texto) {
  const t = String(texto || '');
  return PROIBIDOS.filter((p) => p.re.test(t)).map((p) => p.motivo);
}

// Jargão técnico proibido SÓ nos posts sociais (lib/social.js, validarConteudo
// e a auditoria dos posts já publicados) — não entra no problemasDoTexto
// geral, usado em texto mais longo do site (Manual, Previsão do Ano), onde
// "eixo" e "modalidade" aparecem com contexto e explicação.
export const JARGAO_SOCIAL = [
  { re: /\beixo\b/i, motivo: 'jargão (eixo)' },
  { re: /\bmodalidade\b/i, motivo: 'jargão (modalidade)' },
  { re: /\bpatina na execu[cç][aã]o\b/i, motivo: 'jargão (patina na execução)' },
  { re: /\bcardinal\b/i, motivo: 'jargão (cardinal)' },
  { re: /\bfix[ao]s?\b/i, motivo: 'jargão (fixo/fixa)' },
  { re: /\bmut[aá]ve(?:l|is)\b/i, motivo: 'jargão (mutável)' },
];

/** Problemas de jargão técnico de um texto social (capítulo "CLAREZA" do guia). */
export function problemasDeClarezaSocial(texto) {
  const t = String(texto || '');
  return JARGAO_SOCIAL.filter((p) => p.re.test(t)).map((p) => p.motivo);
}

// Gênero (dez/2026, só nos posts sociais): quem lê pode ser de qualquer
// gênero, então a pessoa nunca ganha um adjetivo com gênero marcado — nem
// feminino nem masculino. Pega só quando o adjetivo descreve "você" ou um
// "quem" genérico (perto dele na frase), não qualquer uso da palavra (ex.:
// "a resposta certa" não é sobre quem lê).
// \b logo depois de [êe] não funciona (JavaScript só vê \b em ASCII: "ê" não
// é letra pra ele, então "você " nunca bate o \b encostado no "ê") — por
// isso só o \b ANTES de "voc" (mesmo ajuste já usado no acharContrastes).
const PERTO_DE_VOCE = '\\b(?:voc[êe]|quem)[^.!?\\n]{0,25}?';
export const GENERO_SOCIAL = [
  { re: new RegExp(`${PERTO_DE_VOCE}\\br[áa]pid[oa]s?\\b`, 'i'), motivo: 'gênero (rápido/rápida)' },
  { re: new RegExp(`${PERTO_DE_VOCE}\\besgotad[oa]s?\\b`, 'i'), motivo: 'gênero (esgotado/esgotada)' },
  { re: new RegExp(`${PERTO_DE_VOCE}\\bcert[oa]\\b`, 'i'), motivo: 'gênero (certo/certa)' },
  { re: new RegExp(`${PERTO_DE_VOCE}\\brejeitad[oa]s?\\b`, 'i'), motivo: 'gênero (rejeitado/rejeitada)' },
  { re: new RegExp(`${PERTO_DE_VOCE}\\bazarad[oa]s?\\b`, 'i'), motivo: 'gênero (azarado/azarada)' },
];

/** Problemas de gênero marcado (capítulo "CLAREZA" do guia, só posts sociais). */
export function problemasDeGeneroSocial(texto) {
  const t = String(texto || '');
  return GENERO_SOCIAL.filter((p) => p.re.test(t)).map((p) => p.motivo);
}

/**
 * Travessão (— ou –) proibido SÓ nos posts sociais: numa tela de carrossel
 * lida em 3 segundos, dois-pontos ou ponto leem melhor. Não entra no
 * problemasDoTexto geral (o Manual usa travessão em várias tabelas antigas).
 */
export function problemasDeTravessaoSocial(texto) {
  return /[—–]/.test(String(texto || '')) ? ['travessão (troque por dois-pontos ou ponto)'] : [];
}

// Contraste por negação SÓ nos posts sociais (dez/2026): NÃO reusa o
// acharContrastes do Manual (lib/manualEstilo.js) porque ele também pega
// negação factual comum escrita com dois-pontos ("11, 22 e 33 não se
// reduzem: são números mestres", "a sombra não some: ela aparece
// projetada"), que é regra de numerologia/astrologia, não o cacoete de IA.
// Pro Manual esse padrão com dois-pontos é intencional (pega "você não
// briga: desaparece"); nos posts sociais, mais curtos e cheios de regra
// factual com "não", ele reprova post certo demais. Aqui o alvo é só o
// tique mais específico: "Não é X. É Y." / "X não é Y, é Z" / "não
// porque X, mas porque Y". \b não funciona depois de á/é (não é letra pra
// o JavaScript): os limites de palavra são feitos à mão, como no manualEstilo.
const LETRAS_PT = 'a-zA-Zà-úÀ-Ú0-9_';
const INICIO_PALAVRA = `(?<![${LETRAS_PT}])`;
const FIM_PALAVRA = `(?![${LETRAS_PT}])`;
const VERBO_SER = '(?:é|era|foi|são|está|estava)';
const CONTRASTE_SOCIAL_RE = [
  // não é X, é Y · não é X: é Y · Não é X. É Y · X não é Y, é Z
  new RegExp(`${INICIO_PALAVRA}n[ãa]o ${VERBO_SER}${FIM_PALAVRA}[^.!?\\n]{1,80}?[,:;.—–]\\s+${VERBO_SER}${FIM_PALAVRA}`, 'gi'),
  // não porque X, mas porque Y
  new RegExp(`${INICIO_PALAVRA}n[ãa]o (?:por|porque)${FIM_PALAVRA}[^.!?\\n]{1,80}?${INICIO_PALAVRA}mas${FIM_PALAVRA}`, 'gi'),
];

/** Trechos com o tique "não é X, é Y" / "não porque X, mas porque Y" (só posts sociais). */
export function acharContrasteSocial(texto) {
  const t = String(texto || '');
  const achados = [];
  for (const re of CONTRASTE_SOCIAL_RE) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(t))) {
      const ini = Math.max(0, t.lastIndexOf(' ', Math.max(0, m.index - 30)));
      achados.push({ i: m.index, trecho: t.slice(ini, m.index + m[0].length + 25).trim() });
    }
  }
  return achados.sort((a, b) => a.i - b.i)
    .filter((a, k, xs) => k === 0 || a.i - xs[k - 1].i > 10)
    .map((a) => a.trecho);
}

/** Só os trechos casados (sem o contexto ao redor) — pra comparar com o que já vem dos DADOS. */
export function contrasteSocialBrutos(texto) {
  const t = String(texto || '');
  const out = [];
  for (const re of CONTRASTE_SOCIAL_RE) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(t))) out.push(m[0]);
  }
  return out;
}

// Certeza absoluta SÓ nos posts sociais (dez/2026): frases de destino como
// fato garantido. "Você veio pra" foi tirado de lib/mapaSintese.js (dez/2026,
// a regra estendeu pro /resultado e pro Manual) e banido também nos prompts
// de IA do Manual (lib/manualEstilo.js, REGRA_VOCABULARIO) — este detector
// continua separado, mais simples e específico do formato curto dos posts.
export const CERTEZA_SOCIAL = [
  { re: /\bvoc[eê] veio\s+(?:pra|para)\b/i, motivo: 'certeza absoluta (você veio pra)' },
  { re: /\bvoc[eê] est[aá] aqui\s+(?:pra|para)\b/i, motivo: 'certeza absoluta (você está aqui pra)' },
  { re: /\bquanto mais longe voc[eê] est[aá]/i, motivo: 'certeza absoluta (quanto mais longe você está…, mais…)' },
];

/** Problemas de certeza absoluta de um texto social. */
export function problemasDeCertezaSocial(texto) {
  const t = String(texto || '');
  return CERTEZA_SOCIAL.filter((p) => p.re.test(t)).map((p) => p.motivo);
}

// Fatos que a IA já inventou errado numa geração real (dez/2026: "o Ano
// Pessoal segue o seu aniversário" — o site usa o ano civil,
// calcularAnoPessoal, o Ano Pessoal de 2027 vale de 1º de janeiro a 31 de
// dezembro de 2027, não a partir do aniversário da pessoa). Lista separada
// (não é gênero/travessão/certeza) pra crescer com outros fatos errados que
// aparecerem; pega "Ano Pessoal" perto de "aniversário" em qualquer ordem —
// o texto certo não precisa mencionar aniversário perto disso.
export const FATOS_SOCIAL = [
  { re: /\bano pessoal\b[^.!?\n]{0,80}\banivers[áa]rio\b/i, motivo: 'Ano Pessoal muda no 1º de janeiro, não no aniversário' },
  { re: /\banivers[áa]rio\b[^.!?\n]{0,80}\bano pessoal\b/i, motivo: 'Ano Pessoal muda no 1º de janeiro, não no aniversário' },
];

/** Problemas de fato (a IA inventando uma regra errada) de um texto social. */
export function problemasDeFatoSocial(texto) {
  const t = String(texto || '');
  return [...new Set(FATOS_SOCIAL.filter((p) => p.re.test(t)).map((p) => p.motivo))];
}

// Determinismo SÓ nos posts sociais (dez/2026, revisão dos posts do
// Réveillon: "o seu Ano Pessoal define…"): o símbolo nunca "define" nem
// "determina" nada. Não pega quando quem define é a pessoa ("você define,
// mede e estrutura", do tom 4 do Kin). A frase que já vem igualzinha dos
// DADOS (ex.: a linha do Propósito da Psicomatriz, "o rumo de vida se define
// mais pela experiência") não conta: é a tabela do site, não a IA.
const DETERMINISMO_RE = /(?<![a-zA-Zà-úÀ-Ú])(define|definem|determina|determinam|vai definir|vai determinar)(?![a-zA-Zà-úÀ-Ú])/gi;

/** Frase (entre pontuações) em volta do índice i. */
function fraseEmVolta(t, i) {
  const ini = Math.max(...['.', '!', '?', '\n'].map((c) => t.lastIndexOf(c, i - 1))) + 1;
  const fins = ['.', '!', '?', '\n'].map((c) => t.indexOf(c, i)).filter((x) => x >= 0);
  return t.slice(ini, fins.length ? Math.min(...fins) : t.length).trim();
}

/** Problemas de determinismo ("define", "determina") de um texto social; `dadosTexto` = frases que já vêm dos dados. */
export function problemasDeDeterminismoSocial(texto, dadosTexto = '') {
  const t = String(texto || '');
  const out = new Set();
  for (const m of t.matchAll(DETERMINISMO_RE)) {
    const antes = t.slice(Math.max(0, m.index - 16), m.index);
    if (/voc[êe]\s+(?:n[ãa]o\s+)?$/i.test(antes)) continue;
    const frase = fraseEmVolta(t, m.index);
    if (frase && dadosTexto.includes(frase)) continue;
    out.add(`determinismo ("${m[1].toLowerCase()}")`);
  }
  return [...out];
}

/**
 * Gancho que abre com previsão ("Hoje alguém vai te pedir…", "Hoje você vai
 * ouvir…", "algo vai acontecer"): proibido no Reels narrado desde dez/2026.
 * Numerologia e astrologia descrevem padrão, não adivinham o dia.
 */
export function ganchoEhPrevisao(texto) {
  const t = String(texto || '');
  const primeira = t.split(/(?<=[.!?])\s/)[0] || t;
  if (/^\s*hoje\b[^.!?]{0,60}?\b(vai|v[ãa]o|ir[áa]|ir[ãa]o|deve|devem)\b/i.test(primeira)) return true;
  // "Número 7: hoje você vai…" (o "hoje" no meio da frase)
  if (/\bhoje,?\s+(voc[êe]|quem|o\s+\d+|a gente)\s+(vai|v[ãa]o|ir[áa])\b/i.test(t)) return true;
  if (/\b(algu[ée]m|algo|alguma coisa|uma pessoa|uma not[íi]cia|uma mensagem|uma oportunidade|uma surpresa)\s+(vai|v[ãa]o|ir[áa]|deve)\b/i.test(t)) return true;
  if (/\bvoc[êe]\s+vai\s+(receber|ouvir|encontrar|conhecer|ganhar|perder|descobrir|ser surpreendid\w*)\b/i.test(t)) return true;
  return /\bvai\s+(acontecer|aparecer|chegar|surgir)\b/i.test(t);
}

/**
 * Todas as regras do post social num texto só, sem DADOS pra perdoar nada:
 * pros textos FIXOS (Réveillon, reservas, chamadas, legendas dos formatos
 * interativos). O validarConteudo (lib/social.js) usa as mesmas funções, com
 * a exceção do que já vem dos dados do dia.
 */
export function problemasDoPostSocial(texto) {
  const t = String(texto || '');
  return [...new Set([
    ...problemasDoTexto(t), ...problemasDeClarezaSocial(t), ...problemasDeGeneroSocial(t), ...problemasDeTravessaoSocial(t),
    ...problemasDeCertezaSocial(t), ...problemasDeFatoSocial(t), ...problemasDeDeterminismoSocial(t),
    ...acharContrasteSocial(t).map((x) => `contraste por negação: "${x}"`),
  ])];
}
