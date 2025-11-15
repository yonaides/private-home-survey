import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FHEHomeSurvey, FHEHomeSurvey__factory } from "../types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Participants = {
  owner: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function setupContract() {
  const factory = (await ethers.getContractFactory("FHEHomeSurvey")) as FHEHomeSurvey__factory;
  const contract = (await factory.deploy()) as FHEHomeSurvey;
  return contract;
}

describe("FHEHomeSurvey Contract", function () {
  let signers: Participants;
  let survey: FHEHomeSurvey;

  before(async () => {
    const allSigners = await ethers.getSigners();
    signers = { owner: allSigners[0], alice: allSigners[1], bob: allSigners[2] };
  });

  beforeEach(async function () {
    if (!fhevm.isMock) {
      console.warn("⚠️  This suite requires FHEVM mock environment");
      this.skip();
    }
    survey = await setupContract();
  });

  it("allows a participant to submit and decrypt a number", async () => {
    const answer = 1234; // số uint32
    const encrypted = await fhevm
      .createEncryptedInput(await survey.getAddress(), signers.alice.address)
      .add32(answer)
      .encrypt();

    await survey.connect(signers.alice).submitSurvey(encrypted.handles[0], encrypted.inputProof);

    expect(await survey.isCompleted(signers.alice.address)).to.be.true;

    const stored = await survey.getEncryptedSurvey(signers.alice.address);
    const decrypted = await fhevm.userDecryptEuint(FhevmType.euint32, stored, await survey.getAddress(), signers.alice);

    expect(decrypted).to.eq(answer);
  });

  it("prevents multiple submissions from the same participant", async () => {
    const first = await fhevm
      .createEncryptedInput(await survey.getAddress(), signers.alice.address)
      .add32(1111)
      .encrypt();
    await survey.connect(signers.alice).submitSurvey(first.handles[0], first.inputProof);

    const second = await fhevm
      .createEncryptedInput(await survey.getAddress(), signers.alice.address)
      .add32(2222)
      .encrypt();

    await expect(survey.connect(signers.alice).submitSurvey(second.handles[0], second.inputProof)).to.be.revertedWith(
      "Already submitted",
    );
  });

  it("allows multiple participants to submit independently", async () => {
    const aliceEnc = await fhevm
      .createEncryptedInput(await survey.getAddress(), signers.alice.address)
      .add32(1010)
      .encrypt();
    const bobEnc = await fhevm
      .createEncryptedInput(await survey.getAddress(), signers.bob.address)
      .add32(2020)
      .encrypt();

    await survey.connect(signers.alice).submitSurvey(aliceEnc.handles[0], aliceEnc.inputProof);
    await survey.connect(signers.bob).submitSurvey(bobEnc.handles[0], bobEnc.inputProof);

    const aliceDec = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      await survey.getEncryptedSurvey(signers.alice.address),
      await survey.getAddress(),
      signers.alice,
    );
    const bobDec = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      await survey.getEncryptedSurvey(signers.bob.address),
      await survey.getAddress(),
      signers.bob,
    );

    expect(aliceDec).to.eq(1010);
    expect(bobDec).to.eq(2020);
  });

  it("ensures ciphertexts differ for same number from different participants", async () => {
    const value = 5555;
    const encAlice = await fhevm
      .createEncryptedInput(await survey.getAddress(), signers.alice.address)
      .add32(value)
      .encrypt();
    const encBob = await fhevm
      .createEncryptedInput(await survey.getAddress(), signers.bob.address)
      .add32(value)
      .encrypt();

    await survey.connect(signers.alice).submitSurvey(encAlice.handles[0], encAlice.inputProof);
    await survey.connect(signers.bob).submitSurvey(encBob.handles[0], encBob.inputProof);

    const aliceStored = await survey.getEncryptedSurvey(signers.alice.address);
    const bobStored = await survey.getEncryptedSurvey(signers.bob.address);

    expect(aliceStored).to.not.eq(bobStored);
  });

  it("returns false for non-participants", async () => {
    expect(await survey.isCompleted(signers.bob.address)).to.be.false;
  });
});
