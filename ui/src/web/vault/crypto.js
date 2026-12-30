// Everything is encrypted and decrypted here, in the browser: the server only ever sees sealed records.
// Vault.kt is the tablet's side of the same format.
import { codeToBytes, fromBase64, toHex } from './code.js';

const encoder = new TextEncoder(),
  decoder = new TextDecoder();

// One secret, four separate uses: the key, the vault's name, the right to read, the right to post requests
export const deriveKeys = async code => {
  const master = await crypto.subtle.importKey(
      'raw',
      codeToBytes(code),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    ),
    derive = label => crypto.subtle.sign('HMAC', master, encoder.encode('folio/1/' + label)),
    token = async label => toHex(await derive(label)).slice(0, 32);
  return {
    key: await crypto.subtle.importKey('raw', await derive('key'), 'AES-GCM', false, ['encrypt', 'decrypt']),
    space: await token('space'),
    read: await token('read'),
    post: await token('post'),
  };
};

const decrypt = (key, name, sealed) =>
  crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: sealed.subarray(0, 12), additionalData: encoder.encode(name) },
    key,
    sealed.subarray(12),
  );

export const sealRequest = async (key, request) => {
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    sealed = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: encoder.encode('op/' + request.id) },
        key,
        encoder.encode(JSON.stringify(request)),
      ),
    );
  return btoa(String.fromCharCode(...iv, ...sealed));
};
export const openRequest = async (key, id, sealed) =>
  JSON.parse(decoder.decode(await decrypt(key, 'op/' + id, fromBase64(sealed))));

export const openRecord = async (key, id, sealed) => {
  const packed = await decrypt(key, id, sealed),
    stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'));
  return JSON.parse(await new Response(stream).text());
};
