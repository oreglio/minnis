// The pairing code: 128 random bits written as 26 letters and digits, without I, L, O or U.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const toHex = buffer => [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('');
export const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// Accepts a pasted link, lower case, dashes, and the usual misreadings. Empty if it is not a code.
export const normalizeCode = text => {
  const code = String(text)
    .split('#')
    .pop()
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/[^0-9A-Z]/g, '');
  return code.length == 26 && [...code].every(c => ALPHABET.includes(c)) ? code : '';
};
export const formatCode = code => code.match(/.{1,5}/g).join('-');

export const codeToBytes = code => {
  const bytes = [];
  let value = 0,
    bits = 0;
  for (const c of code) {
    value = (value << 5) | ALPHABET.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }
  return new Uint8Array(bytes.slice(0, 16));
};
