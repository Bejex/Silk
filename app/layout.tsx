import type { Metadata } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@/styles/tokens.css";
import "@/styles/components.css";
import "@/styles/shell.css";
import { Providers } from "@/components/Providers";
import { themeInitScript } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "Orbit",
  description: "On-premise, organization-aware project execution.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Apply saved theme before first paint to avoid a flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
