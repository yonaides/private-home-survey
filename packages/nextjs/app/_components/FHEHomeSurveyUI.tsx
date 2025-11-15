"use client";

import { useMemo, useState } from "react";
import { useFhevm } from "@fhevm-sdk";
import { Briefcase, DollarSign, Home, MapPin, User } from "lucide-react";
import { useAccount } from "wagmi";
import { RainbowKitCustomConnectButton } from "~~/components/helper/RainbowKitCustomConnectButton";
import { useFHEHomeSurvey } from "~~/hooks/useFHEHomeSurvey";

export const FHEHomeSurveyUI = () => {
  const { isConnected, chain } = useAccount();
  const chainId = chain?.id;
  const provider = useMemo(() => (typeof window !== "undefined" ? (window as any).ethereum : undefined), []);

  const initialMockChains = {
    11155111: `https://eth-sepolia.g.alchemy.com/v2/${process.env.NEXT_PUBLIC_ALCHEMY_API_KEY}`,
  };

  const { instance: fhevmInstance } = useFhevm({
    provider,
    chainId,
    initialMockChains,
    enabled: true,
  });

  const survey = useFHEHomeSurvey({ instance: fhevmInstance, initialMockChains });

  const [answers, setAnswers] = useState({ q1: 0, q2: 0, q3: 0, q4: 0 });
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [hasDecrypted, setHasDecrypted] = useState(false);

  const MAPS = {
    q1: { 1: "18–25", 2: "26–35", 3: "36–45", 4: "46+" },
    q2: { 1: "<$10000", 2: "$10000–20000", 3: "$20000–40000", 4: ">$40000" },
    q3: { 1: "New York", 2: "Los Angeles", 3: "Chicago", 4: "Houston" },
    q4: { 1: "$1M", 2: "$2M", 3: "$4M", 4: "$6M" },
  };

  const HOUSE_IMAGES = {
    1: "/house-1m.png",
    2: "/house-2m.png",
    3: "/house-4m.png",
    4: "/house-6m.png",
  };

  const allAnswered = answers.q1 && answers.q2 && answers.q3 && answers.q4;

  const handleSelect = (q: keyof typeof answers, val: number) => {
    if (!survey.alreadySubmitted && !hasDecrypted) {
      setAnswers(a => ({ ...a, [q]: val }));
    }
  };

  const handleSubmit = async () => {
    const combined = Number(`${answers.q1}${answers.q2}${answers.q3}${answers.q4}`);
    await survey.sendSurvey(combined);
    setJustSubmitted(true);
  };

  const handleDecrypt = async () => {
    await survey.decrypt();
    setHasDecrypted(true);
  };

  const displayResults = useMemo(() => {
    if (survey.decodedNumber) {
      const decStr = survey.decodedNumber.toString().padStart(4, "0");
      return {
        q1: Number(decStr[0]),
        q2: Number(decStr[1]),
        q3: Number(decStr[2]),
        q4: Number(decStr[3]),
      };
    }
    if (justSubmitted && !hasDecrypted) return answers;
    return null;
  }, [survey.decodedNumber, justSubmitted, hasDecrypted, answers]);

  const QUESTIONS = [
    {
      key: "q1",
      title: "Your age range",
      icon: <User className="w-6 h-6 text-purple-400" />,
      options: [1, 2, 3, 4],
      map: MAPS.q1,
    },
    {
      key: "q2",
      title: "Expected monthly salary",
      icon: <DollarSign className="w-6 h-6 text-purple-400" />,
      options: [1, 2, 3, 4],
      map: MAPS.q2,
    },
    {
      key: "q3",
      title: "Preferred city to buy house",
      icon: <MapPin className="w-6 h-6 text-purple-400" />,
      options: [1, 2, 3, 4],
      map: MAPS.q3,
    },
    {
      key: "q4",
      title: "Desired house price range",
      icon: <Briefcase className="w-6 h-6 text-purple-400" />,
      options: [1, 2, 3, 4],
      map: MAPS.q4,
    },
  ];

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-60px)] w-full text-center">
        <h2 className="text-3xl font-bold mb-4 text-purple-300">Connect your wallet to start the Home Survey 🏡</h2>
        <RainbowKitCustomConnectButton />
      </div>
    );
  }

  if (survey.alreadySubmitted && !survey.decodedNumber && !justSubmitted) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-60px)] w-full text-center">
        <Home className="w-12 h-12 text-purple-400 mb-4" />
        <h2 className="text-3xl font-bold mb-2 text-purple-300">You have submitted the survey!</h2>
        <p className="mb-6 text-gray-400">Decrypt your survey to view your results 🏡</p>
        <button
          onClick={handleDecrypt}
          disabled={!survey.canDecrypt || survey.isDecrypting}
          className="px-8 py-4 rounded-2xl font-bold text-lg shadow-lg text-white bg-gradient-to-r from-purple-700 via-indigo-700 to-blue-700 hover:scale-105 transition-transform disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {survey.isDecrypting ? "⏳ Decrypting..." : "🔓 Decrypt Survey"}
        </button>
        {survey.feedback && <p className="mt-4 text-gray-400 italic">{survey.feedback}</p>}
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-60px)] p-6 text-gray-100">
      <div className="text-center mb-10">
        <Home className="w-14 h-14 mx-auto text-purple-400 mb-3" />
        <h1 className="text-4xl font-extrabold mb-2 text-purple-300">Home Buying Survey 🏡</h1>
        <p className="text-gray-300 text-lg">Answer honestly — your data is encrypted using FHE 🔐</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {QUESTIONS.map(q => (
          <div
            key={q.key}
            className="bg-[#222244] p-6 rounded-3xl shadow-lg border border-[#444466] hover:shadow-purple-500/50 transition-shadow"
          >
            <div className="flex items-center gap-2 mb-4">
              {q.icon}
              <h2 className="font-semibold text-lg text-purple-200">{q.title}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {q.options.map(opt => {
                const active = hasDecrypted ? displayResults?.[q.key] === opt : answers[q.key] === opt;
                const disabled =
                  (survey.alreadySubmitted && hasDecrypted) || (survey.alreadySubmitted && !hasDecrypted);
                return (
                  <button
                    key={opt}
                    onClick={() => handleSelect(q.key as keyof typeof answers, opt)}
                    disabled={disabled}
                    className={`p-4 rounded-2xl border font-medium transition-all text-left ${
                      active
                        ? "bg-purple-600 border-purple-400 text-gray-100 shadow-inner transform scale-105"
                        : "bg-[#1f1f3d] border-[#333355] hover:bg-[#2c2c5a] hover:border-purple-400"
                    } ${disabled ? "opacity-60 cursor-not-allowed hover:scale-100" : ""}`}
                  >
                    <strong>{String.fromCharCode(64 + opt)}.</strong> {q.map[opt]}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {displayResults && (
        <div className="text-center mt-10 w-full">
          <h2 className="text-3xl font-bold mb-5 text-purple-400">
            {hasDecrypted ? "Decrypted Survey Results" : "Your Survey Results"}
          </h2>

          {displayResults.q4 && HOUSE_IMAGES[displayResults.q4] && (
            <div>
              <img
                src={HOUSE_IMAGES[displayResults.q4]}
                alt={`House ${MAPS.q4[displayResults.q4]}`}
                className="mx-auto rounded-3xl shadow-purple-500/50 w-full max-w-lg transform hover:scale-105 transition-transform"
              />
            </div>
          )}

          {justSubmitted && survey.feedback && <p className="mt-4 text-purple-300 font-semibold">{survey.feedback}</p>}
        </div>
      )}

      {!displayResults && !justSubmitted && (
        <div className="flex justify-center mt-10">
          <button
            onClick={handleSubmit}
            disabled={!allAnswered || survey.pending}
            className={`px-10 py-4 rounded-3xl font-bold text-lg shadow-lg text-white bg-gradient-to-r from-purple-700 via-indigo-700 to-blue-700 hover:scale-105 transition-transform ${
              !allAnswered ? "opacity-60 cursor-not-allowed hover:scale-100" : ""
            }`}
          >
            {survey.pending ? "⏳ Submitting..." : "🚀 Submit Survey"}
          </button>
        </div>
      )}
    </div>
  );
};
