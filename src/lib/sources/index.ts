import { ExampleSource } from "./adapters/example-source";
import { SourceRegistry } from "./registry";

const registry = new SourceRegistry();
registry.register(new ExampleSource());

export async function discoverJobs() {
  return registry.discoverAll();
}
