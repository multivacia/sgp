"""Gera a narração de cada cena com Piper e grava as durações em audio/duracoes.json."""
import json, re, subprocess, wave, os, sys
AUD = os.environ.get('AUDIO_DIR', 'audio')
sys.path.insert(0, os.path.dirname(__file__))
import importlib
_r = importlib.import_module(os.environ.get('ROTEIRO', 'roteiro_kiosk'))
CENAS, FONETICA = _r.CENAS, _r.FONETICA

MODEL = 'voices/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx'
LENGTH_SCALE = os.environ.get('LENGTH_SCALE', '1.22')
os.makedirs(AUD, exist_ok=True)

def fonetizar(t):
    for k, v in FONETICA.items():
        t = re.sub(rf'\b{re.escape(k)}\b', v, t)
    return t

dur = {}
for c in CENAS:
    out = f"{AUD}/cena{c['id']:02d}.wav"
    subprocess.run(['python3', '-m', 'piper', '-m', MODEL, '-f', out,
                    '--length-scale', LENGTH_SCALE, '--sentence-silence', '0.35'],
                   input=fonetizar(c['texto']).encode(), check=True, stderr=subprocess.DEVNULL)
    with wave.open(out) as w:
        dur[c['id']] = w.getnframes() / w.getframerate()
    print(c['id'], round(dur[c['id']], 2))
json.dump(dur, open(AUD+'/duracoes.json', 'w'))
