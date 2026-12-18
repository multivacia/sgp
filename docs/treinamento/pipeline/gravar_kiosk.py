"""Grava o piloto do Kiosk com Playwright, sincronizado com a narração de cada cena.
Saídas: rec/<arquivo>.webm e rec/tempos.json (início de cada cena em segundos desde o início do vídeo)."""
import asyncio, json, re, time, os, glob, shutil
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:5173'
W, H = 1280, 800
cred = dict(l.strip().split('=', 1) for l in open('.test-credentials') if '=' in l)
DUR = {int(k): v for k, v in json.load(open(os.environ.get('AUDIO_DIR', 'audio') + '/duracoes.json')).items()}
PAUSA = 0.6
A1 = 'setup da máquina de costura eletrônica'
A3 = 'prensagem e perfilamento do carpete'
A4 = 'grampear as bordas do revestimento'

OVERLAY_JS = r"""
(() => {
  if (window.__ov) return; window.__ov = true;
  const css = `
  #__cur{position:fixed;z-index:2147483647;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;
    background:rgba(250,204,21,.35);border:2px solid #facc15;pointer-events:none;transition:transform .12s}
  #__cur.down{transform:scale(.7)}
  .__rip{position:fixed;z-index:2147483646;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;
    border:3px solid #facc15;pointer-events:none;animation:__r .55s ease-out forwards}
  @keyframes __r{to{transform:scale(3.2);opacity:0}}
  #__hl{position:fixed;z-index:2147483645;border:3px solid #facc15;border-radius:12px;pointer-events:none;
    box-shadow:0 0 0 9999px rgba(0,0,0,.45);transition:opacity .2s ease;opacity:0}
  #__title{position:fixed;inset:0;z-index:2147483640;display:flex;flex-direction:column;align-items:center;justify-content:center;
    background:radial-gradient(circle at 50% 40%,#16213a,#05080f 70%);color:#fff;font-family:Inter,system-ui,sans-serif;
    transition:opacity .6s}
  #__title .k{color:#d4a72c;letter-spacing:.3em;font-size:18px;font-weight:700;margin-bottom:18px}
  #__title .t{font-size:52px;font-weight:700;text-align:center;line-height:1.15}
  #__title .s{margin-top:22px;font-size:22px;color:#94a3b8}`;
  const st = document.createElement('style'); st.textContent = css; document.documentElement.appendChild(st);
  const add = () => {
    const c = document.createElement('div'); c.id='__cur'; c.style.left='-50px'; c.style.top='-50px'; document.body.appendChild(c);
    const h = document.createElement('div'); h.id='__hl'; document.body.appendChild(h);
    document.addEventListener('mousemove', e => { c.style.left=e.clientX+'px'; c.style.top=e.clientY+'px'; }, true);
    document.addEventListener('mousedown', e => { c.classList.add('down'); const r=document.createElement('div'); r.className='__rip';
      r.style.left=e.clientX+'px'; r.style.top=e.clientY+'px'; document.body.appendChild(r); setTimeout(()=>r.remove(),700); }, true);
    document.addEventListener('mouseup', () => c.classList.remove('down'), true);
  };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  window.__highlight = (x,y,w,h,pad=8) => { const e=document.getElementById('__hl'); Object.assign(e.style,{left:(x-pad)+'px',top:(y-pad)+'px',width:(w+2*pad)+'px',height:(h+2*pad)+'px',opacity:1}); };
  window.__unhighlight = () => { const e=document.getElementById('__hl'); if(e) e.style.opacity=0; };
  window.__titleShow = (k,t,s) => { let e=document.getElementById('__title'); if(!e){e=document.createElement('div');e.id='__title';document.body.appendChild(e);}
    e.innerHTML=`<div class="k">${k}</div><div class="t">${t}</div><div class="s">${s}</div>`; e.style.opacity=1; };
  window.__titleHide = () => { const e=document.getElementById('__title'); if(e){ e.style.opacity=0; setTimeout(()=>e.remove(),700);} };
})();
"""

async def no_viewport(pg, loc):
    n = await loc.count()
    for i in range(n):
        el = loc.nth(i)
        bb = await el.bounding_box()
        if bb and 0 <= bb['x'] < W and bb['width'] > 0:
            return el
    await pg.screenshot(path='falha.png')
    raise RuntimeError(f'elemento não visível: {loc}')

class Rec:
    def __init__(self, pg):
        self.pg, self.t0, self.tempos, self.mx, self.my = pg, time.monotonic(), {}, W / 2, H / 2
        self.marcas = {}

    def marca(self, nome):
        self.marcas[nome] = self.agora(); print('marca', nome, round(self.marcas[nome], 2), flush=True)

    def agora(self):
        return time.monotonic() - self.t0

    async def cena(self, cid, corpo):
        ini = self.agora(); self.tempos[cid] = ini; print('cena', cid, round(ini,1), flush=True)
        await corpo()
        resto = DUR[cid] + PAUSA - (self.agora() - ini)
        if resto > 0:
            await self.pg.wait_for_timeout(int(resto * 1000))

    async def mover(self, x, y, ms=600):
        steps = max(8, ms // 16)
        await self.pg.mouse.move(x, y, steps=steps); self.mx, self.my = x, y

    async def destacar(self, el, ms=900, pad=8):
        await el.scroll_into_view_if_needed()
        bb = await el.bounding_box()
        for _ in range(10):
            await self.pg.wait_for_timeout(80)
            b2 = await el.bounding_box()
            if b2 and abs(b2['x'] - bb['x']) < 1 and abs(b2['y'] - bb['y']) < 1: break
            bb = b2
        await self.pg.evaluate('([x,y,w,h,p])=>__highlight(x,y,w,h,p)', [bb['x'], bb['y'], bb['width'], bb['height'], pad])
        await self.pg.wait_for_timeout(ms)
        return bb

    async def soltar(self):
        await self.pg.evaluate('__unhighlight()')

    async def clicar(self, el, destaque=True, ms=700):
        bb = await (self.destacar(el, ms) if destaque else el.bounding_box())
        cx, cy = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
        await self.mover(cx, cy)
        await self.pg.wait_for_timeout(200)
        await self.pg.mouse.down(); await self.pg.wait_for_timeout(90); await self.pg.mouse.up()
        await self.soltar()


async def vis(pg, loc, tentativas=20):
    for _ in range(tentativas):
        for i in range(await loc.count()):
            bb = await loc.nth(i).bounding_box()
            if bb and 0 <= bb['x'] < W and bb['width'] > 0:
                return loc.nth(i)
        await pg.wait_for_timeout(250)
    await pg.screenshot(path='falha.png')
    raise RuntimeError(f'elemento não visível: {loc}')

async def main():
    shutil.rmtree('rec', ignore_errors=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--lang=pt-BR'], env={**os.environ, 'LANG': 'pt_BR.UTF-8', 'LANGUAGE': 'pt_BR', 'LC_ALL': 'pt_BR.UTF-8'})
        ctx = await b.new_context(viewport={'width': W, 'height': H}, locale='pt-BR',
                                  extra_http_headers={'Accept-Language': 'pt-BR'},
                                  record_video_dir='rec', record_video_size={'width': W, 'height': H})
        await ctx.route(re.compile(r'.*api\.dicebear\.com.*'), lambda r: r.fulfill(
            status=200, content_type='image/svg+xml', body='<svg xmlns="http://www.w3.org/2000/svg"/>'))
        pg = await ctx.new_page()
        r = Rec(pg)
        await pg.goto(f'{BASE}/app/kiosk'); await pg.wait_for_load_state('networkidle')
        await pg.evaluate(OVERLAY_JS)
        await pg.evaluate("""() => { for (const e of document.querySelectorAll('body *'))
            if (e.children.length===0 && /Desenvolvimento/.test(e.textContent)) e.textContent = e.textContent.replace(/\\s*·\\s*Desenvolvimento/,''); }""")
        await pg.evaluate("__titleShow('SGP · MODO FÁBRICA','Como marcar seu trabalho<br>no tablet','Treinamento para colaboradores da produção')")

        btn = lambda nome: vis(pg, pg.get_by_role('button', name=nome, exact=True))
        txt = lambda t: vis(pg, pg.get_by_text(t, exact=False))
        espera = lambda s: pg.wait_for_timeout(int(s * 1000))

        async def ir_para(nome):
            for direcao in ('Próxima atividade', 'Atividade anterior'):
                for _ in range(6):
                    try:
                        await vis(pg, pg.get_by_text(nome, exact=False), tentativas=2); return
                    except RuntimeError:
                        pass
                    b_ = pg.get_by_role('button', name=direcao)
                    if await b_.is_disabled(): break
                    await r.clicar(b_, ms=400); await espera(0.7)
            raise RuntimeError(f'atividade não encontrada: {nome}')

        async def arrastar(frac):
            sl = await vis(pg, pg.locator('input[type=range]'))
            await sl.scroll_into_view_if_needed()
            bb = await sl.bounding_box(); y = bb['y'] + bb['height'] / 2
            await r.mover(bb['x'] + 8, y); await pg.mouse.down()
            await r.mover(bb['x'] + 8 + (bb['width'] - 12) * frac, y, ms=1500); await pg.mouse.up()

        async def chavinha():
            alvo = await txt('Concluir atividade ao registrar')
            await r.clicar(alvo.locator('xpath=..'), ms=800)

        async def registrar():
            b_ = await vis(pg, pg.get_by_role('button', name=re.compile(r'^Registrar apontamento')))
            await b_.scroll_into_view_if_needed(); await espera(0.3)
            await r.clicar(b_, ms=900)

        async def sucesso():
            try:
                await vis(pg, pg.get_by_text('Apontamento registrado', exact=False), tentativas=12)
            except RuntimeError:
                pass

        async def destacar_cab(nome, ms):
            t = await txt(nome)
            await r.destacar(t.locator('xpath=../..'), ms, pad=12); await r.soltar()

        # ---------- Entrada ----------
        async def c1(): await espera(DUR[1]); await pg.evaluate('__titleHide()')
        await r.cena(1, c1)
        async def c2(): await espera(2.5); await r.clicar(pg.get_by_text('João', exact=True).first, ms=1100)
        await r.cena(2, c2)
        async def c3():
            await espera(1.8)
            for d in cred['KIOSK_PIN']:
                await r.clicar(pg.get_by_role('button', name=d, exact=True), destaque=False); await espera(0.35)
        await r.cena(3, c3)
        async def c4(): await espera(1.5)
        await r.cena(4, c4)
        async def c5():
            a = await pg.get_by_title('Modo carrossel').bounding_box(); b_ = await pg.get_by_title('Modo lista').bounding_box()
            await pg.evaluate('([x,y,w,h])=>__highlight(x,y,w,h,8)', [a['x'], a['y'], b_['x'] + b_['width'] - a['x'], a['height']])
            await espera(2.6); await r.soltar()
            await r.clicar(pg.get_by_title('Modo lista'), ms=700); await espera(1.2)
            await pg.mouse.wheel(0, 700); await espera(1.6); await pg.mouse.wheel(0, -700); await espera(1.0)
            await r.clicar(pg.get_by_title('Modo carrossel'), ms=700)
        await r.cena(5, c5)
        async def c6():
            a = await pg.get_by_role('button', name='Atividade anterior').bounding_box()
            b_ = await pg.get_by_role('button', name='Próxima atividade').bounding_box()
            await pg.evaluate('([x,y,w,h])=>__highlight(x,y,w,h,10)', [a['x'], a['y'], b_['x'] + b_['width'] - a['x'], a['height']])
            await espera(1.6); await r.soltar()
            await r.clicar(pg.get_by_role('button', name='Próxima atividade'), ms=500); await espera(1.4)
            await r.clicar(pg.get_by_role('button', name='Atividade anterior'), ms=500)
        await r.cena(6, c6)

        # ---------- Demo 1 ----------
        async def c7():
            await ir_para(A1); await espera(0.5); await destacar_cab(A1, int(DUR[7] * 1000) - 1500)
        await r.cena(7, c7)
        async def c8(): await espera(2.2); await r.clicar(await btn('Hoje'), ms=900)
        await r.cena(8, c8)
        async def c9(): await espera(2.5); await r.clicar(await btn('30 min'), ms=900)
        await r.cena(9, c9)
        async def c10(): await espera(1.8); await arrastar(0.35)
        await r.cena(10, c10)
        async def c11():
            alvo = await txt('Concluir atividade ao registrar'); await r.destacar(alvo.locator('xpath=..'), 2400, pad=10); await r.soltar()
        await r.cena(11, c11)
        async def c12(): await espera(1.2); await registrar()
        await r.cena(12, c12)
        await sucesso()
        async def c13(): await espera(1.0)
        await r.cena(13, c13)

        # ---------- Demo 2 ----------
        async def c14():
            await ir_para(A1); await espera(0.8)
            rl = await txt('Realizado:'); await r.destacar(rl, 2800, pad=8); await r.soltar()
        await r.cena(14, c14)
        async def c15():
            await espera(0.8); await r.clicar(await btn('Hoje'), ms=700); await espera(0.8); await r.clicar(await btn('30 min'), ms=700)
        await r.cena(15, c15)
        async def c16(): await espera(1.2); await arrastar(1.0); await espera(0.8); await chavinha()
        await r.cena(16, c16)
        async def c17(): await espera(0.4); await registrar()
        await r.cena(17, c17)
        await sucesso()
        async def c18(): await espera(1.0)
        await r.cena(18, c18)

        # ---------- Demo 3 ----------
        async def c19():
            await espera(1.5); await ir_para(A3); await espera(0.6)
            rl = await txt('Planejado:'); await r.destacar(rl, 2600, pad=8); await r.soltar()
        await r.cena(19, c19)
        async def c20():
            await espera(0.6); await r.clicar(await btn('Hoje'), ms=700); await espera(0.8); await r.clicar(await btn('60 min'), ms=700)
            await espera(0.8); await arrastar(0.8)
        await r.cena(20, c20)
        async def c21():
            sel = await vis(pg, pg.locator('select')); await sel.scroll_into_view_if_needed()
            await r.destacar(sel, 2500, pad=10); await r.soltar()
            await r.clicar(sel, destaque=False); await espera(1.8); await pg.keyboard.press('Escape')
            await sel.select_option(label='Outro motivo autorizado'); await espera(1.0)
            ta = await vis(pg, pg.locator('textarea')); await ta.scroll_into_view_if_needed()
            await r.clicar(ta, ms=500)
            await ta.press_sequentially('Tecido mais difícil de trabalhar do que o normal.', delay=70)
        await r.cena(21, c21)
        async def c22(): await espera(0.3); await registrar()
        await r.cena(22, c22)
        await sucesso()
        async def c23(): await espera(1.0)
        await r.cena(23, c23)

        # ---------- Demo 4 ----------
        async def c24():
            await espera(1.0); await ir_para(A4); await espera(0.6)
            caixa = await txt('Fora de sequência'); await r.destacar(caixa.locator('xpath=..'), int(DUR[24] * 1000) - 2500, pad=10); await r.soltar()
        await r.cena(24, c24)
        async def c25():
            await espera(2.2); await r.clicar(await btn('Hoje'), ms=700); await espera(0.8); await r.clicar(await btn('15 min'), ms=700)
            await espera(0.6); await arrastar(0.5)
        await r.cena(25, c25)
        async def c26():
            sel = await vis(pg, pg.locator('select')); await sel.scroll_into_view_if_needed()
            await r.clicar(sel, ms=1500); await espera(2.0); await pg.keyboard.press('Escape')
            await sel.select_option(label='Sequência liberada pelo gestor')
        await r.cena(26, c26)
        async def c27(): await espera(0.3); await registrar()
        await r.cena(27, c27)
        await sucesso()
        async def c28(): await espera(1.0)
        await r.cena(28, c28)

        # ---------- Fechamento ----------
        async def c29(): await espera(2.2); await r.clicar(pg.get_by_role('button', name='Sair', exact=True), ms=1200)
        await r.cena(29, c29)
        async def c30(): await pg.evaluate("__titleShow('RESUMO','Nome · Senha · Hoje · Tempo<br>Quanto ficou pronto · Botão amarelo · Sair','')")
        await r.cena(30, c30)

        await espera(1.0)
        fim = r.agora(); vid = pg.video
        await ctx.close(); await b.close()
        json.dump({'tempos': r.tempos, 'fim': fim, 'video': await vid.path()}, open('rec/tempos.json', 'w'), indent=1)
        print('ok', round(fim, 1))

if __name__ == '__main__':
    asyncio.run(main())
