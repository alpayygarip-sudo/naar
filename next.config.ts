import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Turbopack'e bu paketleri tarayıcı için derlememesini (Node.js paketi olduklarını) söylüyoruz:
  serverExternalPackages: ['@prisma/client', 'prisma', '@pinecone-database/pinecone'],
};

export default nextConfig;