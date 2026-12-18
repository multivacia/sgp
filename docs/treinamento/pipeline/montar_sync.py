"""Mixagem por marcadores: encaixa cada fala no marcador de ação gravado e congela a imagem quando a fala
precisa de mais tempo do que o trecho de vídeo. Ajuste fino sem regravar: arquivo de sincronia (JSON).

Uso: ROTEIRO=roteiro_extra AUDIO_DIR=audio_extra REC=rec_extra SYNC=sincronia_extra.json python3 montar_sync.py NOME
"""
import importlib, json, os, re, subprocess, sys

ROTEIRO = os.environ.get('ROTEIRO', 'roteiro_extra')
AUD = os.environ.get('AUDIO_DIR', 'audio_extra')
REC = os.environ.get('REC', 'rec_extra')
SYNC = os.environ.get('SYNC', 'sincronia_extra.json')
NOME = sys.argv[1] if len(sys.argv) > 1 else 'saida'
FOLGA = 0.25      # silêncio mínimo entre falas
ALTURA = 912      # 800 de tela + faixa de legenda
FPS = 25

falas = importlib.import_module(ROTEIRO).CENAS
dur = {int(k): v for k, v in json.load(open(f'{AUD}/duracoes.json')).items()}
rec = json.load(open(f'{REC}/marcas.json'))
marcas, fim_video = rec['marcas'], rec['fim']

# ---------- 0. vídeo base em taxa constante (cache) + alinhamento pelo clarão de sincronia ----------
cfr = f'{REC}/cfr.mp4'
if not os.path.exists(cfr) or os.path.getmtime(cfr) < os.path.getmtime(rec['video']):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', rec['video'], '-vf', f'fps={FPS}',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', cfr], check=True)
def achar_clarao():
    import cv2
    cap = cv2.VideoCapture(cfr); i = 0; viu_escuro = False
    while i < FPS * 30:
        ok, f = cap.read()
        if not ok: break
        media = f[::40, ::40].mean()
        if media < 60: viu_escuro = True          # o sistema (tema escuro) já carregou
        elif viu_escuro and media > 235: return i / FPS
        i += 1
    return None
delta, INICIO = 0.0, 0.0
if 'sync' in marcas:
    t_flash = achar_clarao()
    if t_flash is not None:
        delta = t_flash - marcas['sync']
        INICIO = t_flash + 0.6   # corta o clarão do vídeo final
marcas = {k: v + delta for k, v in marcas.items()}
fim_video = json.load(open(f'{REC}/marcas.json'))['fim'] + delta
import cv2 as _cv
_c = _cv.VideoCapture(cfr); fim_video = min(fim_video, _c.get(_cv.CAP_PROP_FRAME_COUNT) / FPS)
ajustes = json.load(open(SYNC)) if os.path.exists(SYNC) else {}

# ---------- 1. posicionamento das falas e congelamentos ----------
holds = []  # (instante no vídeo original, segundos congelados)
def mapear(t):
    return t - INICIO + sum(h for p, h in holds if p <= t)

linhas, plan, fim_anterior = [], [], 0.0
for f in falas:
    fid, d = f['id'], dur[f['id']]
    if f['ancora'] not in marcas:
        sys.exit(f"fala {fid}: marcador '{f['ancora']}' não existe na gravação")
    off = ajustes.get(str(fid), {}).get('off', f['off'])
    m = marcas[f['ancora']]
    # nenhuma ação começa enquanto a fala anterior ainda toca: segura a imagem logo antes da ação
    pre = fim_anterior + FOLGA - mapear(max(m - 0.05, INICIO))
    if pre > 0.01:
        holds.append((max(m - 0.05, INICIO), pre))
    if f['modo'] == 'comeca':
        ponto = max(m + off, INICIO)                 # congela no início da fala
        ini = mapear(ponto)
        congelou = max(0.0, fim_anterior + FOLGA - ini)
        if congelou > 0: holds.append((ponto, congelou)); ini += congelou
    else:
        ponto = max(m + off - 0.05, INICIO)          # congela com o alvo já destacado (após a animação), logo antes do toque
        ini = mapear(m) + off - d
        congelou = max(0.0, fim_anterior + FOLGA - ini)
        if congelou > 0: holds.append((ponto, congelou)); ini += congelou
    plan.append((fid, ini, d))
    fim_anterior = ini + d
    linhas.append(f"{fid:>3} {f['ancora']:<18} {f['modo']:<8} off={off:+.2f}  início={ini:7.2f}s  dur={d:5.2f}s"
                  + (f"  congelou {congelou:.2f}s" if congelou > 0.01 else '') + f"  | {f['texto'][:50]}")
total_video = mapear(fim_video)
if fim_anterior + 0.8 > total_video:
    holds.append((fim_video - 0.1, fim_anterior + 0.8 - total_video))
total = mapear(fim_video)
open(f'{NOME}_sincronia.txt', 'w').write(f'delta clarão: {delta:+.2f}s\n' + '\n'.join(linhas) + f'\n\ncongelamentos: {len(holds)}  ({sum(h for _, h in holds):.1f}s)  duração final: {total:.1f}s\n')

# ---------- 2. legendas (ASS) ----------
def ats(t):
    h, r = divmod(t, 3600); mm, s = divmod(r, 60)
    return f'{int(h)}:{int(mm):02d}:{s:05.2f}'
def srt_ts(t):
    h, r = divmod(t, 3600); mm, s = divmod(r, 60)
    return f'{int(h):02d}:{int(mm):02d}:{int(s):02d},{int(round((s % 1) * 1000)):03d}'
def quebrar(texto, lim=95):
    partes = re.split(r'(?<=[.!?:])\s+', texto); out = []
    for p in partes:
        while len(p) > lim:
            c = p.rfind(', ', 0, lim); c = c if c > 20 else p.rfind(' ', 0, lim)
            out.append(p[:c + 1].strip()); p = p[c + 1:].strip()
        out.append(p)
    return [x for x in out if x]
texto = {f['id']: f['texto'] for f in falas}
ev, srt, n = [], [], 1
for fid, ini, d in plan:
    pedacos = quebrar(texto[fid]); tot = sum(len(p) for p in pedacos); t = ini
    for p in pedacos:
        dd = d * len(p) / tot
        ev.append(f'Dialogue: 0,{ats(t)},{ats(t + dd)},Default,,0,0,0,,{p}')
        srt.append(f'{n}\n{srt_ts(t)} --> {srt_ts(t + dd)}\n{p}\n'); n += 1; t += dd
ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1280', f'PlayResY: {ALTURA}', 'WrapStyle: 0', '', '[V4+ Styles]',
       'Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
       'Style: Default,Open Sans,34,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,2,40,40,18,1', '',
       '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'] + ev
open(f'{NOME}.ass', 'w', encoding='utf-8').write('\n'.join(ass))
open(f'{NOME}.srt', 'w', encoding='utf-8').write('\n'.join(srt))


# ---------- 4. filtros: trechos + congelamentos, áudio posicionado ----------
pontos = {}
for p, h in holds:
    p = round(p * FPS) / FPS; pontos[p] = pontos.get(p, 0) + h
cortes = sorted(pontos)
vf, labels, a = [], [], INICIO
for i, p in enumerate(cortes + [None]):
    fim = f':end={p:.3f}' if p is not None else ''
    pad = f',tpad=stop_mode=clone:stop_duration={pontos[p]:.3f}' if p is not None else ''
    vf.append(f'[0:v]trim=start={a:.3f}{fim},setpts=PTS-STARTPTS{pad}[s{i}]'); labels.append(f'[s{i}]')
    a = p if p is not None else a
vf.append(f"{''.join(labels)}concat=n={len(labels)}:v=1:a=0,pad=1280:{ALTURA}:0:0:color=0x05080f,ass={NOME}.ass[vid]")
inputs, af = [], []
for i, (fid, ini, d) in enumerate(plan):
    inputs += ['-i', f'{AUD}/cena{fid:02d}.wav']
    ms = int(ini * 1000); af.append(f'[{i + 1}:a]adelay={ms}|{ms},aresample=48000[a{i}]')
af.append(f"{''.join(f'[a{i}]' for i in range(len(plan)))}amix=inputs={len(plan)}:normalize=0,loudnorm=I=-16:TP=-1.5[aud]")
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', cfr, *inputs, '-filter_complex', ';'.join(vf + af),
                '-map', '[vid]', '-map', '[aud]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
                '-r', str(FPS), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-t', f'{total:.2f}', f'{NOME}.mp4'], check=True)
print('ok', f'{NOME}.mp4', f'{total:.1f}s', f'{len(holds)} congelamentos')
