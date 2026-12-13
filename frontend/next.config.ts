import dotenv from "dotenv";
import { resolve } from "node:path";
import type { NextConfig } from "next";

dotenv.config({ path: resolve(process.cwd(), "..", ".env") });

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_MIDTRANS_CLIENT_KEY: process.env.MIDTRANS_CLIENT_KEY,
    NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION: process.env.MIDTRANS_IS_PRODUCTION,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
};

export default nextConfig;
