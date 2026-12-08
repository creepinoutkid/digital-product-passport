import { injected } from "wagmi/connectors";

export const wagmiConnectors = () => [injected({ target: "metaMask", unstable_shimAsyncInject: true })];
