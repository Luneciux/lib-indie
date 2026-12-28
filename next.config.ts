import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // O áudio de uma avaliação vai junto com ela.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default config;
