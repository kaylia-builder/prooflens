import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createAssuranceStore } from "./assurance.mjs";

export function createLocalPersistence(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  chmodSync(directory, 0o700);
  const file = (name) => join(directory, `${name}.json`);
  function read(name) {
    try { return JSON.parse(readFileSync(file(name), "utf8")); }
    catch (error) { if (error.code === "ENOENT") return undefined; throw error; }
  }
  function write(name, value) {
    const target = file(name);
    const temporary = `${target}.tmp`;
    writeFileSync(temporary, JSON.stringify(value), { mode: 0o600 });
    chmodSync(temporary, 0o600);
    renameSync(temporary, target);
  }
  const store = createAssuranceStore({ snapshot: read("orders"), persist: (value) => write("orders", value) });
  // Persist the signing key even before the first order so key pinning survives restarts.
  if (!read("orders")) write("orders", store.exportSnapshot());
  return { store, read, write };
}
