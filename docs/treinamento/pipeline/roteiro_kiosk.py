# Roteiro: "Modo Fábrica: como marcar seu trabalho no tablet" — 4 demonstrações, exemplo com o João.
# texto = narração e legenda (grafia real). FONETICA = substituições só para a voz.

FONETICA = {
    'SGP': 'esse gê pê',
    'PIN': 'pim',
    'OS': 'ó ésse',
}

SUCESSO = 'Pronto! O seu apontamento foi registrado com sucesso.'

CENAS = [
    # Entrada
    dict(id=1, texto='Neste vídeo você vai ver como marcar no tablet o trabalho que você fez.'),
    dict(id=2, texto='Na tela do tablet aparecem os nomes de todo mundo. Procure o seu e toque nele com o dedo.'),
    dict(id=3, texto='Digite a sua senha de quatro números. Ela se chama PIN e é só sua: não conte para ninguém.'),
    dict(id=4, texto='Pronto, você entrou. Aqui aparecem as atividades planejadas para você.'),
    dict(id=5, texto='Lá em cima tem dois botões para escolher como ver as atividades. Este mostra todas numa lista, uma embaixo da outra. '
                     'E este mostra uma de cada vez. Use o que achar mais fácil.'),
    dict(id=6, texto='Vendo uma de cada vez, toque na seta, lá embaixo, para passar para a próxima atividade, ou para voltar.'),
    # Demo 1: primeiro apontamento
    dict(id=7, texto='Vamos fazer o primeiro apontamento. Confira o nome da atividade e o número da OS. Veja que ainda está zerado: nada foi marcado.'),
    dict(id=8, texto='Primeiro, diga quando fez o trabalho. Foi hoje, então toque em Hoje. Se esqueceu de marcar ontem, toque em Ontem.'),
    dict(id=9, texto='Depois, toque no tempo que você trabalhou. Foi meia hora: toque em trinta minutos.'),
    dict(id=10, texto='Agora mostre quanto ficou pronto. Arraste a bolinha amarela. Aqui, fizemos menos da metade.'),
    dict(id=11, texto='A atividade ainda não terminou, então deixe a chavinha Concluir desligada.'),
    dict(id=12, texto='Confira tudo e toque no botão amarelo grande.'),
    dict(id=13, texto=SUCESSO),
    # Demo 2: mesma atividade, já com apontamento
    dict(id=14, texto='Mais tarde, você voltou para a mesma atividade. Veja que agora aparecem os trinta minutos que você já marcou.'),
    dict(id=15, texto='Toque em Hoje e no tempo trabalhado: mais trinta minutos.'),
    dict(id=16, texto='Desta vez você terminou. Arraste a bolinha até o fim e ligue a chavinha Concluir. Ela fica verde.'),
    dict(id=17, texto='Toque no botão amarelo.'),
    dict(id=18, texto='Pronto! O seu apontamento foi registrado com sucesso e a atividade foi concluída. Agora não dá mais para marcar tempo nela.'),
    # Demo 3: passa do tempo previsto
    dict(id=19, texto='Agora a próxima atividade. Estava previsto cinquenta minutos, mas o trabalho já levou uma hora e ainda não acabou.'),
    dict(id=20, texto='Toque em Hoje e em sessenta minutos. Depois arraste a bolinha para mostrar quanto ficou pronto. Mesmo quando passar do tempo, sempre mostre quanto ficou pronto.'),
    dict(id=21, texto='Como passou do tempo previsto, o tablet pede um motivo. Não deu tempo de finalizar dentro do previsto por algum motivo, '
                      'e você justifica esse motivo aqui. Escolha na lista e, se precisar, escreva o que aconteceu.'),
    dict(id=22, texto='Toque no botão para registrar.'),
    dict(id=23, texto=SUCESSO),
    # Demo 4: fora da sequência
    dict(id=24, texto='Às vezes aparece este aviso: Fora de sequência. Ele quer dizer que uma etapa anterior desta OS ainda não foi concluída.'),
    dict(id=25, texto='Mesmo assim você pode marcar o seu trabalho. Toque em Hoje, no tempo trabalhado, e arraste a bolinha para mostrar quanto ficou pronto.'),
    dict(id=26, texto='Depois escolha na lista por que você fez fora da ordem. Por exemplo: o líder liberou. Se não souber qual escolher, chame o seu líder.'),
    dict(id=27, texto='Toque no botão para registrar.'),
    dict(id=28, texto=SUCESSO),
    # Fechamento
    dict(id=29, texto='Terminou? Toque em Sair, no canto de cima, à direita. Se você não sair, outra pessoa pode marcar trabalho no seu nome.'),
    dict(id=30, texto='Resumindo: seu nome, sua senha, hoje, o tempo, quanto ficou pronto, o botão amarelo e Sair.'),
]
