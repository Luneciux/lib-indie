import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // O áudio de uma avaliação vai junto com ela.
  experimental: {
    serverActions: { bodySizeLimit: "3mb" },
    // Voltar para uma tela aberta há pouco é na hora. Qualquer mudança feita no app limpa essa memória.
    staleTimes: { dynamic: 60 },
  },
};

export default config;
