/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow the live preview origin (sandbox/browser) to load dev assets.
  allowedDevOrigins: ['*'],
  // The dashboard reaches the API through server-side rewrites. Browser
  // code only ever requests relative /api/v1/* URLs (spec: no localhost calls
  // from browser-facing code).
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `http://127.0.0.1:${process.env.API_PORT ?? 4000}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
