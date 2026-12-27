/** Static export for Cloudflare Pages (free tier). Dynamic paths like /split/<code>
 *  are served by public/_redirects and read client-side. */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
