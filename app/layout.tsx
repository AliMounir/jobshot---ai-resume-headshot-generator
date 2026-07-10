import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobShot - AI Resume Headshots",
  description: "Generate polished professional headshots for resumes and LinkedIn from a selfie.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
