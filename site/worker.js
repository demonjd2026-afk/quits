// The main site's Worker. It serves files, and relays the assistant's model calls for
// visitors with no key of their own. Clearing rounds never pass through it.
import { DurableObject } from "cloudflare:workers";
import { AllowanceBook } from "./server/allowance-book.js";
import { Relay } from "./server/relay.js";

export class Allowance extends DurableObject {
  take(visitor, now) {
    return new AllowanceBook(this.ctx.storage).take(visitor, now);
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === Relay.PATH) {
      return new Relay({
        origins: [url.origin],
        config: { baseUrl: env.QUITS_LLM_BASE_URL, apiKey: env.QUITS_LLM_API_KEY, model: env.QUITS_LLM_MODEL },
        allowance: env.ALLOWANCE.get(env.ALLOWANCE.idFromName("site")),
        fetch: (target, init) => fetch(target, init),
      }).handle(request);
    }
    if (url.pathname === "/") {
      url.pathname = "/index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  },
};
