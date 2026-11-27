import type { Metadata, Viewport } from "next";
import {
  Fraunces,
  Be_Vietnam_Pro,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/providers";
import { AppShell } from "@/components/app-shell";

// Display: serif biên tập có cá tính (nhấn mạnh cảm giác "ấn phẩm bảo an")
const display = Fraunces({
  subsets: ["latin", "vietnamese"],
  variable: "--ff-display",
  display: "swap",
});

const body = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--ff-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--ff-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AI Safe-Pay Workspace",
  description:
    "Nền tảng quản lý quỹ chung thông minh tích hợp AI phân tích ngữ cảnh và cơ chế đồng duyệt chống lừa đảo trực tuyến.",
};

export const viewport: Viewport = {
  themeColor: "#eee9db",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${display.variable} ${body.variable} ${mono.variable}`}
    >
      <body className="min-h-dvh">
        <div className="paper-field" aria-hidden />
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
