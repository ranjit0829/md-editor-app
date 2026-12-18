import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Text Files",
  description: "Sign in with a social account and store your text files.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
