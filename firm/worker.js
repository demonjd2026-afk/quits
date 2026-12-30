// Cloudflare Worker for one firm's own origin. Which firm it is comes from its settings
// (FIRM). Its keys are made on first use, inside its own storage, and never leave it.
import { DurableObject } from "cloudflare:workers";
import { Party } from "../site/core/party.js";
import { Sealed } from "../site/core/sealed.js";
import { FirmService } from "./service.js";

const MINUTE = 60000;

/** The firm's keys, and a limit on how many rounds it joins a minute. */
export class Vault extends DurableObject {
  async keys() {
    let saved = await this.ctx.storage.get("identity");
    if (!saved) {
      saved = await this.ctx.blockConcurrencyWhile(async () => {
        const existing = await this.ctx.storage.get("identity");
        const made = existing || await Sealed.saveIdentity(await Sealed.newIdentity(true));
        await this.ctx.storage.put("identity", made);
        return made;
      });
    }
    return saved;
  }

  async admit() {
    const minute = Math.floor(Date.now() / MINUTE);
    this.count = this.minute === minute ? this.count + 1 : 1;
    this.minute = minute;
    return this.count <= 60;
  }
}

/** One round, on its own copy of the firm's book. Erased after half an hour. */
export class Round extends DurableObject {
  async fetch(request) {
    const { env } = this;
    const vault = env.VAULT.get(env.VAULT.idFromName("firm"));
    const service = new FirmService({
      firm: env.FIRM,
      origins: env.ORIGINS,
      vault: { admit: () => vault.admit(), identity: async () => Sealed.loadIdentity(await vault.keys()) },
      rounds: () => ({
        load: async () => {
          if (!this.party) {
            const saved = await this.ctx.storage.get("party");
            this.party = saved ? await Party.restore(saved, await Sealed.loadIdentity(await vault.keys())) : null;
          }
          return this.party;
        },
        save: async (party) => {
          this.party = party;
          await this.ctx.storage.put("party", party.save());
          await this.ctx.storage.setAlarm(Date.now() + 30 * MINUTE);
        },
      }),
      fetch: (url, init) => fetch(url, init),
    });
    return new URL(request.url).pathname === "/mcp" ? service.mcp(request) : service.card();
  }

  async alarm() {
    this.party = null;
    await this.ctx.storage.deleteAll();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      url.pathname = "/index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }
    if (url.pathname !== "/mcp" && url.pathname !== "/.well-known/quits.json") {
      return env.ASSETS.fetch(request);
    }
    // Each round has its own object, so one visitor's round never waits for another's.
    let name = "front";
    if (request.method === "POST") {
      const round = await request.clone().json().then((call) => call?.params?.arguments?.round).catch(() => null);
      name = typeof round === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(round) ? `round:${round}` : name;
    }
    return env.ROUND.get(env.ROUND.idFromName(name)).fetch(request);
  },
};
