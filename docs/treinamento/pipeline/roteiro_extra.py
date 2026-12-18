# Vídeo 2: "Marcar trabalho que não está na sua lista" — Extra esteira e Outra atividade (João).
# Cada fala é presa a um marcador de ação gravado pelo gravador:
#   modo 'comeca'  -> a fala começa no marcador (+ off)
#   modo 'termina' -> a fala termina no marcador (+ off): a ação acontece logo depois das palavras
# Ajuste fino sem regravar: sincronia_extra.json -> {"<id>": {"off": 0.4}}
FONETICA = {'SGP': 'esse gê pê', 'PIN': 'pim', 'OS': 'ó ésse'}
SUCESSO = 'Pronto! O seu apontamento foi registrado com sucesso.'

def F(id, texto, ancora, modo='comeca', off=None):
    return dict(id=id, texto=texto, ancora=ancora, modo=modo, off=(0.5 if modo == 'termina' else 0.2) if off is None else off)

CENAS = [
    F(1, 'Neste vídeo você vai ver como marcar no tablet o trabalho que não aparece na sua lista: '
         'tarefas fora dos carros, como limpeza ou reunião, e atividades de outra OS em que você ajudou.', 'titulo', 'termina', 1.6),
    F(2, 'Entre como sempre: toque no seu nome e digite a sua senha.', 'nome', 'termina', 1.2),
    F(3, 'Lá em cima ficam dois botões: Extra esteira e Outra atividade. Vamos ver cada um.', 'botoes'),
    # Parte 1: Extra esteira
    F(4, 'Use Extra esteira para o tempo em que você não trabalhou num carro: limpeza, reunião, treinamento, separar material.', 'extra_destaque'),
    F(5, 'Toque em Extra esteira.', 'extra_clique', 'termina'),
    F(6, 'Toque na lista e escolha o que você fez.', 'desc_clique', 'termina'),
    F(7, 'Aqui: Organização e Limpeza.', 'desc_escolhida', 'comeca', -0.6),
    F(8, 'Toque em Hoje,', 'hoje1', 'termina'),
    F(9, 'e no tempo: trinta minutos.', 'min30', 'termina'),
    F(10, 'Se quiser, escreva uma observação. Não é obrigatório.', 'obs'),
    F(11, 'Toque em Continuar.', 'continuar1', 'termina'),
    F(12, 'Aparece um resumo. Confira.', 'resumo1'),
    F(13, 'Se tiver algo errado, toque em Voltar.', 'voltar1', 'termina', 0.8),
    F(14, 'Se estiver certo, toque em Confirmar apontamento.', 'confirmar1', 'termina'),
    F(15, SUCESSO, 'sucesso1', 'termina', 1.0),
    # Parte 2: Outra atividade
    F(16, 'Use Outra atividade quando você trabalhou numa atividade que não estava na sua lista. Por exemplo, ajudou um colega em outra OS.', 'outra_destaque'),
    F(17, 'Toque em Outra atividade.', 'outra_clique', 'termina'),
    F(18, 'Digite o número da OS, o carro ou o nome da atividade.', 'busca'),
    F(19, 'Aqui vamos digitar o número da OS.', 'digita', 'termina', 0.3),
    F(20, 'Toque na atividade que você fez.', 'item_clique', 'termina'),
    F(21, 'Confira o nome e o número da OS.', 'item_confere'),
    F(22, 'Toque em Hoje,', 'hoje2', 'termina'),
    F(23, 'e no tempo trabalhado: quarenta e cinco minutos.', 'min45', 'termina'),
    F(24, 'Como essa atividade não era sua, o tablet pede um motivo.', 'motivo_destaque'),
    F(25, 'Escolha na lista. Por exemplo: Substituição por ausência, quando você cobriu um colega que faltou.', 'motivo_clique'),
    F(26, 'Se não souber qual escolher, chame o seu líder.', 'motivo_escolhido', 'comeca', 0.4),
    F(27, 'Toque em Continuar,', 'continuar2', 'termina'),
    F(28, 'confira o resumo,', 'resumo2'),
    F(29, 'e toque em Confirmar apontamento.', 'confirmar2', 'termina'),
    F(30, SUCESSO, 'sucesso2', 'termina', 1.0),
    # Fechamento
    F(31, 'Terminou? Toque em Sair.', 'sair', 'termina'),
    F(32, 'Se você não sair, outra pessoa pode marcar trabalho no seu nome.', 'saiu'),
    F(33, 'Resumindo: trabalho fora do carro é em Extra esteira. Atividade que não era sua é em Outra atividade. '
          'Nos dois: escolha, hoje, o tempo, continuar e confirmar.', 'resumo_final', 'termina', 1.5),
]
