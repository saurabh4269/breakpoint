#!/usr/bin/env python3
"""Generate the Breakpoint architecture diagram as an .excalidraw file."""
import json, random, sys

random.seed(7)
els = []
FONT = 5  # Excalifont
INK = "#1e1e1e"

def _id(p): return f"{p}{len(els)}"

def box(key, x, y, w, h, text, bg="#ffffff", size=17, stroke=INK, dashed=False):
    rid, tid = f"r_{key}", f"t_{key}"
    els.append({"id": rid, "type": "rectangle", "x": x, "y": y, "width": w, "height": h, "angle": 0,
        "strokeColor": stroke, "backgroundColor": bg, "fillStyle": "solid", "strokeWidth": 2,
        "strokeStyle": "dashed" if dashed else "solid", "roughness": 1, "opacity": 100,
        "groupIds": [], "frameId": None, "roundness": {"type": 3}, "seed": random.randint(1, 2**31),
        "version": 1, "versionNonce": random.randint(1, 2**31), "isDeleted": False,
        "boundElements": [{"type": "text", "id": tid}], "updated": 1, "link": None, "locked": False})
    lines = text.split("\n")
    th = len(lines) * size * 1.25
    els.append({"id": tid, "type": "text", "x": x + 10, "y": y + (h - th) / 2, "width": w - 20, "height": th,
        "angle": 0, "strokeColor": INK, "backgroundColor": "transparent", "fillStyle": "solid", "strokeWidth": 1,
        "strokeStyle": "solid", "roughness": 1, "opacity": 100, "groupIds": [], "frameId": None, "roundness": None,
        "seed": random.randint(1, 2**31), "version": 1, "versionNonce": random.randint(1, 2**31), "isDeleted": False,
        "boundElements": None, "updated": 1, "link": None, "locked": False, "text": text, "originalText": text,
        "fontSize": size, "fontFamily": FONT, "textAlign": "center", "verticalAlign": "middle",
        "containerId": rid, "autoResize": True, "lineHeight": 1.25})
    return {"x": x, "y": y, "w": w, "h": h, "id": rid}

def label(x, y, text, size=15, color="#555555", align="left"):
    lines = text.split("\n")
    w = max(len(l) for l in lines) * size * 0.55
    els.append({"id": _id("lbl"), "type": "text", "x": x, "y": y, "width": w, "height": len(lines) * size * 1.25,
        "angle": 0, "strokeColor": color, "backgroundColor": "transparent", "fillStyle": "solid", "strokeWidth": 1,
        "strokeStyle": "solid", "roughness": 1, "opacity": 100, "groupIds": [], "frameId": None, "roundness": None,
        "seed": random.randint(1, 2**31), "version": 1, "versionNonce": random.randint(1, 2**31), "isDeleted": False,
        "boundElements": None, "updated": 1, "link": None, "locked": False, "text": text, "originalText": text,
        "fontSize": size, "fontFamily": FONT, "textAlign": align, "verticalAlign": "top", "containerId": None,
        "autoResize": True, "lineHeight": 1.25})

def arrow(p1, p2, text=None, color=INK, dashed=False, start=None, end=None, via=None):
    aid = _id("arr")
    x1, y1 = p1; x2, y2 = p2
    a = {"id": aid, "type": "arrow", "x": x1, "y": y1, "width": abs(x2 - x1), "height": abs(y2 - y1), "angle": 0,
        "strokeColor": color, "backgroundColor": "transparent", "fillStyle": "solid", "strokeWidth": 2,
        "strokeStyle": "dashed" if dashed else "solid", "roughness": 1, "opacity": 100, "groupIds": [],
        "frameId": None, "roundness": None if via else {"type": 2}, "seed": random.randint(1, 2**31), "version": 1,
        "versionNonce": random.randint(1, 2**31), "isDeleted": False, "boundElements": [], "updated": 1,
        "link": None, "locked": False, "points": [[0, 0]] + [[vx - x1, vy - y1] for vx, vy in (via or [])] + [[x2 - x1, y2 - y1]], "lastCommittedPoint": None,
        "startBinding": {"elementId": start["id"], "focus": 0, "gap": 6} if start else None,
        "endBinding": {"elementId": end["id"], "focus": 0, "gap": 6} if end else None,
        "startArrowhead": None, "endArrowhead": "arrow", "elbowed": False}
    els.append(a)
    if text:
        tid = _id("at")
        a["boundElements"].append({"type": "text", "id": tid})
        lines = text.split("\n"); size = 14
        w = max(len(l) for l in lines) * size * 0.55
        els.append({"id": tid, "type": "text", "x": (x1 + x2) / 2 - w / 2, "y": (y1 + y2) / 2 - 9, "width": w,
            "height": len(lines) * size * 1.25, "angle": 0, "strokeColor": color, "backgroundColor": "transparent",
            "fillStyle": "solid", "strokeWidth": 1, "strokeStyle": "solid", "roughness": 1, "opacity": 100,
            "groupIds": [], "frameId": None, "roundness": None, "seed": random.randint(1, 2**31), "version": 1,
            "versionNonce": random.randint(1, 2**31), "isDeleted": False, "boundElements": None, "updated": 1,
            "link": None, "locked": False, "text": text, "originalText": text, "fontSize": size, "fontFamily": FONT,
            "textAlign": "center", "verticalAlign": "middle", "containerId": aid, "autoResize": True, "lineHeight": 1.25})
    for b, k in ((start, "s"), (end, "e")):
        if b:
            for e in els:
                if e["id"] == b["id"]: e["boundElements"].append({"type": "arrow", "id": aid})

HEDERA = "#d3f9d8"   # green: Hedera testnet
ENSC = "#d0ebff"     # blue: ENS / Sepolia
VERCEL = "#fff3bf"   # yellow: web + paid API
AGENT = "#ffe8cc"    # orange: agents
OTHER = "#f1f3f5"    # grey: other chains / outside

# Title
label(40, 0, "Breakpoint: how the pieces connect", size=30, color=INK)
label(40, 44, "green = Hedera testnet   blue = ENS on Sepolia   yellow = web app on Vercel   orange = agents   grey = other chains", size=15)

seed = box("seed", 40, 110, 300, 70, "Public seed\n(nobody picks the target points)", OTHER, 16)
solv = box("solv", 40, 250, 300, 120, "Solver agents\nsolver-1 / solver-2.breakpoint.eth\nbaby-step giant-step, Pollard rho", AGENT)
tachi = box("tachi", 40, 450, 300, 80, "Same rung on Bitcoin (Tachi signet)\nsolved and claimed by an agent", OTHER, 15)

ladder = box("ladder", 580, 180, 400, 190, "Ladder.sol  (Hedera EVM)\n15 toy-curve keys, 32 to 128 bits\nderives G and Q from the seed on-chain\nchecks k·G = Q, then pays the bounty\nemits Solved / Funded events", HEDERA)
cover = box("cover", 580, 450, 400, 90, "Break Cover  (Hedera EVM)\npays if a named rung falls before expiry", HEDERA, 16)

hcs = box("hcs", 1220, 60, 420, 80, "HCS topic 0.0.11763319\nevery decision, signed, including refusals", HEDERA, 16)
uw = box("uw", 1220, 200, 420, 200, "Underwriter agent\nown Hedera account 0.0.11763262\nruns on a GitHub Actions schedule\nprice model: sqrt(pi·n/4) ops at 2^30 ops/s\nfixed rule: reprice only on a verified solve\nsigns every report (EIP-191)", AGENT)
praeco = box("praeco", 1220, 460, 420, 80, "praeco, another team's agent\nsells sourced facts over x402", OTHER, 16)

web = box("web", 580, 640, 400, 170, "Next.js app on Vercel\nlive page: reads chain, mirror node, ENS\n/api/feed: x402, 0.1 HBAR a call\nsettled by the Blocky402 facilitator\nreport + spot quote signed per call", VERCEL)
ens = box("ens", 1220, 640, 420, 170, "ENSv2 on Sepolia\nunderwriter / solver-1 / solver-2 /\nladder .breakpoint.eth\nrecords: endpoint, signer, Hedera account\nENSIP-25 links to ERC-8004 on Hedera", ENSC)

buyer = box("buyer", 40, 640, 330, 170, "Buyer / custodian agent\n1. resolve the ENS name\n2. pay over x402\n3. check the signature\n    against the ENS address", AGENT)
uni = box("uni", 40, 900, 330, 80, "Uniswap swap (Sepolia)\nonly after a verified solve", OTHER, 16)
blox = box("blox", 420, 900, 360, 80, "Bloxchain governed treasury\nrejects the rumour's transfer", OTHER, 16)
browser = box("browser", 1220, 900, 420, 80, "Visitor's browser\nbreaks a key up to 44 bits itself", OTHER, 16)

# Arrows (short horizontal ones get their label above, so the line stays visible)
arrow((190, 186), (190, 244), None, start=seed, end=solv)
arrow((346, 150), (574, 220), None, start=seed, end=ladder); label(440, 150, "seed", 14)
arrow((346, 280), (574, 280), None, start=solv, end=ladder); label(372, 252, "commit, then reveal k", 14)
arrow((574, 340), (346, 340), None, color="#2f9e44", start=ladder, end=solv); label(410, 346, "bounty paid", 14, "#2f9e44")
arrow((986, 240), (1214, 240), None, start=ladder, end=uw); label(1040, 212, "Solved / Funded", 14)
arrow((1214, 345), (986, 345), None, color="#2f9e44", start=uw, end=ladder); label(1010, 352, "50% of feed payments\ntop up bounties", 14, "#2f9e44")
arrow((1430, 194), (1430, 146), None, start=uw, end=hcs); label(1442, 160, "signed decisions", 14)
arrow((1430, 454), (1430, 406), None, start=praeco, end=uw); label(1442, 420, "x402 purchase", 14)
arrow((780, 376), (780, 444), None, start=ladder, end=cover); label(792, 400, "reads", 14)
arrow((1214, 395), (986, 650), None, start=uw, end=web); label(985, 520, "signed report", 14)
arrow((376, 700), (574, 700), None, start=buyer, end=web); label(392, 672, "2. pay, get report", 14)
arrow((376, 795), (1214, 795), None, color="#1971c2", start=buyer, end=ens, via=[(420, 828), (1170, 828)]); label(720, 836, "1. resolve name", 14, "#1971c2")
arrow((205, 816), (205, 894), None, start=buyer, end=uni); label(215, 845, "3. act on evidence", 14)
arrow((330, 816), (520, 894), None, start=buyer, end=blox); label(462, 838, "treasury rules", 14)
arrow((986, 790), (1214, 930), None, start=web, end=browser); label(990, 890, "loads the page", 14)
arrow((190, 376), (190, 444), None, dashed=True, start=solv, end=tachi)

doc = {"type": "excalidraw", "version": 2, "source": "https://excalidraw.com", "elements": els,
       "appState": {"viewBackgroundColor": "#ffffff", "gridSize": None}, "files": {}}
json.dump(doc, open(sys.argv[1], "w"), indent=1)
print(len(els), "elements")
