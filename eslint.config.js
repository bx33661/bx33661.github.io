import eslintPluginAstro from "eslint-plugin-astro";
import globals from "globals";
import tseslint from "typescript-eslint";

export default [
  ...tseslint.configs.recommended,
  ...eslintPluginAstro.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    rules: {
      "no-console": "off",
      "no-var": "off",
      "prefer-rest-params": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-expressions": "off",
      "@typescript-eslint/no-unused-vars": "warn",
    },
  },
  {
    files: ["src/interactive/kit/**/*.{ts,tsx,astro}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "astro:content",
              message: "@kit must stay blog-independent so it can be extracted into a standalone component library.",
            },
          ],
          patterns: [
            {
              group: [
                "@/components/*",
                "@/layouts/*",
                "@/pages/*",
                "@/config",
                "@/config/*",
                "@/lib/*",
                "@/i18n",
                "@/i18n/*",
                "@/data/*",
                "@/styles/*",
                "@/interactive/catalog/*",
                "@/interactive/essays/*",
                "../catalog/*",
                "../essays/*",
                "../../components/*",
                "../../layouts/*",
                "../../pages/*",
                "../../config*",
                "../../lib/*",
                "../../i18n*",
              ],
              message: "@kit must stay blog-independent so it can be extracted into a standalone component library.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/interactive/essays/**/*.{ts,tsx,astro}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/interactive/essays/*", "../*/*"],
              message: "Essays must not import internals from sibling essays; promote shared pieces to @kit.",
            },
          ],
        },
      ],
    },
  },
  {
    ignores: ["dist/**", ".astro/**", "public/pagefind/**", "public/vendor/**"],
  },
];
