import { RemoteOkSource } from "./adapters/remoteok-source";
import { WeWorkRemotelySource } from "./adapters/weworkremotely-source";
import { SourceRegistry } from "./registry";

const registry = new SourceRegistry();
registry.register(new RemoteOkSource());
registry.register(new WeWorkRemotelySource());

export async function discoverJobs() {
  return registry.discoverAll();
}
