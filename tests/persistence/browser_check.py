# Manual browser check (needs Python Playwright). Run from the project root.
from playwright.sync_api import sync_playwright
import subprocess
js = subprocess.check_output(['node','--input-type=module','-e',"import {bundle} from './tests/persistence/harness.mjs'; process.stdout.write(await bundle())"]).decode()
with sync_playwright() as p:
    ctx = p.chromium.launch().new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    ctx.route('http://bb.test/**', lambda r: r.fulfill(body='<!doctype html><title>t</title>', content_type='text/html'))
    def page():
        pg = ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto('http://bb.test/'); boot(pg); assert not errs, errs; return pg
    def boot(pg):
        pg.add_script_tag(content=js)
        pg.evaluate("""()=>{['move','resize','rotate'].forEach(i=>new BarItem(i)); let s=S.readConfig('toolbars'); if(s) BARS.stored=s; S.setConfigBase('toolbars',BARS.stored);
          window.bar=new Toolbar('t',{id:'t',children:['move','resize','rotate']}); window.pn=new Panel('color',{name:'c',toolbars:[]});}""")
    a=page(); b=page()
    a.evaluate("()=>{let [x,y]=bar.children; bar.children.splice(0,2,y,x); bar.update(true).save(); pn.moveTo('hidden')}")
    b.evaluate("()=>savePanelCustomization()")
    a.close(); b.close(); c=page()
    print('restart + 2 tab:', c.evaluate("[bar.children.map(i=>i.id).join(), pn.slot]"))
    c.reload(); boot(c); print('reload:', c.evaluate("[bar.children.map(i=>i.id).join(), pn.slot]"))
