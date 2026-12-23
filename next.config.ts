import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // The floating dev indicator sits on top of the public site's WhatsApp button.
  devIndicators: false,
  allowedDevOrigins: ['hiddenmiles.adi.entropix.work', 'hiddenmiles.home.entropix.work', '192.168.29.115'],
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
