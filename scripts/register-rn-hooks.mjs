import { register } from "node:module";

globalThis.__DEV__ = false;
register(new URL("./rn-hooks.mjs", import.meta.url));
