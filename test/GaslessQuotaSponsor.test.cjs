const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("369HZ GaslessQuotaSponsor", function () {
  async function setup() {
    const [owner, user, relayer, stranger] = await ethers.getSigners();
    const Sponsor = await ethers.getContractFactory("GaslessQuotaSponsor", owner);
    const sponsor = await Sponsor.deploy(3);
    const Demo = await ethers.getContractFactory("DemoAction", owner);
    const demo = await Demo.deploy();
    await sponsor.setAllowedTarget(await demo.getAddress(), true);
    const network = await ethers.provider.getNetwork();
    const domain = {
      name: "369HZ Gasless Sponsor",
      version: "1",
      chainId: network.chainId,
      verifyingContract: await sponsor.getAddress()
    };
    const types = {
      Activate: [
        { name: "user", type: "address" },
        { name: "quota", type: "uint256" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" }
      ],
      Execute: [
        { name: "user", type: "address" },
        { name: "target", type: "address" },
        { name: "dataHash", type: "bytes32" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" }
      ]
    };
    return { owner, user, relayer, stranger, sponsor, demo, domain, types };
  }

  async function activate(ctx, quota = 2) {
    const deadline = BigInt((await ethers.provider.getBlock("latest")).timestamp + 600);
    const sig = await ctx.user.signTypedData(ctx.domain, { Activate: ctx.types.Activate }, {
      user: ctx.user.address, quota, nonce: 0, deadline
    });
    await ctx.sponsor.connect(ctx.relayer).activateWithSig(ctx.user.address, quota, deadline, sig);
    return deadline;
  }

  async function signedCall(ctx, nonce = 0) {
    const data = ctx.demo.interface.encodeFunctionData("record", [ctx.user.address, ethers.encodeBytes32String("369HZ")]);
    const deadline = BigInt((await ethers.provider.getBlock("latest")).timestamp + 600);
    const sig = await ctx.user.signTypedData(ctx.domain, { Execute: ctx.types.Execute }, {
      user: ctx.user.address,
      target: await ctx.demo.getAddress(),
      dataHash: ethers.keccak256(data),
      nonce,
      deadline
    });
    return { data, deadline, sig };
  }

  it("activates once and records the configured quota", async function () {
    const c = await setup();
    await activate(c, 2);
    expect(await c.sponsor.isActive(c.user.address)).to.equal(true);
    expect(await c.sponsor.remainingQuota(c.user.address)).to.equal(2);
    await expect(activate(c, 2)).to.be.revertedWithCustomError(c.sponsor, "AlreadyActive");
  });

  it("lets a relayer pay gas while quota is enforced on-chain", async function () {
    const c = await setup();
    await activate(c, 1);
    const call = await signedCall(c);
    await expect(c.sponsor.connect(c.relayer).execute(c.user.address, await c.demo.getAddress(), call.data, call.deadline, call.sig))
      .to.emit(c.sponsor, "SponsoredCall");
    expect(await c.sponsor.remainingQuota(c.user.address)).to.equal(0);
    expect(await c.demo.actionCount(c.user.address)).to.equal(1);
  });

  it("rejects a replayed signature", async function () {
    const c = await setup();
    await activate(c, 2);
    const call = await signedCall(c);
    await c.sponsor.connect(c.relayer).execute(c.user.address, await c.demo.getAddress(), call.data, call.deadline, call.sig);
    await expect(c.sponsor.connect(c.relayer).execute(c.user.address, await c.demo.getAddress(), call.data, call.deadline, call.sig))
      .to.be.revertedWithCustomError(c.sponsor, "InvalidSignature");
  });

  it("rejects execution after quota is exhausted", async function () {
    const c = await setup();
    await activate(c, 1);
    const first = await signedCall(c, 0);
    await c.sponsor.connect(c.relayer).execute(c.user.address, await c.demo.getAddress(), first.data, first.deadline, first.sig);
    const second = await signedCall(c, 1);
    await expect(c.sponsor.connect(c.relayer).execute(c.user.address, await c.demo.getAddress(), second.data, second.deadline, second.sig))
      .to.be.revertedWithCustomError(c.sponsor, "QuotaExceeded");
  });

  it("rejects a call to a target outside the allowlist", async function () {
    const c = await setup();
    await activate(c, 2);
    const call = await signedCall(c);
    await expect(c.sponsor.connect(c.relayer).execute(c.user.address, c.stranger.address, call.data, call.deadline, call.sig))
      .to.be.revertedWithCustomError(c.sponsor, "TargetNotAllowed");
  });

  it("rejects an expired authorization", async function () {
    const c = await setup();
    await activate(c, 2);
    const data = c.demo.interface.encodeFunctionData("record", [c.user.address, ethers.encodeBytes32String("expired")]);
    const deadline = BigInt((await ethers.provider.getBlock("latest")).timestamp - 1);
    const sig = await c.user.signTypedData(c.domain, { Execute: c.types.Execute }, {
      user: c.user.address, target: await c.demo.getAddress(), dataHash: ethers.keccak256(data), nonce: 0, deadline
    });
    await expect(c.sponsor.connect(c.relayer).execute(c.user.address, await c.demo.getAddress(), data, deadline, sig))
      .to.be.revertedWithCustomError(c.sponsor, "Expired");
  });
});
