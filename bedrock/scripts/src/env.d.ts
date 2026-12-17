// The script engine's console (it logs to the content log); the Minecraft modules bring their own types.
declare const console: { log(...a: unknown[]): void; warn(...a: unknown[]): void; error(...a: unknown[]): void };
