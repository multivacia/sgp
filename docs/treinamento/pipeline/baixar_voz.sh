#!/bin/bash
# Baixa a voz PT-BR do Piper (≈60 MB) para voices/. Requer acesso a huggingface.co.
cd "$(dirname "$0")"
python3 - <<'PY'
from huggingface_hub import hf_hub_download
for f in ["pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx", "pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx.json"]:
    print(hf_hub_download("rhasspy/piper-voices", f, local_dir="voices"))
PY
