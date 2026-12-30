// Sealed envelopes between two firms. The courier that carries them (a visitor's browser)
// sees only fixed-size ciphertext: not who trades with whom, not an amount, not a price.
//
// Pair key: ECDH P-256, then HKDF-SHA-256 salted with the round id. Each direction has its
// own AES-256-GCM key, and every envelope is bound to its round, sender, receiver and
// sequence number, so it cannot be replayed, reordered, redirected or altered.

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const subtle = globalThis.crypto.subtle;

export class Sealed {
  /** Every plaintext is padded to this size, so a real message and a decoy look the same. */
  static SIZE = 1024;

  static CURVE = { name: "ECDH", namedCurve: "P-256" };

  static SIGN = { name: "ECDSA", namedCurve: "P-256" };

  static encode(bytes) {
    let text = "";
    for (const byte of new Uint8Array(bytes)) {
      text += String.fromCharCode(byte);
    }
    return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  }

  static decode(text) {
    return Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  }

  static async digest(value) {
    return Sealed.encode(await subtle.digest("SHA-256", encoder.encode(typeof value === "string" ? value : JSON.stringify(value))));
  }

  /**
   * Make a firm's two key pairs.
   *
   * :param extractable: True only where the firm's own server stores them. In a browser
   *   tab the private keys cannot be exported, even by this page.
   */
  static async newIdentity(extractable = false) {
    const seal = await subtle.generateKey(Sealed.CURVE, extractable, ["deriveBits"]);
    const sign = await subtle.generateKey(Sealed.SIGN, extractable, ["sign", "verify"]);
    return { seal: seal, sign: sign, card: await Sealed.card(seal.publicKey, sign.publicKey) };
  }

  static async card(sealKey, signKey) {
    return {
      seal: Sealed.encode(await subtle.exportKey("raw", sealKey)),
      sign: Sealed.encode(await subtle.exportKey("raw", signKey)),
    };
  }

  static async saveIdentity(identity) {
    return {
      seal: await subtle.exportKey("jwk", identity.seal.privateKey),
      sign: await subtle.exportKey("jwk", identity.sign.privateKey),
      card: identity.card,
    };
  }

  static async loadIdentity(saved) {
    return {
      seal: { privateKey: await subtle.importKey("jwk", saved.seal, Sealed.CURVE, false, ["deriveBits"]) },
      sign: { privateKey: await subtle.importKey("jwk", saved.sign, Sealed.SIGN, false, ["sign"]) },
      card: saved.card,
    };
  }

  static async signText(identity, text) {
    return Sealed.encode(await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, identity.sign.privateKey, encoder.encode(text)));
  }

  static async verifyText(card, text, signature) {
    try {
      const key = await subtle.importKey("raw", Sealed.decode(card.sign), Sealed.SIGN, false, ["verify"]);
      return await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, Sealed.decode(signature), encoder.encode(text));
    } catch {
      return false;
    }
  }

  /**
   * Derive what two firms share for one round: a key for each direction and a mask seed.
   */
  static async pair(identity, me, other, otherCard, round) {
    const theirs = await subtle.importKey("raw", Sealed.decode(otherCard.seal), Sealed.CURVE, false, []);
    const secret = await subtle.deriveBits({ name: "ECDH", public: theirs }, identity.seal.privateKey, 256);
    const base = await subtle.importKey("raw", secret, "HKDF", false, ["deriveKey", "deriveBits"]);
    const settings = (label) => ({ name: "HKDF", hash: "SHA-256", salt: encoder.encode(`quits/1|${round}`), info: encoder.encode(label) });
    const key = (from, to) => subtle.deriveKey(settings(`seal|${from}|${to}`), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const [low, high] = [me, other].sort();
    const bits = await subtle.deriveBits(settings(`mask|${low}|${high}`), base, 64 * Sealed.MASKS);
    const view = new DataView(bits);
    const masks = [];
    for (let i = 0; i < Sealed.MASKS; i += 1) {
      const mask = view.getBigUint64(i * 8);
      // One firm adds the mask and the other subtracts it, so the pair cancels in a sum.
      masks.push(me === low ? mask : -mask);
    }
    return { out: await key(me, other), in: await key(other, me), masks: masks, sent: 0, seen: 0 };
  }

  /** How many totals a round publishes, each under its own mask. */
  static MASKS = 3;

  static async seal(link, round, from, to, message) {
    const body = encoder.encode(JSON.stringify(message));
    if (body.length > Sealed.SIZE - 2) {
      throw new Error("That message is too long for one envelope.");
    }
    const padded = new Uint8Array(Sealed.SIZE);
    new DataView(padded.buffer).setUint16(0, body.length);
    padded.set(body, 2);
    link.sent += 1;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await subtle.encrypt({ name: "AES-GCM", iv: iv, additionalData: encoder.encode(`${round}|${from}|${to}|${link.sent}`) }, link.out, padded);
    return { from: from, to: to, n: link.sent, iv: Sealed.encode(iv), data: Sealed.encode(data) };
  }

  static async open(link, round, envelope) {
    if (envelope.n !== link.seen + 1) {
      throw new Error("An envelope is missing, repeated or out of order.");
    }
    let padded = null;
    try {
      padded = new Uint8Array(await subtle.decrypt(
        { name: "AES-GCM", iv: Sealed.decode(envelope.iv), additionalData: encoder.encode(`${round}|${envelope.from}|${envelope.to}|${envelope.n}`) },
        link.in,
        Sealed.decode(envelope.data),
      ));
    } catch {
      throw new Error("An envelope was altered on the way or was sealed by someone else.");
    }
    link.seen += 1;
    const length = new DataView(padded.buffer).getUint16(0);
    return JSON.parse(decoder.decode(padded.subarray(2, 2 + length)));
  }
}
