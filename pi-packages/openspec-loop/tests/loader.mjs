// Custom loader that rewrites .js imports to .ts for testing
import { existsSync } from "node:fs";

export function resolve(specifier, context, nextResolve) {
  // Only rewrite relative .js imports to .ts
  if (specifier.endsWith(".js") && (specifier.startsWith("./") || specifier.startsWith("../"))) {
    const tsSpecifier = specifier.replace(/\.js$/, ".ts");
    try {
      return nextResolve(tsSpecifier, context);
    } catch {
      // Fall through to default
    }
  }
  return nextResolve(specifier, context);
}
