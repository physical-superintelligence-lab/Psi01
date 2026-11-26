"""Build the data for the web's interactive VLM-steerability figure.

Arrow geometry comes from the paper figure (vector PDF -> SVG via pdftocairo), so the web shows exactly the paper's
paths (FK wrist start, reach path, same gain/compression). Photos come from the saved samples (320x240, sharper than
the PDF's 205x113 copies). Correctness is recomputed from the decoded actions with the paper's rule (hand whose wrist
moves most over the first 24 steps).
usage: pdftocairo -svg overleaf-psix/figures/vlm_steerability.pdf fig.svg
       python tools/vlm_steer_data.py fig.svg ../psix_vlm_steering_analysis/h9_vlm_eval assets/img/vlmsteer steer.json
       then wrap steer.json as `window.VLM_STEER = ...;` in assets/js/vlm-steer-data.js (needs numpy, opencv, Pillow)
"""
import base64, io, json, re, sys
import numpy as np, cv2
from PIL import Image

svg_path, E, OUT_IMG, OUT_JSON = sys.argv[1:5]
svg = open(svg_path).read()
KEYS = ["psi0_ego390k", "c30_egodex130k", "ours_humanoid100k"]
SC = {"pnp": "basket", "pnp_trash": "table"}
TOP = 130  # rows of the 640x480 frame the paper crops away (65 at 320x240)

# ---- panel photos placed in the figure: (source id, box)
sources = {m.group(1): (int(m.group(2)), int(m.group(3)), m.group(4)) for m in
           re.finditer(r'<image id="(source-\d+)" x="0" y="0" width="(\d+)" height="(\d+)" xlink:href="data:image/png;base64,([^"]+)"', svg)}
panels = []
for m in re.finditer(r'<use xlink:href="#(source-\d+)" transform="matrix\(([-\d.]+), 0, 0, ([-\d.]+), ([-\d.]+), ([-\d.]+)\)"/>', svg):
    sid, s, _, tx, ty = m.group(1), *map(float, m.groups()[1:])
    w, h, b64 = sources[sid]
    if w < 200: continue                                  # goal thumbnails
    panels.append(dict(sid=sid, box=(tx, ty, w * s, h * s), img=np.asarray(Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB"))))

# ---- arrows: round-capped 2-px red/blue polylines (paths) and their 3-point heads
COL = {"83.920288%": "LL", "83.898926%": "LL", "12.156677%": "RR", "12.199402%": "RR"}
arrows = []
for m in re.finditer(r'<path fill="none" stroke-width="2" stroke-linecap="round"[^>]*stroke="rgb\(([\d.]+%)[^"]*"[^>]*d="([^"]+)" transform="matrix\(([-\d.]+), 0, 0, ([-\d.]+), ([-\d.]+), ([-\d.]+)\)"/>', svg):
    cond = COL.get(m.group(1))
    if not cond: continue
    a, d, e, f = map(float, m.groups()[2:])
    pts = np.array([[float(x), float(y)] for x, y in re.findall(r"[ML] ([-\d.]+) ([-\d.]+)", m.group(2))])
    pts = np.stack([a * pts[:, 0] + e, d * pts[:, 1] + f], 1)
    if len(pts) == 3: continue                            # arrow head, redrawn on the web
    arrows.append((cond, pts))

def inside(p, box):
    x, y, w, h = box; return x - 1 <= p[0] <= x + w + 1 and y - 1 <= p[1] <= y + h + 1

# ---- match each panel photo to its sample
S = {sc: list(np.load(f"{E}/{sc}/pnp_samples.npy", allow_pickle=True)) for sc in SC}
R = {sc: {k: list(np.load(f"{E}/{sc}/results/pnp_{k}.npy", allow_pickle=True)) for k in KEYS} for sc in SC}
def crop(im): return im[TOP // 2:]
def match(img):
    best = None
    for sc, ss in S.items():
        for i, s in enumerate(ss):
            ref = cv2.resize(crop(s["cur"]), (img.shape[1], img.shape[0]), interpolation=cv2.INTER_AREA).astype(float)
            err = np.mean((ref - img.astype(float)) ** 2)
            if best is None or err < best[0]: best = (err, sc, i)
    return best

def mover(a, K=25):
    d = {"left": a[: K - 1, 0:3], "right": a[: K - 1, 24:27]}
    return max(d, key=lambda s: np.linalg.norm(d[s], axis=1).max())

# panels in reading order: block (basket left / table right), row, column
panels.sort(key=lambda p: (round(p["box"][1]), p["box"][0]))
xs = sorted({round(p["box"][0]) for p in panels})
scenes = {}
for p in panels:
    err, sc, i = match(p["img"])
    col = xs.index(round(p["box"][0])) % 3
    k = KEYS[col]
    key = (sc, i)
    if key not in scenes:
        s = S[sc][i]
        scenes[key] = dict(scene=SC[sc], ep=int(s["ep"]), left=s["left_obj"], right=s["right_obj"], y=p["box"][1], x=p["box"][0], err=float(err), models={})
    x, y, w, h = p["box"]
    mine = {}
    for cond, pts in arrows:
        if inside(pts[0], p["box"]):
            uv = np.stack([(pts[:, 0] - x) / w, (pts[:, 1] - y) / h], 1)
            mine[cond] = [[round(float(u), 4), round(float(v), 4)] for u, v in uv]
    r = R[sc][k][i]
    scenes[key]["models"][k] = {c: dict(path=mine.get(c), ok=mover(r["cond"][c]["actions"]) == ("left" if c == "LL" else "right")) for c in ("LL", "RR")}

out = []
for n, ((sc, i), v) in enumerate(sorted(scenes.items(), key=lambda kv: (kv[1]["x"] > 500, kv[1]["y"]))):
    s = S[sc][i]
    for tag, im in (("cur", s["cur"]), ("goalL", s["goal_L"]), ("goalR", s["goal_R"])):
        Image.fromarray(crop(im)).save(f"{OUT_IMG}/s{n}_{tag}.jpg", quality=90)
    print(f"s{n}: {sc}:{i} ep{v['ep']} match-mse {v['err']:.1f} arrows " +
          " ".join(f"{k[:4]}:{''.join('✓' if m[c]['ok'] else '✗' for c in ('LL','RR'))}{'' if all(m[c]['path'] for c in ('LL','RR')) else '!'}" for k, m in v["models"].items()))
    out.append(dict(id=f"s{n}", scene=v["scene"], ep=v["ep"], left=v["left"], right=v["right"], models=v["models"]))
json.dump(out, open(OUT_JSON, "w"), separators=(",", ":"))
print(len(panels), "panels,", len(arrows), "arrow paths,", len(out), "scenes")
