import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CraftBox-AI Backend API",
  description: "API & MongoDB database server for CraftBox-AI",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
