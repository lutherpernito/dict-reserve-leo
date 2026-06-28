/** @type {import('next').NextConfig} */
const nextConfig = {
  // Give each dev server its own build output directory.
  // This bypasses Next.js 16's single-instance lock which prevents
  // two dev servers from sharing the same .next folder.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
};

export default nextConfig;
