/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@workspace/ui",
    "@workspace/shared-kernel",
    "@workspace/db",
    "@workspace/drafts",
    "@workspace/area",
    "@workspace/projects",
    "@workspace/funding",
    "@workspace/budget",
    "@workspace/decisions",
    "@workspace/participation",
    "@workspace/representation",
    "@workspace/parliament",
  ],
}

export default nextConfig
