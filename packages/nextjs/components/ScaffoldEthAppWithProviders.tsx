"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { PassportShell } from "~~/components/passport/PassportShell";
import { wagmiConfig } from "~~/services/web3/wagmiConfig";

export function ScaffoldEthAppWithProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <PassportShell>{children}</PassportShell>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
