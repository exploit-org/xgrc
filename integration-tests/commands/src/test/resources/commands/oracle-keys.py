"""Makes key pairs for this run. The image of Oracle has no openssl."""
import sys

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

for name in sys.argv[1:]:
    key = rsa.generate_private_key(65537, 2048)

    with open(f"/tmp/{name}.pem", "wb") as file:
        file.write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL,
                                     serialization.NoEncryption()) + b"OCI_API_KEY\n")

    with open(f"/tmp/{name}.pub", "wb") as file:
        file.write(key.public_key().public_bytes(serialization.Encoding.PEM,
                                                 serialization.PublicFormat.SubjectPublicKeyInfo))
