"""Cliente mínimo de Enable Banking (solo lectura de cuentas). Llave y ID en ~/.avestruz."""
import base64, json, sys, time, urllib.request
from pathlib import Path
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

D = Path.home() / ".avestruz"
APP = [l.split("=", 1)[1].strip() for l in (D / "supabase.env").read_text().splitlines() if l.startswith("ENABLEBANKING_APP_ID=")][0]
API = "https://api.enablebanking.com"

def _b64(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def jwt():
    key = serialization.load_pem_private_key((D / "enablebanking_private.key").read_bytes(), None)
    now = int(time.time())
    h = _b64(json.dumps({"typ": "JWT", "alg": "RS256", "kid": APP}).encode())
    p = _b64(json.dumps({"iss": "enablebanking.com", "aud": "api.enablebanking.com", "iat": now, "exp": now + 3600}).encode())
    sig = key.sign(f"{h}.{p}".encode(), padding.PKCS1v15(), hashes.SHA256())
    return f"{h}.{p}.{_b64(sig)}"

def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + jwt(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r: return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return {"_error": e.code, "_body": e.read().decode()[:800]}

if __name__ == "__main__":
    print(json.dumps(call(sys.argv[1], sys.argv[2], json.loads(sys.argv[3]) if len(sys.argv) > 3 else None), indent=1, ensure_ascii=False))
