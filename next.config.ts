import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Exposes the Maps key to the browser bundle under its existing name.
  env: {
    GOOGLE_MAPS_PLATFORM_KEY: process.env.GOOGLE_MAPS_PLATFORM_KEY ?? '',
  },
};

export default nextConfig;
