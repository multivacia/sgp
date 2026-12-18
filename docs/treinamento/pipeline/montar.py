"""Monta o MP4 final: vídeo gravado + narração por cena + legendas (faixa inferior) + SRT separado."""
import json, re, subprocess, sys, os
AUD = os.environ.get('AUDIO_DIR', 'audio')
sys.path.insert(0, os.path.dirname(__file__))
import importlib
_r = importlib.import_module(os.environ.get('ROTEIRO', 'roteiro_kiosk'))
CENAS = _r.CENAS

NOME = sys.argv[1] if len(sys.argv) > 1 else 'SGP_ModoFabrica_RegistrarApontamento'
rec = json.load(open(os.environ.get('REC', 'rec') + '/tempos.json'))
tempos = {int(k): v for k, v in rec['tempos'].items()}
dur = {int(k): v for k, v in json.load(open(AUD+'/duracoes.json')).items()}
ATRASO = 0.25
ALTURA = 912  # 800 de tela + faixa de legenda  # pequena folga entre o início da cena e a fala

def ts(t):
    h, r = divmod(t, 3600); m, s = divmod(r, 60)
    return f'{int(h):02d}:{int(m):02d}:{int(s):02d},{int(round((s % 1) * 1000)):03d}'

def quebrar(texto, max_chars=70):
    # divide por frases e, se preciso, por vírgula/dois-pontos, para caber em 2 linhas
    partes = re.split(r'(?<=[.!?:])\s+', texto)
    out = []
    for p in partes:
        while len(p) > max_chars * 1.6:
            corte = max((p.rfind(', ', 0, int(max_chars * 1.3)), p.rfind(' ', 0, int(max_chars * 1.3))))
            out.append(p[:corte + 1].strip()); p = p[corte + 1:].strip()
        out.append(p)
    return [x for x in out if x]

srt, n = [], 1
for c in CENAS:
    ini, d = tempos[c['id']] + ATRASO, dur[c['id']]
    pedacos = quebrar(c['texto'])
    total = sum(len(p) for p in pedacos)
    t = ini
    for p in pedacos:
        dd = d * len(p) / total
        srt.append(f'{n}\n{ts(t)} --> {ts(t + dd)}\n{p}\n'); n += 1; t += dd
open(f'{NOME}.srt', 'w', encoding='utf-8').write('\n'.join(srt))

# áudio: cada fala posicionada no início da sua cena
inputs, filtros, labels = [], [], []
for i, c in enumerate(CENAS):
    inputs += ['-i', f"{AUD}/cena{c['id']:02d}.wav"]
    ms = int((tempos[c['id']] + ATRASO) * 1000)
    filtros.append(f'[{i + 1}:a]adelay={ms}|{ms},aresample=48000[a{i}]')
    labels.append(f'[a{i}]')
filtros.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0,loudnorm=I=-16:TP=-1.5[aud]")
# ASS com resolução explícita (evita o reescalonamento do SRT)
def ats(t):
    h, r = divmod(t, 3600); m, s_ = divmod(r, 60)
    return f'{int(h)}:{int(m):02d}:{s_:05.2f}'
ass = ['[Script Info]', 'ScriptType: v4.00+', f'PlayResX: 1280', f'PlayResY: {ALTURA}', 'WrapStyle: 0', '',
       '[V4+ Styles]',
       'Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
       'Style: Default,Open Sans,34,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,2,40,40,18,1', '',
       '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
for bloco in srt:
    _, tempo, texto = bloco.strip().split('\n', 2)
    a, b = [x.strip().replace(',', '.') for x in tempo.split('-->')]
    to_s = lambda x: sum(float(p) * m for p, m in zip(x.split(':'), (3600, 60, 1)))
    ass.append(f'Dialogue: 0,{ats(to_s(a))},{ats(to_s(b))},Default,,0,0,0,,{texto}')
open(f'{NOME}.ass', 'w', encoding='utf-8').write('\n'.join(ass))
filtros.append(f"[0:v]pad=1280:{ALTURA}:0:0:color=0x05080f,ass={NOME}.ass[vid]")

cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', rec['video'], *inputs,
       '-filter_complex', ';'.join(filtros), '-map', '[vid]', '-map', '[aud]',
       '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '25',
       '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-t', f"{rec['fim']:.2f}", f'{NOME}.mp4']
subprocess.run(cmd, check=True)
print('ok', f'{NOME}.mp4', f'{NOME}.srt')
