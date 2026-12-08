import type { ReactNode } from "react";
import type { Metadata } from "next";
import { ScaffoldEthAppWithProviders } from "~~/components/ScaffoldEthAppWithProviders";
import "~~/styles/globals.css";
import "~~/styles/passport.css";

export const metadata: Metadata = {
  title: { default: "Паспорт товара", template: "%s · Паспорт товара" },
  description: "Реестр цифровых паспортов товаров и история владения.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <ScaffoldEthAppWithProviders>{children}</ScaffoldEthAppWithProviders>
      </body>
    </html>
  );
}
