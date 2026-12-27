let e,t;const n=e=>new Uint8Array(e);function r(e){let t=new XMLHttpRequest;if(t.open(`GET`,e,!1),t.responseType=`arraybuffer`,t.send(),t.status!==200)throw Error(`storage: `+e);return n(t.response)}async function i(){if(t)return;let e=await(await fetch(`/_rt/tesseract.js`)).text(),n=URL.createObjectURL(new Blob([e+`
export default TesseractCore`],{type:`text/javascript`})),r=(await import(
/* @vite-ignore */
n)).default;URL.revokeObjectURL(n),t={T:await r({wasmBinary:await(await fetch(`/_rt/tesseract.wasm`)).arrayBuffer(),print(){},printErr(){}}),langs:``};for(let e of[`ara`,`eng`])t.T.FS.writeFile(`/${e}.traineddata`,o.FS.readFile(`/app/fynx/assets/tessdata/${e}.traineddata`))}function a(e,n,r){let{T:i}=t;if(t.langs!==n){if(t.api?.End(),t.api=new i.TessBaseAPI,t.api.Init(`/`,n,i.OEM_LSTM_ONLY))throw Error(`OCR did not start`);t.langs=n}let a=t.api,o=i._malloc(e.length);a.SetPageSegMode(r),a.SetVariable(`user_defined_dpi`,`300`),i.HEAPU8.set(e,o);let s=i._pixReadMem(o,e.length);i._free(o),a.SetImage(s),a.Recognize(null);let c=a.GetTSVText(0);return a.Clear(),i._pixDestroy((e=>(i.setValue(e,i.getPointer?i.getPointer(s):s.ptr||s,`i32`),e))(i._malloc(4))),c}let o,s=/* @__PURE__ */ new Map,c=0;async function l(e){let t=[];for(let[n,r,i]of e){let e=i.toJs?i.toJs():i;t.push([n,r,e.slice?e.slice():e])}if(e.destroy?.(),!t.length)return;let n=++c;await new Promise((e,r)=>{s.set(n,t=>t?r(Error(t)):e()),postMessage({disk:n,ch:t},t.map(e=>e[2].buffer).filter(e=>e.byteLength))})}async function u(t){let i=e=>postMessage({boot:e}),{loadPyodide:s}=await import(
/* @vite-ignore */
new URL(`/_rt/pyodide/pyodide.mjs`,location.origin).href);i(.05);let c=async e=>{let t=await fetch(`/_rt/`+e).catch(()=>null);return t?.ok?t.arrayBuffer():null},[u,d,f]=await Promise.all([s({indexURL:`/_rt/pyodide/`}),c(`base.zip`).then(e=>e||c(`site.zip`)),fetch(`/_app/payload.zip`).then(e=>e.arrayBuffer())]);o=u,i(.35);let p=o.runPython(`import site;site.getsitepackages()[0]`);o.unpackArchive(n(d),`zip`,{extractDir:p}),o.globals.set(`_rest`,e=>{o.FS.writeFile(`/tmp/r.zip`,r(`/_rt/${e}.zip`))}),o.runPython(`
import importlib.util, json, os, sys, zipfile
class _Rest:
    def __init__(self, at):
        self.at, p = at, os.path.join(at, 'fynx_rest.json')
        self.names = json.load(open(p)) if os.path.exists(p) else {}
    def find_spec(self, name, path=None, target=None):
        g = self.names.get(name) if path is None else None
        if not g:
            return None
        self.names = {k: v for k, v in self.names.items() if v != g}
        _rest(g)
        with zipfile.ZipFile('/tmp/r.zip') as z:
            z.extractall(self.at)
        os.remove('/tmp/r.zip')
        importlib.invalidate_caches()
        return importlib.util.find_spec(name)
sys.meta_path.append(_Rest(${JSON.stringify(p)}))`),i(.55),o.FS.writeFile(`/tmp/a.zip`,n(f)),o.runPython(`
import os, sys, zipfile
os.environ['TZ'] = ${JSON.stringify(Intl.DateTimeFormat().resolvedOptions().timeZone||`UTC`)}
with zipfile.ZipFile('/tmp/a.zip') as z:
    z.extractall('/app', [n for n in z.namelist() if not n.startswith('fynx/web/')])
os.remove('/tmp/a.zip')
sys.path.insert(0, '/app')
sys.dont_write_bytecode = True`),i(.6),e=o.pyimport(`fynx.mobile`);let m=e.start({read:e=>r(`/_store/`+e.split(`/`).map(encodeURIComponent).join(`/`)),progress:e=>postMessage({job:e}),cancelled:e=>r(`/_flag/`+e)[0]===49,ocr:a},t);i(.95),await l(m),postMessage({ready:1})}const d=[];let f=!1;async function p(){if(!f){for(f=!0;d.length;){let t=d.shift();try{if(t.index){let t=e.index();await l(e.flush()),postMessage({indexed:t});continue}let r=await e.handle(t.method,t.path,JSON.stringify(t.headers),o.toPy(n(t.body||0))),[a,s,c]=r,u=(c.toJs?c.toJs():c).slice();for(r.destroy(),await l(e.flush()),postMessage({id:t.id,status:a,headers:JSON.parse(s),body:u.buffer},[u.buffer]);!d.length&&e.waiting();)e.needs_ocr()&&await i(),e.work(),await l(e.flush()),postMessage({job:null}),await new Promise(e=>setTimeout(e))}catch(e){postMessage(t.id?{id:t.id,fail:String(e?.message||e).slice(-600)}:{indexed:!1})}}f=!1}}onmessage=async({data:e})=>{if(e.ack)s.get(e.ack)?.(e.error),s.delete(e.ack);else if(e.start)try{await u(e.start)}catch(e){postMessage({dead:String(e?.message||e).slice(-900)})}else d.push(e),p()};