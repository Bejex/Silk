/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Tree-shake large icon/util barrels into per-symbol imports so unused exports
  // are dropped from each route's bundle (notably lucide-react).
  // TEMP (local dev only — Claude): disabled to fix a hanging cold `next dev`
  // compile of icon-heavy routes. Restore before committing / for prod builds.
  // experimental: {
  //   optimizePackageImports: ["lucide-react"],
  // },
};

export default nextConfig;
