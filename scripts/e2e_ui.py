# Usage: python scripts/e2e_ui.py [images montage pdf duplicates watermark progress tts download]
# Requires a production build (cd frontend && npm run build). Opens a real window.
"""Drives every tool page of the production build in a real pywebview window against the real backend.
Native dialogs are replaced in-page with fixed test paths; everything else goes through the UI."""
import json, os, subprocess, sys, tempfile, time, traceback
from pathlib import Path

sys.path.insert(0, ".")
os.environ["APPDATA"] = tempfile.mkdtemp(prefix="e2e_appdata_")  # keeps test jobs out of the user's history
import fitz, numpy as np
from PIL import Image, ImageDraw
import webview
from backend.bridge.api import Api
from backend.bridge.events import EventBus
from backend.core.paths import resource_path
from backend.core.settings import Settings

ONLY = set(sys.argv[1:])  # optional subset of scenarios

tmp = Path(tempfile.mkdtemp(prefix="e2e_"))
out = tmp / "out"; out.mkdir()
src = tmp / "conv"; src.mkdir()
for i in range(4):
    Image.new("RGBA", (120, 90), (i * 60, 100, 200, 255)).save(src / f"c{i}.png")
pdfs = []
for name, n in (("a.pdf", 2), ("b.pdf", 1)):
    d = fitz.open()
    for k in range(n):
        d.new_page().insert_text((50, 80), f"{name}-{k+1}")
    d.save(str(tmp / name)); d.close(); pdfs.append(str(tmp / name))
imgs = tmp / "imgs"; imgs.mkdir()
rng = np.random.default_rng(3)
base = Image.new("RGB", (256, 256), "white"); dr = ImageDraw.Draw(base)
for _ in range(25):
    x, y = rng.integers(0, 200, 2); w, h = rng.integers(10, 60, 2)
    dr.rectangle([int(x), int(y), int(x + w), int(y + h)], fill=tuple(int(c) for c in rng.integers(0, 255, 3)))
base.save(imgs / "orig.png"); base.resize((128, 128)).save(imgs / "small.jpg")
Image.new("RGB", (256, 256), "navy").save(imgs / "other.png")
wm = np.full((240, 320, 3), 140, np.uint8); wm[100:130, 120:220] = (40, 40, 220)
Image.fromarray(wm).save(tmp / "wm.png")

settings = Settings(tmp / "settings.json"); settings.update({"outputDir": str(out), "language": "pl"})
bus = EventBus(); api = Api(bus, settings)
win = webview.create_window("e2e-tools", url=str(resource_path("frontend", "dist", "index.html")), js_api=api, width=1400, height=950)
api._attach_window(win)
report = {}

HELPERS = r"""
window.__t = {
  btn(text){ const all=[...document.querySelectorAll('.app-workspace button')]; return all.find(b => b.textContent.trim() === text) || all.find(b => b.textContent.includes(text)); },
  click(text){ const b = this.btn(text); if(!b) throw new Error('no button ' + text); b.click(); return true; },
  run(){ const b = [...document.querySelectorAll('.app-workspace button')].filter(b => b.querySelector('kbd') || /Ctrl/.test(b.textContent)).pop(); if(!b || b.disabled) throw new Error('no run button'); b.click(); return true; },
  enter(el){ el.focus(); el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); el.form && el.form.requestSubmit(); return true; },
  has(text){ return document.body.innerText.includes(text); },
  setValue(el, value){ const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(el, value); el.dispatchEvent(new Event('input',{bubbles:true})); return true; },
  stub(ns, method, value){ window.pywebview.api[ns][method] = () => Promise.resolve(value); return true; }
};
true
"""


def js(code):
    return win.evaluate_js(code)


def wait(cond, timeout=30, step=0.25):
    end = time.time() + timeout
    while time.time() < end:
        try:
            if js(cond):
                return True
        except Exception:
            pass
        time.sleep(step)
    return False


def goto(route):
    js(f"location.hash = '/{route}'"); time.sleep(0.8); js(HELPERS)


def want(name):
    return not ONLY or name in ONLY


def scenario(w):
    try:
        wait("!!document.querySelector('.home-tools')", 20); js(HELPERS)

        if want("images"):
            goto("image_tools")
            js(f"__t.stub('dialogs','open_files', {json.dumps([str(p) for p in sorted(src.glob('*.png'))])})"); js("__t.click('Przeglądaj')")
            wait("document.querySelectorAll('.ui-strip-item').length === 4", 10); time.sleep(1)
            # The first picture is cropped to 3:2 and turned, the others stay as they are.
            for label in ("Kadruj", "3:2", "Zatwierdź"):
                js(f"__t.click('{label}')"); time.sleep(0.4)
            js("document.querySelector('[aria-label=\"Obróć o 90° w prawo\"]').click(); true"); time.sleep(1.5)
            js("__t.run()")
            wait("__t.has('Zapisano 4 obrazy')", 30)
            report["images"] = {p.name: Image.open(p).size for p in sorted(out.glob("c*"))}

        if want("montage"):
            # The browser engine cannot play the second film, so it is shown in converted pieces.
            films = [str(tmp / "wide.mp4"), str(tmp / "tall.avi")]
            for path, size, codec in zip(films, ("640x360", "360x640"), ("libx264", "mpeg4")):
                subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"testsrc=s={size}:d=6:r=25", "-f", "lavfi", "-i", "sine=duration=6",
                                "-c:v", codec, "-pix_fmt", "yuv420p", path], check=True)
            goto("montage")
            js(f"__t.stub('dialogs','open_files', {json.dumps(films)})"); js("__t.click('Przeglądaj')")
            wait("document.querySelectorAll('.is-clip').length === 2", 20)
            played = []
            for i in range(2):
                js(f"document.querySelectorAll('.is-clip')[{i}].click(); true")
                wait("(document.querySelector('.ui-film video')?.readyState ?? 0) >= 2", 20)
                js("document.querySelector('.ui-film video').muted = true; document.querySelector('.ui-film-play').click(); true"); time.sleep(1.5)
                played.append(js("(() => { const v = document.querySelector('.ui-film video'); return [v.videoWidth, v.videoHeight, Math.round(v.currentTime * 10) / 10]; })()"))
                js("document.querySelector('.ui-film-play').click(); true")
            js("__t.run()")
            wait("__t.has('Zapisano film')", 60)
            saved = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height:format=duration", "-of", "csv=p=0", str(out / "wide_montage.mp4")],
                                   stdout=subprocess.PIPE, text=True).stdout.split()
            report["montage"] = {"played": played, "saved": saved}

        if want("pdf"):
            goto("pdf")
            js(f"__t.stub('dialogs','open_files', {json.dumps(pdfs)})"); js("__t.click('Przeglądaj')")
            wait("__t.has('str. 2')", 20); time.sleep(0.5)
            js("__t.run()")
            wait("__t.has('Połączono 3 strony')", 20)
            report["pdf"] = {p.name: len(fitz.open(p)) for p in out.glob("*.pdf")}

        if want("duplicates"):
            goto("duplicates")
            js(f"__t.stub('dialogs','open_folder', {json.dumps(str(imgs))})"); js("__t.click('Przeglądaj')"); time.sleep(0.5)
            js("__t.run()")
            found = wait("__t.has('1 grupa')", 30)
            report["duplicates"] = found and js("[...document.querySelectorAll('.app-workspace img')].length")

        if want("watermark"):
            goto("watermark")
            js(f"__t.stub('dialogs','open_files', {json.dumps([str(tmp / 'wm.png')])})"); js("__t.click('Przeglądaj')")
            wait("!!document.querySelector('.app-workspace canvas')", 10); time.sleep(0.5)
            js("""(() => { const c=document.querySelector('.app-workspace canvas'); const r=c.getBoundingClientRect();
              const ev=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:r.left+x*r.width,clientY:r.top+y*r.height,pointerId:1,buttons:1}));
              ev('pointerdown',0.36,0.48); for(let i=0;i<=20;i++) ev('pointermove',0.36+i*0.016,0.48); ev('pointerup',0.7,0.48); return true; })()""")
            time.sleep(0.3); js("__t.run()")
            wait("__t.has('Wróć do maski')", 30); time.sleep(0.5)
            js("__t.run()"); time.sleep(1.5)
            cleaned = [p for p in out.glob("wm*")]
            if cleaned:
                arr = np.array(Image.open(cleaned[0]).convert("RGB")).astype(int)
                report["watermark"] = f"pixel diff from background: {int(np.abs(arr[115, 170] - 140).max())}"
            else:
                report["watermark"] = "not saved: " + js("document.querySelector('.ui-wb-footer').innerText")

        if want("progress"):
            goto("progress")
            js("__t.run()")
            saved = wait("__t.has('Grafika zapisana')", 30)
            report["progress"] = saved and {p.name: Image.open(p).size for p in out.glob("*.png") if not p.name.startswith("wm")}

        if want("tts"):
            goto("tts")
            js("__t.setValue(document.querySelector('.app-workspace textarea'), 'To jest test nowego interfejsu.')")
            wait("!__t.has('Wczytywanie głosów')", 20); time.sleep(0.5)
            js("__t.run()")
            ok = wait("__t.has('Nagranie zapisane')", 40)
            report["tts"] = ok and [p.name for p in out.glob("*.mp3")]

        if want("download"):
            goto("download")
            js("__t.setValue(document.querySelector('.app-workspace input'), 'https://www.youtube.com/watch?v=jNQXAC9IVRw')"); time.sleep(0.3)
            js("__t.enter(document.querySelector('.app-workspace input'))")
            probed = wait("__t.has('Me at the zoo')", 40); time.sleep(0.5)
            js("__t.run()")
            dl = wait("__t.has('Pokaż w folderze')", 90)
            report["download"] = probed and dl and [p.name for p in out.iterdir() if p.suffix in (".mp4", ".mkv", ".webm")]

        goto("home")
        report["home_recent"] = js("document.querySelector('.home-recent')?.innerText")
    except Exception:
        report["error"] = traceback.format_exc()
    finally:
        w.destroy()


webview.start(scenario, win, http_server=True)
api._shutdown()
print(json.dumps(report, indent=1, ensure_ascii=False, default=str))
