"""Cada 15 minutos en el Mac de Antonio (launchd com.antonio.avestruz-recoge):

1. Baja de Supabase (carpeta privada «extractos/nuevos/») los archivos que Antonio comparte
   desde el móvil con «Compartir → Avestruz», los deja en extractos/compartidos de su
   herramienta, los pasa a «procesados/» y, si hubo alguno, rehace la base y la sube.
2. Lee en su Gmail los avisos de compra con tarjeta de Bankinter y los guarda como
   movimientos de la tarjeta (estado AVISO) en banco_movimientos.

Claves en ~/.avestruz (nunca en el repositorio). Solo lee del banco y del correo.
"""
from __future__ import annotations

import base64
import datetime as dt
import html
import json
import re
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

D = Path.home() / ".avestruz"
ENV = dict(l.split("=", 1) for l in (D / "supabase.env").read_text().splitlines() if "=" in l)
SB = "https://dpmfvzshhdwyahbyjcoq.supabase.co"
SR = ENV["SUPABASE_SERVICE"].strip()
DESTINO = Path.home() / "proyectos/autonomo_antonio/extractos/compartidos"
ACTUALIZA = Path.home() / "Desktop/Antonio - Finanzas y Hacienda/11 Base de datos vida/actualiza_diario.sh"
GMAIL_CRED = Path.home() / ".gmail-mcp/credentials_personal.json"
GMAIL_KEYS = Path.home() / ".gmail-mcp/gcp-oauth.keys.json"


def http(method, url, body=None, headers=None, raw=False):
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    h = {"Content-Type": "application/json"} if data and not isinstance(body, bytes) else {}
    h.update(headers or {})
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    with urllib.request.urlopen(req, timeout=60) as r:
        b = r.read()
        return b if raw else (json.loads(b) if b else None)


def sbh():
    return {"apikey": SR, "Authorization": "Bearer " + SR}


# ---------- 1. Extractos compartidos desde el móvil ----------
def extractos() -> int:
    lista = http("POST", f"{SB}/storage/v1/object/list/extractos", {"prefix": "nuevos/", "limit": 100}, sbh()) or []
    n = 0
    DESTINO.mkdir(parents=True, exist_ok=True)
    for o in lista:
        nombre = o["name"]
        if not o.get("id"):
            continue
        b = http("GET", f"{SB}/storage/v1/object/extractos/nuevos/{urllib.parse.quote(nombre)}", headers=sbh(), raw=True)
        (DESTINO / nombre).write_bytes(b)
        http("POST", f"{SB}/storage/v1/object/move", {"bucketId": "extractos", "sourceKey": f"nuevos/{nombre}",
                                                         "destinationKey": f"procesados/{nombre}"}, sbh())
        print("extracto", nombre)
        n += 1
    if n:
        subprocess.run([str(ACTUALIZA)], check=False)
    return n


# ---------- 1b. Facturas generadas en la app ----------
FACTURAS = Path.home() / "proyectos/autonomo_antonio/facturas"
CSV_FAC = Path.home() / "proyectos/autonomo_antonio/datos/facturas_emitidas.csv"
MES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"]


def facturas() -> int:
    import calendar, csv
    filas = http("GET", f"{SB}/rest/v1/app_facturas?select=numero,datos", headers=sbh()) or []
    hechas = {r[0] for r in csv.reader(CSV_FAC.open(encoding="utf-8"))}
    FACTURAS.mkdir(parents=True, exist_ok=True)
    n = 0
    for r in filas:
        num, d = r["numero"], r["datos"]
        pdf = FACTURAS / f"Factura_{num}.pdf"
        b = http("GET", f"{SB}/storage/v1/object/extractos/facturas/Factura_{num}.pdf", headers=sbh(), raw=True)
        if not pdf.exists() or pdf.read_bytes() != b:
            pdf.write_bytes(b)
        if num in hechas:
            continue
        a, m = map(int, d["mes"].split("-"))
        with CSV_FAC.open("a", encoding="utf-8", newline="") as f:
            csv.writer(f).writerow([num, d["fecha"], f"{MES[m-1]} {a}", "SES2022 SL" if "SES2022" in d["cliente"] else d["cliente"].split("\n")[0],
                                    d["base"], d["iva"], d["irpf"], "", "Generada en Avestruz", "",
                                    f"{a}-{m:02d}-{calendar.monthrange(a, m)[1]:02d}"])
        print("factura", num)
        n += 1
    if n:
        subprocess.run([str(ACTUALIZA)], check=False)
    return n


# ---------- 2. Avisos de compra con tarjeta (Gmail) ----------
def gmail_token() -> str:
    cred = json.loads(GMAIL_CRED.read_text())
    k = json.loads(GMAIL_KEYS.read_text())
    k = k.get("installed") or k.get("web")
    if cred.get("expiry_date", 0) / 1000 > dt.datetime.now().timestamp() + 60:
        return cred["access_token"]
    r = http("POST", "https://oauth2.googleapis.com/token", urllib.parse.urlencode({
        "client_id": k["client_id"], "client_secret": k["client_secret"],
        "refresh_token": cred["refresh_token"], "grant_type": "refresh_token"}).encode(),
        {"Content-Type": "application/x-www-form-urlencoded"})
    return r["access_token"]  # no se reescribe el archivo del MCP


def _texto(p) -> str:
    out = []
    if p.get("body", {}).get("data"):
        t = base64.urlsafe_b64decode(p["body"]["data"] + "==").decode("utf-8", "replace")
        if "html" in p.get("mimeType", ""):
            t = re.sub(r"<[^>]+>", " ", t)
        out.append(html.unescape(t))
    for q in p.get("parts", []) or []:
        out.append(_texto(q))
    return " ".join(out)


_IMP = re.compile(r"(\d{1,3}(?:\.\d{3})*,\d{2}|\d+\.\d{2})\s*(?:€|EUR|euros)", re.I)
_COM = re.compile(r"(?:en el comercio|comercio|establecimiento|en)\s*:?\s+([A-Z0-9][A-Za-z0-9 &*'.\-]{2,40}?)(?:\s+(?:por|el|con|,|\.|importe))", re.I)
_TAR = re.compile(r"(?:tarjeta|terminada en|acabada en)\D{0,20}(\d{4})", re.I)


def avisos() -> int:
    tok = gmail_token()
    g = lambda u: http("GET", "https://gmail.googleapis.com/gmail/v1/users/me/" + u, headers={"Authorization": "Bearer " + tok})
    q = urllib.parse.quote("from:bankinter.com (tarjeta OR compra OR pago) newer_than:3d")
    ids = [m["id"] for m in (g(f"messages?q={q}&maxResults=50").get("messages") or [])]
    filas = []
    for i in ids:
        m = g(f"messages/{i}?format=full")
        t = re.sub(r"\s+", " ", _texto(m["payload"]))
        imp = _IMP.search(t)
        if not imp or not re.search(r"tarjeta", t, re.I):
            continue
        v = imp.group(1)
        importe = float(v.replace(".", "").replace(",", ".")) if "," in v else float(v)
        com = _COM.search(t)
        tar = _TAR.search(t)
        abono = re.search(r"devoluci|abono|reembolso", t, re.I)
        fecha = dt.datetime.fromtimestamp(int(m["internalDate"]) / 1000).date().isoformat()
        filas.append({"id": "mail:" + i, "cuenta": "Tarjeta Bankinter " + (tar.group(1) if tar else ""),
                      "fecha": fecha, "fecha_valor": fecha, "importe": importe if abono else -importe,
                      "concepto": t[:200], "contraparte": com.group(1).strip() if com else None,
                      "estado": "AVISO", "raw": {"gmail_id": i, "asunto": next((h["value"] for h in m["payload"]["headers"] if h["name"] == "Subject"), "")}})
    if filas:
        http("POST", f"{SB}/rest/v1/banco_movimientos", filas,
             {**sbh(), "Prefer": "resolution=merge-duplicates,return=minimal"})
    print("avisos", len(filas))
    return len(filas)


if __name__ == "__main__":
    print("==", dt.datetime.now().isoformat(timespec="seconds"))
    for paso in (extractos, facturas, avisos):
        try:
            paso()
        except Exception as e:  # un paso caído no tumba al otro
            print(paso.__name__, "ERROR", str(e)[:300])
