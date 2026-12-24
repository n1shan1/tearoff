import expo from "eslint-config-expo/flat.js";

// TypeScript checks every import already, and the plugin's own lookup doesn't find its resolver here.
const imports = Object.fromEntries([...new Set(expo.flatMap((part) => Object.keys(part.rules ?? {})))].filter((rule) => rule.startsWith("import/")).map((rule) => [rule, "off"]));

export default [{ ignores: ["dist/", ".expo/", "node_modules/"] }, ...expo, { rules: imports }];
