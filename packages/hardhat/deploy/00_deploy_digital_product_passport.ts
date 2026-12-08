import { artifacts, deployScript } from "../rocketh/deploy.js";

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;
    await env.deploy("DigitalProductPassport", {
      account: deployer,
      artifact: artifacts.DigitalProductPassport,
      args: [deployer],
    });
  },
  { tags: ["DigitalProductPassport"] },
);
