# Treinamento SGP+ — vídeos do Modo Fábrica (Kiosk)

## Objetivo

Gerar vídeos de treinamento do SGP+ para os colaboradores da Bravo (tapeceiros, pouco
familiarizados com computador), gravando as **telas reais do sistema**, com **voz em português**
e **legendas**, de forma **reproduzível**: quando uma tela mudar, regrava-se o vídeo rodando os
scripts, sem edição manual.

## Quando usar / quando não usar

- **Usar** para criar um vídeo novo de um fluxo do SGP+ ou regravar um existente após mudança de tela.
- **Usar** para ajustar o sincronismo de um vídeo (posição das falas) sem regravar.
- **Não usar** contra HML/produção: a gravação roda contra uma **cópia local** da base, que é
  alterada pelos próprios apontamentos gravados e por ajustes de cenário.
- **Não usar** com dump sem saneamento: ver "Dados e privacidade".

## Conteúdo

| Caminho | O que é |
|---|---|
| `legendas/` | Legendas (.srt) dos vídeos entregues |
| `prototipo/meus-apontamentos-kiosk.dc.html` | Protótipo da tela "Meus apontamentos" no Kiosk (canvas Claude Design) |
| `pipeline/roteiro_kiosk.py` | Vídeo 1 — "Como marcar seu trabalho no tablet" (4 demos) |
| `pipeline/roteiro_extra.py` | Vídeo 2 — "Extra esteira e Outra atividade" (falas presas a marcadores) |
| `pipeline/gravar_kiosk.py`, `gravar_extra.py` | Gravação das telas com Playwright |
| `pipeline/gerar_voz.py` | Narração por fala com Piper (voz `pt_BR-faber-medium`) |
| `pipeline/montar.py` | Mixagem do vídeo 1 (fala posicionada no início de cada cena) |
| `pipeline/montar_sync.py` | Mixagem por marcadores (vídeo 2): congela a imagem quando a fala é maior que o trecho |
| `pipeline/sincronia_extra.json` | Ajuste fino de sincronismo do vídeo 2, sem regravar |
| `pipeline/roteiro_meus_apontamentos.py`, `gravar_meus_apontamentos.py`, `sincronia_meus.json` | Vídeo demo — prévia de "Meus apontamentos" (Kiosk real + botão injetado só na gravação) |
| `demo/meus-apontamentos/` | Tela demo idêntica ao protótipo: `index.html` (tela), `mock-api.js` (regra da consulta), `contrato-api.md` (contrato proposto) |
| `pipeline/sql/anonimizar_clientes.sql` | Anonimização complementar: clientes, placas e IPs |
| `pipeline/sql/deslocar_plano.sql` | Move o último plano semanal publicado para a semana atual |
| `pipeline/sql/preparar_exemplo.sql` | Cenários do vídeo 1 para o João (ver "Ajustes de dados") |
| `pipeline/*.sh` | Subir ambiente, reconstruir base, snapshots e download da voz |

Os arquivos MP4 finais **não** são versionados (são reprodutíveis e binários grandes).

## Pré-requisitos

- Node do projeto (`npm ci` na raiz e em `server/`).
- PostgreSQL **17 ou superior** (o dump é gerado pelo `pg_dump` 17). Indique a pasta dos binários em `PG_BIN`.
- Python 3 com `pip install -r pipeline/requirements.txt` e `playwright install chromium`.
- `ffmpeg` com `libx264` e `libass`.
- Voz: `pipeline/baixar_voz.sh` (requer acesso a `huggingface.co`).
- Configuração do SGP+ local apontando para a base de gravação:
  - `server/.env`: `PGHOST=/tmp`, `PGPORT=5433`, `PGDATABASE=sgp_hml`, `PGUSER=postgres`,
    `DOCUMENT_DRAFT_ADAPTER=stub`, `SUPPORT_*_ENABLED=0`, segredos JWT locais.
  - `.env.local` na raiz: `VITE_DATA_MODE=real`, `VITE_DEV_API_PORT=4000`.

## Passo a passo

```bash
cd docs/treinamento/pipeline

# 1. Base de gravação (uma vez, ou para recomeçar do zero)
DUMP_SQL=/caminho/sgp_saneado.sql ./rebuild_db.sh

# 2. Vídeo 1
./reset_db.sh                      # volta ao snapshot sgp_base
python3 gerar_voz.py               # narração em audio/
PLAYWRIGHT_BROWSERS_PATH=... LANG=pt_BR.UTF-8 python3 gravar_kiosk.py
python3 montar.py SGP_ModoFabrica_MarcarTrabalho
./snapshot.sh sgp_pos_video1       # base com os 4 apontamentos do vídeo 1

# 3. Vídeo 2
./reset_db.sh sgp_pos_video1
ROTEIRO=roteiro_extra AUDIO_DIR=audio_extra python3 gerar_voz.py
LANG=pt_BR.UTF-8 python3 gravar_extra.py
python3 montar_sync.py SGP_ModoFabrica_ExtraEsteira_OutraAtividade
./snapshot.sh sgp_pos_video2       # base com os 6 apontamentos (vídeo de consulta)

# 4. Vídeo demo "Meus apontamentos" (prévia)
./reset_db.sh sgp_pos_video2
python3 -m http.server 5180 --bind 127.0.0.1 -d ../demo/meus-apontamentos &
ROTEIRO=roteiro_meus_apontamentos AUDIO_DIR=audio_meus python3 gerar_voz.py
LANG=pt_BR.UTF-8 python3 gravar_meus_apontamentos.py
ROTEIRO=roteiro_meus_apontamentos AUDIO_DIR=audio_meus REC=rec_meus SYNC=sincronia_meus.json python3 montar_sync.py SGP_ModoFabrica_MeusApontamentos_Previa
```

O botão "Meus apontamentos" do vídeo demo é injetado **só no navegador da gravação**; o SGP+ não tem essa
tela ainda. Ao implementar, use `demo/meus-apontamentos/` como referência visual e `contrato-api.md` como contrato.

`LANG=pt_BR.UTF-8` é necessário para a data sair como `dd/mm/aaaa` no Chrome da gravação.

## Sincronismo por marcadores (vídeo 2 e próximos)

1. O gravador registra um **marcador** em cada ação (`clique em Confirmar`, `tela de sucesso`…) e um
   **clarão branco** no início, usado para alinhar o relógio dos marcadores com o vídeo (o clarão é cortado).
2. Cada fala do roteiro é presa a um marcador:
   - `termina`: a fala acaba logo antes do toque, com o alvo já destacado ("Toque em Continuar").
   - `comeca`: a fala começa quando a ação começa ("Aparece um resumo. Confira.").
3. A mixagem posiciona as falas e **congela a imagem** onde a fala precisa de mais tempo. Nenhuma ação
   que tenha fala presa a ela começa enquanto a fala anterior ainda toca.
4. Ajuste fino **sem regravar**: em `sincronia_extra.json`, `{"14": {"off": 0.8}}` desloca a fala 14
   em segundos. Remontar leva ~40 s. O relatório `<nome>_sincronia.txt` mostra início, duração e
   congelamentos de cada fala.

Regravar só é necessário quando a **ação na tela** muda.

## Dados e privacidade

- O dump "saneado" de HML de 15/12/2026 ainda continha **nomes reais de clientes, placas e IPs**.
  `sql/anonimizar_clientes.sql` corrige isso na cópia local; **incluir esse script no saneamento da VPS**.
- Nomes de colaboradores são mantidos (decisão do Gustavo: vídeo interno da Bravo).
- **Nunca** versionar o dump, o `.test-credentials` (gerado pelo `rebuild_db.sh`), a voz ou as gravações
  (`pipeline/.gitignore`).

## Ajustes de dados na cópia local (vídeo 1)

Para os quatro casos existirem de verdade no sistema, `preparar_exemplo.sql` (somente na cópia local):

- escolhe a atividade do João com tempo planejado livre (`setup da máquina de costura eletrônica`, OS 7764);
- conclui as etapas anteriores dela (exemplo sem alerta de sequência);
- reabre uma etapa posterior do João (exemplo de "Fora de sequência");
- apaga o histórico de apontamentos do João ("primeiro apontamento da vida dele").

## Achados registrados durante a produção

- Evolução (%) é obrigatória no apontamento web e opcional no Kiosk; em HML só há 100% ou vazio.
  Decisão: obrigatória no Kiosk a partir da semana de 21/12/2026.
- Kiosk "Outra atividade": não tem barra de evolução; grava a justificativa como texto livre
  (`out_of_sequence_justification`, sem `standard_justification_id`) e `entry_origin = ASSIGNED`,
  enquanto o fluxo web grava `UNASSIGNED_EXCEPTION`.
- Nenhuma API devolve o % por apontamento (só o último por atividade) — necessário para a tela
  "Meus apontamentos".
