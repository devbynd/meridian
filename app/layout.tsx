import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import Providers from "./providers";
import { ReactNode } from "react";
import { startCronJob } from "@/lib/cron";
import "react-loading-skeleton/dist/skeleton.css";



startCronJob();

const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BYND Dashboard",
  description: "BYND Digital Analytics Dashboard",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
<body className={`${montserrat.className} antialiased`}>        
  <Providers>{children}</Providers>
      </body>
    </html>
  );
}