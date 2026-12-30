// The same firm service on plain memory, for the local server and the tests.
import { Sealed } from "../site/core/sealed.js";
import { FirmService } from "./service.js";

export async function memoryFirm(firm, origins, fetcher = fetch) {
  const identity = await Sealed.newIdentity();
  const parties = new Map();
  return new FirmService({
    firm: firm,
    origins: origins,
    vault: { identity: async () => identity, admit: async () => true },
    rounds: (id) => ({ load: async () => parties.get(id) || null, save: async (party) => { parties.set(id, party); } }),
    fetch: fetcher,
  });
}
