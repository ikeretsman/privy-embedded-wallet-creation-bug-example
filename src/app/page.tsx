"use client";

import { ArrowLeftIcon } from "@heroicons/react/16/solid";
import {
  useCreateWallet as useCreateEvmWallet,
  useLoginWithOAuth,
  usePrivy,
  useWallets as useWalletsEvm,
} from "@privy-io/react-auth";
import {
  useCreateWallet as useCreateSolanaWallet,
  useWallets as useWalletsSolana,
} from "@privy-io/react-auth/solana";
import Image from "next/image";
import { useCallback, useState } from "react";
import { ToastContainer } from "react-toastify";

import UserObject from "@/components/sections/user-object";
import { FullScreenLoader } from "@/components/ui/fullscreen-loader";
import { Header } from "@/components/ui/header";

type WalletCreateStatus = "idle" | "running" | "success" | "error";

type WalletCreateState = {
  overall: WalletCreateStatus;
  evm: WalletCreateStatus;
  solana: WalletCreateStatus;
};

const INITIAL_CREATE_STATE: WalletCreateState = {
  overall: "idle",
  evm: "idle",
  solana: "idle",
};

function Home() {
  const { ready, authenticated, logout, login } = usePrivy();
  const { wallets: evmWallets } = useWalletsEvm();
  const { wallets: solanaWallets } = useWalletsSolana();
  const { createWallet: createEvmWallet } = useCreateEvmWallet();
  const { createWallet: createSolanaWallet } = useCreateSolanaWallet();

  const [createState, setCreateState] =
    useState<WalletCreateState>(INITIAL_CREATE_STATE);
  const [createLogs, setCreateLogs] = useState<string[]>([]);

  const appendCreateLog = useCallback((message: string) => {
    const line = `${new Date().toISOString()} ${message}`;
    console.log(`[wallet-repro] ${line}`);
    setCreateLogs((prev) => [...prev, line]);
  }, []);

  const createMissingWallets = useCallback(async () => {
    const hasEvmWallet = evmWallets.some(
      (wallet) => wallet.connectorType === "embedded",
    );
    const hasSolanaWallet = solanaWallets.length > 0;

    setCreateState({
      overall: "running",
      evm: hasEvmWallet ? "success" : "running",
      solana: hasSolanaWallet ? "success" : "running",
    });
    setCreateLogs([]);

    appendCreateLog(
      `createMissingWallets start hasEvm=${hasEvmWallet} hasSolana=${hasSolanaWallet}`,
    );

    try {
      if (!hasEvmWallet) {
        appendCreateLog("EVM createWallet start");
        await createEvmWallet();
        appendCreateLog("EVM createWallet success");
        setCreateState((prev) => ({ ...prev, evm: "success" }));
      }

      if (!hasSolanaWallet) {
        appendCreateLog("Solana createWallet start");
        await createSolanaWallet();
        appendCreateLog("Solana createWallet success");
        setCreateState((prev) => ({ ...prev, solana: "success" }));
      }

      appendCreateLog("createMissingWallets complete");
      setCreateState((prev) => ({ ...prev, overall: "success" }));
    } catch (error) {
      appendCreateLog(
        `createMissingWallets error: ${error instanceof Error ? error.message : String(error)}`,
      );
      console.error("createMissingWallets error", error);
      setCreateState((prev) => ({
        ...prev,
        overall: "error",
        evm: prev.evm === "running" ? "error" : prev.evm,
        solana: prev.solana === "running" ? "error" : prev.solana,
      }));
    }
  }, [
    appendCreateLog,
    createEvmWallet,
    createSolanaWallet,
    evmWallets,
    solanaWallets,
  ]);

  const { initOAuth, loading: oauthLoading } = useLoginWithOAuth({
    onComplete: async (...params) => {
      console.dir(params, { depth: null });
      appendCreateLog("Google OAuth onComplete");
      await createMissingWallets();
    },
    onError: (error) => {
      console.error("OAuth error:", error);
      appendCreateLog(`OAuth error: ${error.message}`);
      setCreateState((prev) => ({ ...prev, overall: "error" }));
    },
  });

  if (!ready) {
    return <FullScreenLoader />;
  }

  return (
    <div
      className={`${authenticated ? "bg-[#E0E7FF66] md:max-h-[100vh] md:overflow-hidden" : "bg-transparent h-screen overflow-hidden"}`}
    >
      <Header authenticated={authenticated} />
      {authenticated ? (
        <section className="w-full flex flex-col md:flex-row h-screen pt-[60px]">
          <div className="flex-grow overflow-y-auto h-full p-4 pl-8">
            <button className="button" onClick={logout}>
              <ArrowLeftIcon className="h-4 w-4" strokeWidth={2} /> Logout
            </button>

            <div className="mt-4 mb-8 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">
                Embedded Wallet Repro
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Google OAuth triggers sequential embedded wallet creation: EVM,
                then Solana.
              </p>
              <div className="mt-4 grid gap-2 text-sm text-slate-700">
                <div>Overall: {createState.overall}</div>
                <div>EVM: {createState.evm}</div>
                <div>Solana: {createState.solana}</div>
                <div>
                  Current embedded wallets: EVM{" "}
                  {
                    evmWallets.filter(
                      (wallet) => wallet.connectorType === "embedded",
                    ).length
                  }{" "}
                  / Solana {solanaWallets.length}
                </div>
              </div>
              <button
                className="mt-4 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                onClick={() => void createMissingWallets()}
                disabled={createState.overall === "running"}
              >
                {createState.overall === "running"
                  ? "Creating wallets..."
                  : "Run createMissingWallets again"}
              </button>
              <pre className="mt-4 max-h-64 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">
                {createLogs.length > 0
                  ? createLogs.join("\n")
                  : "No wallet creation logs yet."}
              </pre>
            </div>
          </div>
          <UserObject />
        </section>
      ) : (
        <section className="w-full flex flex-row justify-center items-center h-screen relative">
          <Image
            src="./BG.svg"
            alt="Background"
            fill
            style={{ objectFit: "cover", zIndex: 0 }}
            priority
          />
          <div className="z-10 flex flex-col items-center justify-center w-full h-full">
            <div className="flex h-10 items-center justify-center rounded-[20px] border border-white px-6 text-lg text-white font-abc-favorit">
              Next.js Demo
            </div>
            <div className="text-center mt-4 text-white text-7xl font-medium font-abc-favorit leading-[81.60px]">
              Starter repo
            </div>
            <div className="text-center text-white text-xl font-normal leading-loose mt-8">
              Get started developing with Privy using our Next.js starter repo
            </div>
            <div className="mt-15 flex w-full max-w-md flex-col gap-4">
              <button
                className="w-full rounded-full bg-white px-4 py-2 text-brand-off-black hover:bg-gray-100 lg:px-8 lg:py-4 lg:text-xl"
                onClick={() => initOAuth({ provider: "google" })}
                disabled={oauthLoading}
              >
                {oauthLoading ? "Opening Google..." : "Continue with Google"}
              </button>
              <button
                className="w-full rounded-full bg-white/10 px-4 py-2 text-white hover:bg-white/20 lg:px-8 lg:py-4 lg:text-xl"
                onClick={() => {
                  login();
                  setTimeout(() => {
                    (
                      document.querySelector(
                        'input[type="email"]',
                      ) as HTMLInputElement
                    )?.focus();
                  }, 150);
                }}
              >
                Get started
              </button>
            </div>
          </div>
        </section>
      )}

      <ToastContainer
        position="top-center"
        autoClose={5000}
        hideProgressBar
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        draggable={false}
        pauseOnHover
        limit={1}
        aria-label="Toast notifications"
        style={{ top: 58 }}
      />
    </div>
  );
}

export default Home;
