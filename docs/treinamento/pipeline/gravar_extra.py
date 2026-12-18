"""Grava o vídeo 2 (Extra esteira e Outra atividade) no modo 'vídeo primeiro':
as ações seguem um ritmo próprio e cada uma deixa um marcador. A narração é encaixada depois, no montar_sync.py."""
import os
os.environ.setdefault('AUDIO_DIR', 'audio_extra')
import asyncio, json, re, shutil
from playwright.async_api import async_playwright
from gravar_kiosk import Rec, OVERLAY_JS, vis, W, H, BASE, cred

OUT = 'rec_extra'
PAUSA = 1.0  # respiro padrão entre ações (a mixagem congela a imagem se a fala precisar de mais tempo)

async def main():
    shutil.rmtree(OUT, ignore_errors=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--lang=pt-BR'], env={**os.environ, 'LANG': 'pt_BR.UTF-8', 'LANGUAGE': 'pt_BR', 'LC_ALL': 'pt_BR.UTF-8'})
        ctx = await b.new_context(viewport={'width': W, 'height': H}, locale='pt-BR',
                                  extra_http_headers={'Accept-Language': 'pt-BR'},
                                  record_video_dir=OUT, record_video_size={'width': W, 'height': H})
        await ctx.route(re.compile(r'.*api\.dicebear\.com.*'), lambda r: r.fulfill(
            status=200, content_type='image/svg+xml', body='<svg xmlns="http://www.w3.org/2000/svg"/>'))
        pg = await ctx.new_page()
        r = Rec(pg)
        m = r.marca
        await pg.goto(f'{BASE}/app/kiosk'); await pg.wait_for_load_state('networkidle')
        await pg.evaluate(OVERLAY_JS)
        await pg.evaluate("""() => { for (const e of document.querySelectorAll('body *'))
            if (e.children.length===0 && /Desenvolvimento/.test(e.textContent)) e.textContent = e.textContent.replace(/\\s*·\\s*Desenvolvimento/,''); }""")

        espera = lambda s: pg.wait_for_timeout(int(s * 1000))
        # clarão de sincronia: alinha o relógio dos marcadores com o vídeo gravado
        await espera(0.5)
        await pg.evaluate("()=>{const d=document.createElement('div');d.id='__flash';d.style.cssText='position:fixed;inset:0;background:#fff;z-index:2147483647';document.body.appendChild(d)}")
        m('sync'); await espera(0.4)
        await pg.evaluate("()=>document.getElementById('__flash').remove()"); await espera(0.3)
        dlg = pg.get_by_role('dialog')
        dbtn = lambda nome: vis(pg, dlg.get_by_role('button', name=nome, exact=True))

        async def clicar(el, nome, ms=800):
            m(nome); await r.clicar(el, ms=ms); await espera(PAUSA)

        async def destacar(el, nome, ms=1500, pad=8):
            m(nome); await r.destacar(el, ms, pad=pad); await r.soltar(); await espera(0.3)

        async def sucesso(nome):
            await vis(pg, pg.get_by_text('Apontamento registrado', exact=False), tentativas=20)
            m(nome); await espera(2.5)

        # Abertura
        await pg.evaluate("__titleShow('SGP · MODO FÁBRICA','Marcar trabalho que não<br>está na sua lista','Extra esteira e Outra atividade')")
        m('titulo'); await espera(2.0); await pg.evaluate('__titleHide()'); await espera(0.8)

        # Entrada
        await clicar(pg.get_by_text('João', exact=True).first, 'nome', ms=900)
        for d in cred['KIOSK_PIN']:
            await r.clicar(pg.get_by_role('button', name=d, exact=True), destaque=False); await espera(0.25)
        await espera(1.5)
        a = await pg.get_by_role('button', name='+ Extra esteira').bounding_box()
        b_ = await pg.get_by_role('button', name='+ Outra atividade').bounding_box()
        m('botoes')
        await pg.evaluate('([x,y,w,h])=>__highlight(x,y,w,h,8)', [a['x'], a['y'], b_['x'] + b_['width'] - a['x'], a['height']])
        await espera(2.0); await r.soltar(); await espera(0.5)

        # Parte 1: Extra esteira
        await destacar(pg.get_by_role('button', name='+ Extra esteira'), 'extra_destaque', 2000)
        await clicar(pg.get_by_role('button', name='+ Extra esteira'), 'extra_clique')
        sel = await vis(pg, dlg.locator('select'))
        await clicar(sel, 'desc_clique')
        await pg.keyboard.press('Escape'); await sel.select_option(label='Organização/Limpeza'); m('desc_escolhida'); await espera(1.2)
        await clicar(await dbtn('Hoje'), 'hoje1', ms=600)
        await clicar(await dbtn('30 min'), 'min30', ms=600)
        ta = await vis(pg, dlg.locator('textarea'))
        m('obs'); await r.clicar(ta, ms=600); await ta.press_sequentially('Limpeza da bancada de corte', delay=65); await espera(PAUSA)
        await clicar(await dbtn('Continuar'), 'continuar1')
        await destacar(await vis(pg, dlg.locator('dl')), 'resumo1', 1800, pad=10)
        await destacar(await dbtn('Voltar'), 'voltar1', 1500)
        await clicar(await dbtn('Confirmar apontamento'), 'confirmar1', ms=1000)
        await sucesso('sucesso1')

        # Parte 2: Outra atividade
        await vis(pg, pg.get_by_role('button', name='+ Outra atividade'))
        await espera(0.5)
        await destacar(pg.get_by_role('button', name='+ Outra atividade'), 'outra_destaque', 2000)
        await clicar(pg.get_by_role('button', name='+ Outra atividade'), 'outra_clique')
        campo = await vis(pg, dlg.locator('input[placeholder^="Digite ao menos"]'))
        await destacar(campo, 'busca', 1500)
        m('digita'); await r.clicar(campo, ms=500); await campo.press_sequentially('7757', delay=220); await espera(2.0)
        item = await vis(pg, dlg.get_by_text('costura da borda e Fechamento do volante'))
        await clicar(item, 'item_clique', ms=1200)
        cab = await vis(pg, dlg.get_by_text('OS 7757', exact=False))
        await destacar(cab.locator('xpath=..'), 'item_confere', 1800, pad=6)
        await espera(0.8)
        await clicar(await dbtn('Hoje'), 'hoje2', ms=600)
        await clicar(await dbtn('45 min'), 'min45', ms=600)
        sel = await vis(pg, dlg.locator('select'))
        await destacar(sel, 'motivo_destaque', 1500)
        await clicar(sel, 'motivo_clique', ms=600)
        await pg.keyboard.press('Escape'); await sel.select_option(label='Substituição por ausência'); m('motivo_escolhido'); await espera(1.5)
        await clicar(await dbtn('Continuar'), 'continuar2')
        await destacar(await vis(pg, dlg.locator('dl')), 'resumo2', 1800, pad=10)
        await clicar(await dbtn('Confirmar apontamento'), 'confirmar2', ms=1000)
        await sucesso('sucesso2')

        # Fechamento
        await clicar(pg.get_by_role('button', name='Sair', exact=True), 'sair', ms=1000)
        m('saiu'); await espera(1.5)
        await pg.evaluate("__titleShow('RESUMO','Fora do carro → Extra esteira<br>Não era sua → Outra atividade','Escolha · Hoje · Tempo · Continuar · Confirmar')")
        m('resumo_final'); await espera(2.0)

        fim = r.agora(); vid = pg.video
        await ctx.close(); await b.close()
        json.dump({'marcas': r.marcas, 'fim': fim, 'video': await vid.path()}, open(f'{OUT}/marcas.json', 'w'), indent=1)
        print('ok', round(fim, 1))

asyncio.run(main())
