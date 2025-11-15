"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDeployedContractInfo } from "./helper";
import { useWagmiEthers } from "./wagmi/useWagmiEthers";
import {
  FhevmInstance,
  buildParamsFromAbi,
  getEncryptionMethod,
  useFHEDecrypt,
  useFHEEncryption,
  useInMemoryStorage,
} from "@fhevm-sdk";
import { ethers } from "ethers";
import { useReadContract } from "wagmi";
import type { Contract } from "~~/utils/helper/contract";
import type { AllowedChainIds } from "~~/utils/helper/networks";

/**
 * @hook useFHEHomeSurvey
 * @description Handles encryption, submission and decryption for the FHEHomeSurvey contract.
 *              Works directly with numeric answers (number) without string/BigInt conversion.
 */
export const useFHEHomeSurvey = ({
  instance,
  initialMockChains,
}: {
  instance: FhevmInstance | undefined;
  initialMockChains?: Readonly<Record<number, string>>;
}) => {
  const { storage: signatureStore } = useInMemoryStorage();
  const { chainId, accounts, ethersReadonlyProvider, ethersSigner, isConnected } = useWagmiEthers(initialMockChains);

  const allowedChain = typeof chainId === "number" ? (chainId as AllowedChainIds) : undefined;
  const { data: surveyContract } = useDeployedContractInfo({
    contractName: "FHEHomeSurvey",
    chainId: allowedChain,
  });

  type SurveyInfo = Contract<"FHEHomeSurvey"> & { chainId?: number };

  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);

  const contractReady = Boolean(surveyContract?.address && surveyContract?.abi);
  const providerReady = Boolean(ethersReadonlyProvider);
  const signerReady = Boolean(ethersSigner);

  const getSurveyContract = (mode: "read" | "write") => {
    if (!contractReady) return undefined;
    const providerOrSigner = mode === "read" ? ethersReadonlyProvider : ethersSigner;
    if (!providerOrSigner) return undefined;
    return new ethers.Contract(surveyContract!.address, (surveyContract as SurveyInfo).abi, providerOrSigner);
  };

  const { data: encryptedSlot, refetch: reloadEncrypted } = useReadContract({
    address: contractReady ? (surveyContract!.address as `0x${string}`) : undefined,
    abi: contractReady ? ((surveyContract as SurveyInfo).abi as any) : undefined,
    functionName: "getEncryptedSurvey",
    args: [accounts?.[0] ?? ""],
    query: {
      enabled: !!(contractReady && providerReady),
      refetchOnWindowFocus: false,
    },
  });

  const encryptedHandle = useMemo(() => encryptedSlot as string | undefined, [encryptedSlot]);

  const alreadySubmitted = useMemo(() => {
    return (
      Boolean(encryptedHandle) &&
      encryptedHandle !== ethers.ZeroHash &&
      encryptedHandle !== "0x0" &&
      encryptedHandle !== "0x"
    );
  }, [encryptedHandle]);

  const decryptRequests = useMemo(() => {
    if (!contractReady || !encryptedHandle) return undefined;
    return [
      {
        handle: encryptedHandle,
        contractAddress: surveyContract!.address,
      },
    ] as const;
  }, [contractReady, surveyContract?.address, encryptedHandle]);

  const {
    decrypt,
    results,
    message: decryptMsg,
    canDecrypt,
    isDecrypting,
  } = useFHEDecrypt({
    instance,
    ethersSigner: ethersSigner as any,
    chainId,
    requests: decryptRequests,
    fhevmDecryptionSignatureStorage: signatureStore,
  });

  const [decodedNumber, setDecodedNumber] = useState<number | null>(null);

  // Convert decrypted bigint → number
  useEffect(() => {
    if (!results || Object.keys(results).length === 0) return;
    const key = Object.keys(results)[0];
    const decrypted = results[key];
    if (typeof decrypted === "bigint") {
      setDecodedNumber(Number(decrypted));
    }
  }, [results]);

  useEffect(() => {
    if (decryptMsg) setFeedback(decryptMsg);
  }, [decryptMsg]);

  const { encryptWith } = useFHEEncryption({
    instance,
    ethersSigner: ethersSigner as any,
    contractAddress: surveyContract?.address,
  });

  const getEncryptMethod = (fn: "submitSurvey") => {
    const entry = surveyContract?.abi.find(i => i.type === "function" && i.name === fn);
    if (!entry) return { method: undefined, err: `Missing ABI for function: ${fn}` };
    return { method: getEncryptionMethod(entry.inputs?.[0]?.internalType), err: undefined };
  };

  const sendSurvey = useCallback(
    async (answerNumber: number) => {
      if (answerNumber == null || pending) return;
      setPending(true);

      try {
        setFeedback(`Encrypting and submitting your survey data...`);

        const { method, err } = getEncryptMethod("submitSurvey");
        if (!method) return setFeedback(err ?? "Unable to detect encryption method");

        const encryptedPayload = await encryptWith(ctx => (ctx as any)[method](answerNumber));
        if (!encryptedPayload) return setFeedback("Encryption failed");

        const write = getSurveyContract("write");
        if (!write) return setFeedback("Contract instance unavailable");

        const params = buildParamsFromAbi(encryptedPayload, [...surveyContract!.abi] as any[], "submitSurvey");

        const tx = await write.submitSurvey(...params, { gasLimit: 400_000 });
        await tx.wait();

        await reloadEncrypted();
        setFeedback("✅ Survey submitted successfully!");
      } catch (e) {
        setFeedback(`❌ ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        setPending(false);
      }
    },
    [encryptWith, getSurveyContract, surveyContract?.abi, pending],
  );

  return {
    sendSurvey,
    decrypt,
    canDecrypt,
    isDecrypting,
    decodedNumber,
    encryptedHandle,
    alreadySubmitted,
    feedback,
    pending,
    hasContract: contractReady,
    hasSigner: signerReady,
    accounts,
    chainId,
    isConnected,
  };
};
