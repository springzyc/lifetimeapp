import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["three"],
  // Pin the workspace root — a stray node_modules in the parent directory
  // otherwise makes Next infer the root as ~/ai-work and break module
  // resolution (e.g. `@import "tailwindcss"` in globals.css).
  turbopack: {
    root: __dirname,
  },
  outputFileTracingRoot: __dirname,
  devIndicators: false,
};

export default withNextIntl(nextConfig);
