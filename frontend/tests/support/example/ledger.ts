import { createHash, createPrivateKey, createPublicKey, sign, type KeyObject } from 'node:crypto';
import { ENVELOPE_TYPE } from '../../../src/constant/api.ts';

const PKCS8_ED25519_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');
const LEDGER_PREFIX = Buffer.from('xgrc-ledger-v1\n');
const OBSERVATION_KIND = 1;

export type SigningKey = { readonly privateKey: KeyObject; readonly keyId: string };

/** A test key that is the same in every run. It protects nothing. */
export function exampleKey(name: string): SigningKey {
  const seed = createHash('sha256').update(`xgrc example key: ${name}`).digest();
  const privateKey = createPrivateKey({
    key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]),
    format: 'der',
    type: 'pkcs8'
  });
  const spki = createPublicKey(privateKey).export({ format: 'der', type: 'spki' });

  return { privateKey, keyId: sha256(spki) };
}

export function signEnvelope(document: unknown, key: SigningKey): string {
  const payload = Buffer.from(JSON.stringify(document));
  const header = `DSSEv1 ${ENVELOPE_TYPE.length} ${ENVELOPE_TYPE} ${payload.length} `;
  const signature = sign(null, Buffer.concat([Buffer.from(header), payload]), key.privateKey);

  return JSON.stringify({
    payloadType: ENVELOPE_TYPE,
    payload: payload.toString('base64'),
    signatures: [{ keyid: key.keyId, sig: signature.toString('base64') }]
  });
}

/** The entry hash from docs/evidence-format.md. */
export function entryHash(sequence: number, recordedAt: number, previousHash: string, envelope: string): string {
  const numbers = Buffer.alloc(17);

  numbers.writeBigUInt64BE(BigInt(sequence), 0);
  numbers.writeUInt8(OBSERVATION_KIND, 8);
  numbers.writeBigUInt64BE(BigInt(recordedAt), 9);

  return sha256(Buffer.concat([
    LEDGER_PREFIX,
    numbers,
    Buffer.from(previousHash, 'hex'),
    Buffer.from(sha256(envelope), 'hex')
  ]));
}

export function sha256(value: string | Buffer): string {
  return createHash('sha256').update(value).digest('hex');
}
