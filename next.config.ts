
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
    ],
  },
  webpack: (config) => {
    // pdfjs-dist uses `canvas` which is a server-only dependency.
    // We can ignore it for the client build.
    config.resolve.alias.canvas = false;
    return config;
  },
};

export default nextConfig;
