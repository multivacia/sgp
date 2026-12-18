"""Grava o vídeo demo de "Meus apontamentos": entrada real no Kiosk do SGP+, botão "Meus apontamentos"
injetado SÓ no navegador da gravação (nenhuma alteração no SGP+) e a tela demo
(docs/treinamento/demo/meus-apontamentos, servida em DEMO_URL). Modo 'vídeo primeiro' com marcadores.

Pré-requisitos: base no snapshot sgp_pos_video2 (./reset_db.sh sgp_pos_video2) e a demo servida:
  python3 -m http.server 5180 --bind 127.0.0.1 -d ../demo/meus-apontamentos
"""
import os
os.environ.setdefault('AUDIO_DIR', 'audio_meus')
import asyncio, json, re, shutil
from playwright.async_api import async_playwright
from gravar_kiosk import Rec, OVERLAY_JS, vis, W, H, BASE, cred

OUT = 'rec_meus'
DEMO_URL = os.environ.get('DEMO_URL', 'http://127.0.0.1:5180/?inicio=fechado')
PAUSA = 1.0

INJETAR_BOTAO = """(url) => {
  if (document.getElementById('__meus')) return;
  const ref = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+ Extra esteira');
  const novo = ref.cloneNode(true);
  novo.id = '__meus'; novo.textContent = 'Meus apontamentos';
  novo.addEventListener('click', () => { location.href = url; });
  ref.parentNode.insertBefore(novo, ref);
}"""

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
        espera = lambda s: pg.wait_for_timeout(int(s * 1000))

        async def preparar_pagina():
            await pg.evaluate(OVERLAY_JS)
            await pg.evaluate("""() => { for (const e of document.querySelectorAll('body *'))
                if (e.children.length===0 && /Desenvolvimento/.test(e.textContent)) e.textContent = e.textContent.replace(/\\s*·\\s*Desenvolvimento/,''); }""")

        async def clicar(el, nome, ms=800):
            m(nome); await r.clicar(el, ms=ms); await espera(PAUSA)

        async def destacar(el, nome, ms=1500, pad=8):
            m(nome); await r.destacar(el, ms, pad=pad); await r.soltar(); await espera(0.3)

        await pg.goto(f'{BASE}/app/kiosk'); await pg.wait_for_load_state('networkidle')
        await preparar_pagina()
        # clarão de sincronia (cortado na mixagem)
        await espera(0.5)
        await pg.evaluate("()=>{const d=document.createElement('div');d.id='__flash';d.style.cssText='position:fixed;inset:0;background:#fff;z-index:2147483647';document.body.appendChild(d)}")
        m('sync'); await espera(0.4)
        await pg.evaluate("()=>document.getElementById('__flash').remove()"); await espera(0.3)

        await pg.evaluate("__titleShow('SGP · MODO FÁBRICA · PRÉVIA','Consultar meus<br>apontamentos','Nova tela em validação')")
        m('titulo'); await espera(2.0); await pg.evaluate('__titleHide()'); await espera(0.8)

        # Entrada real no Kiosk
        await clicar(pg.get_by_text('João', exact=True).first, 'nome', ms=900)
        for d in cred['KIOSK_PIN']:
            await r.clicar(pg.get_by_role('button', name=d, exact=True), destaque=False); await espera(0.25)
        await vis(pg, pg.get_by_role('button', name='+ Extra esteira'))
        await espera(1.2)
        await pg.evaluate(INJETAR_BOTAO, DEMO_URL); await espera(0.4)
        # clique que navega: sem remover o destaque depois (a página já terá mudado)
        m('botao'); bb = await r.destacar(pg.locator('#__meus'), 1200)
        await r.mover(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await espera(0.2)
        await pg.mouse.down(); await espera(0.09); await pg.mouse.up()

        # Tela demo
        await pg.wait_for_url(re.compile(r'5180'), wait_until='networkidle'); await espera(0.6)
        await preparar_pagina(); await espera(0.6)
        await destacar(pg.locator('#resumo'), 'resumo', 2600, pad=10)
        a = await pg.locator('#f-de').bounding_box(); b_ = await pg.locator('#f-ate').bounding_box()
        m('periodo')
        await pg.evaluate('([x,y,w,h])=>__highlight(x,y,w,h,8)', [a['x'], a['y'] - 24, b_['x'] + b_['width'] - a['x'], a['height'] + 24])
        await espera(2.2); await r.soltar(); await espera(0.3)
        m('de_muda'); await r.clicar(pg.locator('#f-de'), ms=900)
        await pg.locator('#f-de').fill('2026-12-15')
        await pg.locator('#f-de').dispatch_event('change'); await espera(1.6)
        lista = pg.locator('.lista')
        bb = await lista.bounding_box()
        m('lista'); await pg.evaluate('([x,y,w,h])=>__highlight(x,y,w,h,0)', [bb['x'] + 24, bb['y'] + 8, bb['width'] - 58, 300])
        await espera(2.5); await r.soltar(); await espera(0.4)
        m('os_escolhe'); await r.clicar(pg.locator('#f-os'), ms=900)
        await pg.keyboard.press('Escape'); await pg.locator('#f-os').select_option('OS 7764'); await espera(2.0)
        await clicar(pg.locator('#f-limpar'), 'limpar', ms=900)
        await espera(0.6)
        await clicar(pg.locator('[data-alternar="OS 7764|setup da máquina de costura eletrônica"]').locator('svg'), 'abre1', ms=900)
        m('abriu1')
        await destacar(pg.locator('[data-chave="OS 7764|setup da máquina de costura eletrônica"] .apontamento').first.locator('xpath=..'), 'abriu1_destaque', 3500, pad=6)
        await clicar(pg.locator('[data-alternar="OS 7721|Instalação Carpete no carro"]').locator('svg'), 'abre2', ms=700)
        m('abriu2')
        await destacar(pg.locator('[data-chave="OS 7721|Instalação Carpete no carro"] .apontamento').first.locator('xpath=..'), 'abriu2_destaque', 3500, pad=6)
        await clicar(pg.locator('[data-alternar="OS 7712|Montar Laterais dianteiras"]').locator('svg'), 'abre3', ms=700)
        antes = pg.locator('[data-chave="OS 7712|Montar Laterais dianteiras"] .apontamento').last
        await antes.scroll_into_view_if_needed(); await espera(0.5)
        m('abriu3'); await r.destacar(antes, 3500, pad=6); await r.soltar(); await espera(0.5)
        m('voltar'); await r.destacar(pg.locator('[data-acao="voltar"]'), 1800, pad=8); await r.soltar(); await espera(0.6)
        await pg.evaluate("__titleShow('LEMBRE','Sempre informe<br>quanto ficou pronto','Em todo apontamento')")
        m('resumo_final'); await espera(2.0)

        fim = r.agora(); vid = pg.video
        await ctx.close(); await b.close()
        json.dump({'marcas': r.marcas, 'fim': fim, 'video': await vid.path()}, open(f'{OUT}/marcas.json', 'w'), indent=1)
        print('ok', round(fim, 1))

asyncio.run(main())
