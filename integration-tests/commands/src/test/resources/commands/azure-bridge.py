"""Stands between az and the emulator. az talks only HTTPS and wants a sign-in, and the emulator talks HTTP.

It has a certificate of its own, and a managed identity that hands out the tokens of the emulator. No request is changed.
"""
import datetime
import http.server
import json
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

EMULATOR = "http://emulator:4577"
BRIDGE = "https://localhost:8443"
TENANT = "99999999-9999-9999-9999-999999999999"
HOP_HEADERS = {"transfer-encoding", "content-length", "connection"}
OWN_HEADERS = {"host", "accept-encoding"}


def write_certificate():
    key = ec.generate_private_key(ec.SECP256R1())
    name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "localhost")])
    now = datetime.datetime.now(datetime.timezone.utc)
    day = datetime.timedelta(days=1)
    certificate = (x509.CertificateBuilder()
                   .subject_name(name)
                   .issuer_name(name)
                   .public_key(key.public_key())
                   .serial_number(x509.random_serial_number())
                   .not_valid_before(now - day)
                   .not_valid_after(now + day)
                   .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost")]), False)
                   .add_extension(x509.BasicConstraints(True, None), True)
                   .sign(key, hashes.SHA256()))

    with open("/tmp/key.pem", "wb") as file:
        file.write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                     serialization.NoEncryption()))

    with open("/tmp/certificate.pem", "wb") as file:
        file.write(certificate.public_bytes(serialization.Encoding.PEM))


class Bridge(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def forward(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        headers = {name: value for name, value in self.headers.items() if name.lower() not in OWN_HEADERS}
        request = urllib.request.Request(EMULATOR + self.path, body or None, headers, method=self.command)

        try:
            response = urllib.request.urlopen(request)
        except urllib.error.HTTPError as error:
            response = error

        self.answer(response.status, response.headers.items(), response.read())

    do_GET = do_PUT = do_POST = do_PATCH = do_DELETE = do_HEAD = forward

    def answer(self, status, headers, body):
        self.send_response(status)

        for name, value in headers:
            if name.lower() not in HOP_HEADERS:
                self.send_header(name, value.replace(EMULATOR, BRIDGE))

        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


class Identity(Bridge):
    def do_GET(self):
        form = urllib.parse.urlencode({
            "grant_type": "client_credentials",
            "client_id": "00000000-0000-0000-0000-000000000001",
            "client_secret": "test",
            "scope": "https://management.azure.com/.default",
        }).encode()

        with urllib.request.urlopen(f"{EMULATOR}/{TENANT}/oauth2/v2.0/token", form) as response:
            token = json.load(response)["access_token"]

        self.answer(200, [("Content-Type", "application/json")], json.dumps({
            "access_token": token,
            "expires_on": str(int(time.time()) + 3600),
            "resource": "https://management.azure.com/",
            "token_type": "Bearer",
        }).encode())


write_certificate()
context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.load_cert_chain("/tmp/certificate.pem", "/tmp/key.pem")
bridge = http.server.ThreadingHTTPServer(("127.0.0.1", 8443), Bridge)
bridge.socket = context.wrap_socket(bridge.socket, server_side=True)
threading.Thread(target=bridge.serve_forever, daemon=True).start()
http.server.ThreadingHTTPServer(("127.0.0.1", 8001), Identity).serve_forever()
