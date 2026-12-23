// @ts-check
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

/**
 * Lints the TypeScript in this workspace.
 *
 * `tools/validate` lints *content* (agent prompts, skills, markdown: invented commands, fabricated dates,
 * dollar amounts). This lints the code. Run it with `bun run lint`, or `bunx nx affected -t lint` for the
 * projects a change touches; CI gates on the same target.
 *
 * Deliberately not enabled:
 * - Formatting rules (indentation, quotes, semicolons). This is a linter, not a formatter: those rules would
 *   rewrite every file in the repository. Pick a formatter separately if we want one.
 * - Type-aware rules (`parserOptions.projectService`). `plugins/interstage` has no tsconfig.json, so there is
 *   no project to serve; every convention enforced below is decidable from the syntax tree alone.
 * - An extensionless-import rule. All 27 suffixed imports live in `tools/generators`, which Nx's devkit loads
 *   itself rather than through bun, so explicit `.ts` extensions are deliberate there.
 *
 * Ready to turn on, blocked on a refactor rather than on this file: the inline-cast rule below has 24
 * pre-existing sites, 10 of them one `(error as NodeJS.ErrnoException).code` idiom in the plugin's state,
 * credits and steering paths. Converting them means a shared guard plus imports across six files — a change
 * to runtime code that deserves its own review, not a linter install. The selector is:
 *   { selector: "MemberExpression > TSAsExpression",
 *     message: "Validate with an isDict check instead of an inline cast for member access." }
 */
export default defineConfig(
  globalIgnores([
    "**/node_modules/**",
    "**/dist/**",
    "**/.nx/**",
    "**/.interstage/**",
    "**/coverage/**",
    "**/*.d.ts",
  ]),
  {
    files: ["**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaVersion: "latest", sourceType: "module" },
    },
    rules: {
      // Repository conventions. Each has a written rule in CONTRIBUTING.md or docs/AUTHORING.md.
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none", ignoreRestSiblings: true },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: 'TSTypeReference > Identifier[name="ReturnType"]',
          message: "Name the type instead of ReturnType<typeof f>.",
        },
      ],
    },
  },
);
