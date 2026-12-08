"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { PASSPORT_CHAIN, describeWalletError } from "~~/components/passport/shared";

function WalletControls() {
  const { address, chainId, isConnected, isReconnecting } = useAccount();
  const { connectors, connectAsync, isPending: connecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: switching } = useSwitchChain();
  const [message, setMessage] = useState("");

  const connectWallet = async () => {
    const metaMask = connectors.find(connector => connector.id === "metaMask");
    if (!metaMask) {
      setMessage("Откройте приложение в браузере с расширением MetaMask.");
      return;
    }
    setMessage("");
    try {
      await connectAsync({ connector: metaMask });
    } catch (error) {
      setMessage(describeWalletError(error, "Не удалось подключить MetaMask. Повторите попытку."));
    }
  };

  const switchNetwork = async () => {
    setMessage("");
    try {
      await switchChainAsync({ chainId: PASSPORT_CHAIN.id });
    } catch (error) {
      setMessage(describeWalletError(error, "Не удалось переключить сеть. Выберите Hardhat в MetaMask."));
    }
  };

  const localNetwork = chainId === PASSPORT_CHAIN.id;

  return (
    <div className="dpp-wallet">
      <div className="dpp-wallet-controls">
        {isConnected && address ? (
          <>
            <span className="dpp-wallet-address" title={address} aria-label={`Кошелёк MetaMask ${address}`}>
              <span aria-hidden="true">
                {address.slice(0, 6)}…{address.slice(-4)}
              </span>
            </span>
            {!localNetwork && (
              <button type="button" className="btn dpp-button" onClick={switchNetwork} disabled={switching}>
                {switching ? "Переключаем сеть…" : "Переключить на Hardhat"}
              </button>
            )}
            <button
              type="button"
              className="btn dpp-button dpp-button-quiet"
              onClick={() => {
                setMessage("");
                disconnect();
              }}
            >
              Отключить
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn dpp-button dpp-button-quiet"
            onClick={connectWallet}
            disabled={connecting || isReconnecting}
          >
            {connecting || isReconnecting ? "Подключение…" : "Подключить MetaMask"}
          </button>
        )}
      </div>
      {message && (
        <p className="dpp-message dpp-wallet-message" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}

export function PassportShell({ children }: { children: ReactNode }) {
  const path = usePathname();

  return (
    <div className="dpp">
      <a className="dpp-skip" href="#passport-main">
        К содержанию
      </a>
      <header className="dpp-header">
        <div className="dpp-frame dpp-header-inner">
          <Link className="dpp-brand" href="/">
            <span className="dpp-brand-symbol" aria-hidden="true">
              <span />
            </span>
            Паспорт товара
          </Link>
          <nav className="dpp-nav" aria-label="Разделы реестра">
            <Link href="/" aria-current={path === "/" ? "page" : undefined}>
              Проверка
            </Link>
            <Link href="/operations" aria-current={path === "/operations" ? "page" : undefined}>
              Операции
            </Link>
          </nav>
          <WalletControls />
        </div>
      </header>
      <main id="passport-main" className="dpp-frame dpp-main" tabIndex={-1}>
        {children}
      </main>
      <footer className="dpp-footer">
        <div className="dpp-frame dpp-footer-inner">
          <span>Локальная сеть Hardhat · {PASSPORT_CHAIN.id}</span>
        </div>
      </footer>
    </div>
  );
}
