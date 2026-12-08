import { wagmiConnectors } from "./wagmiConnectors";
import { http } from "viem";
import { createConfig } from "wagmi";
import scaffoldConfig from "~~/scaffold.config";

export const enabledChains = scaffoldConfig.targetNetworks;
const [hardhat] = enabledChains;

export const wagmiConfig = createConfig({
  chains: enabledChains,
  connectors: wagmiConnectors(),
  multiInjectedProviderDiscovery: false,
  ssr: true,
  transports: {
    [hardhat.id]: http(undefined, { timeout: 8_000, retryCount: 0 }),
  },
});
