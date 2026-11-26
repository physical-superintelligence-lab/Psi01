"""Build the two training figures of the paper as inline SVG for the website (assets/js/paper-figs.js).

Sources (read only), in ~/Code/Psi-0.1-paperwriting/:
  (Figure 1, the overview, now comes from the paper: ~/Unitree_Robotics/overleaf-psix/figures/pipeline_psi01.pdf,
   the version with the module headers aligned; converted to SVG with pdftocairo)
In TrainFig/:
  figure3_training_v33.html     panel (a), the time-conditioned image world model, fully vector
  figure3_training_current.svg  panel (b), the future-conditioned VLA, vector; v33 shows it as a raster with a
                                redrawn token row on top, so that token row is taken from v33 and placed over it.
The drawings are not changed. Embedded pictures are re-encoded at twice their drawn size (JPEG, or PNG when they
have transparency) and repeated pictures are stored once, which keeps the page light.
Run from the repository root: python3 tools/paper_figs.py
"""
import base64, hashlib, json, os, re, subprocess, tempfile

SRC = os.path.expanduser("~/Code/Psi-0.1-paperwriting/TrainFig")

def recode(uri, w, h, tmp):
    head, data = uri.split(",", 1)
    raw = base64.b64decode(data)
    ext = "png" if "png" in head else "jpg"
    src = os.path.join(tmp, "in." + ext)
    open(src, "wb").write(raw)
    alpha = ext == "png" and subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=pix_fmt", "-of", "csv=p=0", src],
                                            capture_output=True, text=True).stdout.strip() in ("rgba", "ya8", "pal8", "rgba64be")
    W = max(8, round(float(w) * 2)); out = os.path.join(tmp, "out." + ("png" if alpha else "jpg"))
    args = ["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", f"scale='min({W},iw)':-2:flags=lanczos", "-frames:v", "1"]
    subprocess.run(args + ([] if alpha else ["-q:v", "4"]) + [out], check=True)
    new = open(out, "rb").read()
    if len(new) >= len(raw): return uri
    return f"data:image/{'png' if alpha else 'jpeg'};base64," + base64.b64encode(new).decode()

def slim(svg):
    """Re-encode every embedded picture once and reference repeats through <use>."""
    cache, symbols, n = {}, [], [0]
    with tempfile.TemporaryDirectory() as tmp:
        def sub(m):
            tag = m.group(0)
            href = re.search(r'(?:xlink:)?href="(data:image/[^"]+)"', tag).group(1)
            w = re.search(r'\bwidth="([\d.]+)"', tag).group(1)
            h = re.search(r'\bheight="([\d.]+)"', tag).group(1)
            key = hashlib.md5(href.encode()).hexdigest()
            if key not in cache:
                cache[key] = (f"pi{len(cache)}", recode(href, w, h, tmp), 0)
            cid, uri, k = cache[key]
            cache[key] = (cid, uri, k + 1)
            return tag.replace(href, "@@" + key + "@@")
        svg = re.sub(r"<image\b[^>]*>", sub, svg)
    # pictures used more than once go into one <image> in <defs>; every use keeps its own position and size
    for key, (cid, uri, k) in cache.items():
        svg = svg.replace("@@" + key + "@@", uri)
    return svg

def panel_a():
    s = open(f"{SRC}/figure3_training_v33.html").read()
    a = s.index('<svg viewBox="0 0 1650 850"'); b = s.index("</svg>", a) + 6
    svg = s[a:b]
    svg = re.sub(r'<image[^>]*width="885\.0"[^>]*/>', "", svg)                       # the raster of panel (b)
    overlay = re.search(r"<g>\s*<rect x=\"781\.7\".*?</g>", svg, re.S).group(0)        # v33's token row for panel (b)
    labels = re.findall(r'<image[^>]*x="(?:866\.8|1160\.1)"[^>]*/>', svg)
    for x in [overlay, *labels]: svg = svg.replace(x, "")
    svg = svg.replace('viewBox="0 0 1650 850"', 'viewBox="25 25 700 800" id="fig3a"', 1)
    svg = svg.replace('<rect width="1650" height="850" fill="#fff"/>', "")
    # the outer frame of the panel: on the page each strip sits on its own card
    svg = svg.replace('stroke="#C4D9EA" stroke-width="2"/>', 'stroke="none"/>', 1)
    # the wedges that zoom from the pipeline into insets 1 and 2; on the page the insets are a separate strip
    svg = re.sub(r'<polygon[^>]*fill-opacity="0\.07"[^>]*/>', "", svg)
    svg = re.sub(r'<polyline[^>]*stroke-opacity="0\.6"[^>]*/>', "", svg)
    return slim(svg), overlay, labels

def panel_b(overlay, labels):
    s = open(f"{SRC}/figure3_training_current.svg").read()
    s = re.sub(r"<\?xml[^>]*>", "", s)
    s = re.sub(r'\swidth="1600" height="970" viewBox="0 0 1600 970"', ' viewBox="695 110 885 810" id="fig3b"', s, count=1)
    s = s.replace('<rect width="100%" height="100%" fill="white"/>', "")
    s = s.replace('<rect x="700" y="110" width="875" height="800" rx="16" fill="#FFFDFC" stroke="#E7D1BA" stroke-width="2"/>', "", 1)  # outer frame
    # drop panel (a) and the draft heading: top-level pictures and text left of panel (b)
    s = re.sub(r'<image\b[^>]*\bx="([\d.]+)"[^>]*>', lambda m: "" if float(m.group(1)) < 690 else m.group(0), s)
    s = re.sub(r'<text\b[^>]*\bx="([\d.]+)"[^>]*>[^<]*</text>', lambda m: "" if float(m.group(1)) < 690 else m.group(0), s)
    s = re.sub(r'<rect x="25" y="110" width="650"[^>]*/>', "", s)
    # v33's redrawn token row, moved from v33 coordinates (panel at 745, 20) into this drawing (panel at 695, 110)
    tok = overlay.replace("<g>", '<g id="tokrow" transform="translate(-50 90.5)">', 1)
    tok = tok.replace("</g>", "".join(labels) + "</g>")
    i = s.rindex("</svg>"); s = s[:i] + tok + s[i:]
    return slim(s)

def overview():
    """Figure 1, whole. The page shows its top row as the overview and its two bottom panels as separate figures.
    pdftocairo keeps every picture once in <defs> and places it with <use>; each is re-encoded at twice its largest
    drawn width."""
    pdf = os.path.expanduser("~/Unitree_Robotics/overleaf-psix/figures/pipeline_psi01.pdf")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftocairo", "-svg", pdf, f"{tmp}/m.svg"], check=True)
        s = open(f"{tmp}/m.svg").read()
        uses = re.findall(r'<use xlink:href="#(source-\d+)"[^>]*?(filter="[^"]*")?[^>]*transform="matrix\(([\d.]+), 0, 0, [\d.]+, [\d.]+, ([\d.]+)\)"/>', s)
        keep = {}
        for sid, filt, scale, y in uses:
            keep[sid] = (max(float(scale), keep.get(sid, (0,))[0]), bool(filt) or keep.get(sid, (0, False))[1])
        def img(m):
            sid, w = m.group(1), float(m.group(2))
            if sid not in keep: return ""
            scale, mask = keep[sid]
            href = re.search(r'xlink:href="(data:[^"]+)"', m.group(0)).group(1)
            raw = base64.b64decode(href.split(",", 1)[1]); src = f"{tmp}/i.png"; open(src, "wb").write(raw)
            W = max(16, round(w * scale * 2)); out = f"{tmp}/o." + ("png" if mask else "jpg")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", f"scale={W}:-2:flags=lanczos", "-frames:v", "1",
                            *([] if mask else ["-q:v", "4"]), out], check=True)
            data = open(out, "rb").read()
            if len(data) >= len(raw): return m.group(0)
            # the drawn size stays the same: the picture keeps its original width and height in user units
            uri = f"data:image/{'png' if mask else 'jpeg'};base64," + base64.b64encode(data).decode()
            return m.group(0).replace(href, uri).replace("<image ", '<image preserveAspectRatio="none" ', 1)
        s = re.sub(r'<image id="(source-\d+)" x="0" y="0" width="([\d.]+)" height="[\d.]+"[^>]*/>', img, s)
    s = re.sub(r"<\?xml[^>]*>", "", s)
    s = re.sub(r'width="1980(?:pt)?" height="930(?:pt)?" viewBox="0 0 1980 930"', 'viewBox="0 0 1980 930" id="fig1"', s, count=1)
    return s

a, overlay, labels = panel_a()
b = panel_b(overlay, labels)
ov = overview()
with open("assets/js/paper-figs.js", "w") as f:
    f.write("/* Generated by tools/paper_figs.py from the paper's Figure 3 sources. */\n")
    f.write("window.PAPER_FIGS = " + json.dumps({"overview": ov, "wm": a, "vla": b}) + ";\n")
print("overview", len(ov) // 1024, "KB · panel a", len(a) // 1024, "KB · panel b", len(b) // 1024, "KB")
