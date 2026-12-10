import type { ReactNode } from "react";
import "./globals.css";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto w-full max-w-3xl px-6 py-10">{children}</div>
      </body>
    </html>
  );
}
