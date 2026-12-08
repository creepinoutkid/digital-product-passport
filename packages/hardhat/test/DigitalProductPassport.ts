import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create("hardhat");

const serial = "AU-26-0148";
const productName = "Aurora X1";

async function deployPassport() {
  const [manufacturer, buyer, outsider] = await ethers.getSigners();
  const passport = await ethers.deployContract("DigitalProductPassport", [manufacturer.address], manufacturer);
  await passport.waitForDeployment();

  return { passport, manufacturer, buyer, outsider };
}

describe("DigitalProductPassport", function () {
  it("registers the passport and records the new owner after a transfer", async function () {
    const { passport, manufacturer, buyer } = await deployPassport();

    expect(await passport.getManufacturer()).to.equal(manufacturer.address);
    expect((await passport.getItem(serial)).exists).to.equal(false);

    await (await passport.mintItem(serial, productName)).wait();
    const registered = await passport.getItem(serial);
    expect(registered.exists).to.equal(true);
    expect(registered.name).to.equal(productName);
    expect(registered.manufacturer).to.equal(manufacturer.address);
    expect(registered.currentOwner).to.equal(manufacturer.address);
    expect(registered.transferCount).to.equal(0n);

    await (await passport.transferOwnership(serial, buyer.address)).wait();
    const transferred = await passport.getItem(serial);
    expect(transferred.manufacturer).to.equal(manufacturer.address);
    expect(transferred.currentOwner).to.equal(buyer.address);
    expect(transferred.transferCount).to.equal(1n);
  });

  it("emits OwnershipTransferred with the passport ID and both owner addresses", async function () {
    const { passport, manufacturer, buyer } = await deployPassport();
    await (await passport.mintItem(serial, productName)).wait();

    await expect(passport.transferOwnership(serial, buyer.address))
      .to.emit(passport, "OwnershipTransferred")
      .withArgs(ethers.id(serial), manufacturer.address, buyer.address, 1n);
  });

  it("rejects a transfer by a third party and preserves ownership", async function () {
    const { passport, manufacturer, buyer, outsider } = await deployPassport();
    await (await passport.mintItem(serial, productName)).wait();
    const caller = await ethers.getContractAt("DigitalProductPassport", await passport.getAddress(), outsider);

    await expect(caller.transferOwnership(serial, buyer.address)).to.be.revertedWith("Only current owner can transfer");

    const item = await passport.getItem(serial);
    expect(item.currentOwner).to.equal(manufacturer.address);
    expect(item.transferCount).to.equal(0n);
  });
});
