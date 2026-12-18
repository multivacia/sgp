# Vídeo demo: "Meus apontamentos" (prévia da tela, em validação) — João.
# Falas presas a marcadores do gravar_meus_apontamentos.py (ver roteiro_extra.py para a semântica).
FONETICA = {'SGP': 'esse gê pê', 'PIN': 'pim', 'OS': 'ó ésse'}

def F(id, texto, ancora, modo='comeca', off=None):
    return dict(id=id, texto=texto, ancora=ancora, modo=modo, off=(0.5 if modo == 'termina' else 0.2) if off is None else off)

CENAS = [
    F(1, 'Esta é uma prévia da nova tela do tablet: Meus apontamentos. Nela você confere tudo o que marcou.', 'titulo', 'termina', 1.6),
    F(2, 'Entre como sempre: toque no seu nome e digite a sua senha.', 'nome', 'termina', 1.2),
    F(3, 'Lá em cima vai ter um botão novo: Meus apontamentos. Toque nele.', 'botao', 'termina'),
    F(4, 'No alto aparece o resumo do período: o tempo previsto das suas atividades, o tempo que você realizou, e o tempo de Extra esteira.', 'resumo'),
    F(5, 'Para escolher o período, use as datas De e Até. A tela já abre mostrando a última semana.', 'periodo'),
    F(6, 'Vamos ver só a partir de terça-feira, dia quinze.', 'de_muda', 'termina'),
    F(7, 'A lista mostra cada atividade em que você trabalhou: a OS, quanto já está pronto, o tempo previsto, e o tempo que você apontou.', 'lista'),
    F(8, 'Para ver só uma OS, escolha o número dela aqui.', 'os_escolhe', 'termina'),
    F(9, 'Para voltar a ver tudo, toque em Limpar.', 'limpar', 'termina'),
    F(10, 'Para ver os apontamentos de uma atividade, toque na seta.', 'abre1', 'termina'),
    F(11, 'Aparecem todos os apontamentos dela: o dia, o tempo, e quanto ficou pronto em cada um. '
          'Aqui, trinta e cinco por cento, e depois cem por cento, quando a atividade foi concluída.', 'abriu1'),
    F(12, 'Nesta outra atividade dá para ver a evolução ao longo dos dias: quarenta por cento na terça, e oitenta e cinco por cento na quarta.', 'abre2', 'comeca', 1.0),
    F(13, 'Apontamentos de antes do período também aparecem, mais apagados, com o aviso Antes do período. '
          'Assim você vê o total já apontado na atividade.', 'abre3', 'comeca', 1.6),
    F(14, 'Para voltar, toque em Voltar às atividades.', 'voltar', 'termina', 0.9),
    F(15, 'Lembre: sempre informe quanto ficou pronto em cada apontamento. É isso que aparece nesta tela.', 'resumo_final', 'termina', 1.5),
]
