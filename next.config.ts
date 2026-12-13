import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 인사지원팀 대시보드로 확장하면서 교육 화면을 /training 아래로 옮김 — 예전 주소(즐겨찾기·공유 링크) 연결용
  async redirects() {
    return [
      { source: "/schedule/programs/:path*", destination: "/training/programs/:path*", permanent: false },
      { source: "/schedule/:path*", destination: "/training/schedule/:path*", permanent: false },
      { source: "/schedule", destination: "/training/schedule", permanent: false },
      { source: "/tasks", destination: "/training/tasks", permanent: false },
      { source: "/trainings", destination: "/training/details", permanent: false },
      { source: "/trainees", destination: "/training/trainees", permanent: false },
      { source: "/vendors", destination: "/training/vendors", permanent: false },
    ];
  },
  experimental: {
    serverActions: {
      // 엑셀 일괄 업로드(최대 3MB) + multipart 여유분
      bodySizeLimit: "4mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
