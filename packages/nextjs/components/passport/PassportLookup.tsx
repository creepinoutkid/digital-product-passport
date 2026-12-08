"use client";

import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { keccak256, toHex } from "viem";
import type { Address } from "viem";
import { usePublicClient } from "wagmi";
import { PASSPORT_CHAIN, PASSPORT_CONTRACT, getSerial, serialHint } from "~~/components/passport/shared";
import type { OwnershipEntry, Passport } from "~~/components/passport/shared";
import { useDeployedContractInfo, useScaffoldContract } from "~~/hooks/scaffold-eth";

type Lookup =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "missing"; serial: string }
  | { status: "found"; serial: string; passport: Passport; history: OwnershipEntry[] | null };

function PassportRecord({ serial, passport, history }: Extract<Lookup, { status: "found" }>) {
  return (
    <section className="dpp-record" aria-label="Результат проверки" data-testid="passport-result">
      <div className="dpp-record-data">
        <h2>{passport.name}</h2>
        <p className="dpp-record-serial">
          Серийный номер <code>{serial}</code>
        </p>
        <dl className="dpp-facts">
          <div>
            <dt>Текущий владелец</dt>
            <dd>
              <code>{passport.currentOwner}</code>
            </dd>
          </div>
          <div>
            <dt>Производитель</dt>
            <dd>
              <code>{passport.manufacturer}</code>
            </dd>
          </div>
          <div className="dpp-transfer-count">
            <dt>Смен владельца</dt>
            <dd>{passport.transferCount.toString()}</dd>
          </div>
        </dl>
      </div>
      <div className="dpp-history" aria-labelledby="ownership-history">
        <h2 id="ownership-history">История владения</h2>
        {history === null ? (
          <p className="dpp-message" data-tone="error">
            Не удалось загрузить события. Повторите проверку паспорта.
          </p>
        ) : history.length ? (
          <ol className="dpp-events" aria-label="События от выпуска до текущего владельца" role="list">
            {history.map(entry => (
              <li key={entry.transferCount.toString()}>
                <div className="dpp-event-label">
                  <strong>{entry.transferCount === 0n ? "Выпуск паспорта" : "Передача владения"}</strong>
                  <span>Блок {entry.blockNumber.toString()}</span>
                </div>
                <code>{entry.newOwner}</code>
              </li>
            ))}
          </ol>
        ) : (
          <p className="dpp-message">В журнале пока нет событий.</p>
        )}
      </div>
    </section>
  );
}

export function PassportLookup() {
  const [input, setInput] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ status: "idle" });
  const [invalidSerial, setInvalidSerial] = useState(false);
  const latest = useRef(0);
  const publicClient = usePublicClient({ chainId: PASSPORT_CHAIN.id });
  const { data: deployment, isLoading } = useDeployedContractInfo({
    contractName: PASSPORT_CONTRACT,
    chainId: PASSPORT_CHAIN.id,
  });
  const { data: contract } = useScaffoldContract({ contractName: PASSPORT_CONTRACT, chainId: PASSPORT_CHAIN.id });

  async function checkPassport(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = ++latest.current;
    const serial = getSerial(input);
    if (!serial) {
      setInvalidSerial(true);
      setLookup({ status: "error", message: "Проверьте формат серийного номера." });
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    if (!contract || !publicClient || !deployment) {
      setLookup({
        status: "error",
        message: "Реестр недоступен. Проверьте запуск сети и развёртывание контракта, затем обновите страницу.",
      });
      return;
    }

    setLookup({ status: "loading" });
    try {
      const blockNumber = await publicClient.getBlockNumber({ cacheTime: 0 });
      const passport = (await contract.read.getItem([serial], { blockNumber })) as Passport;
      if (request !== latest.current) return;
      if (!passport.exists) {
        setLookup({ status: "missing", serial });
        return;
      }

      let history: OwnershipEntry[] | null = null;
      try {
        const events = await publicClient.getContractEvents({
          address: deployment.address,
          abi: deployment.abi,
          eventName: "OwnershipTransferred",
          args: { itemId: keccak256(toHex(serial)) },
          fromBlock: BigInt(deployment.deployedOnBlock ?? 0),
          toBlock: blockNumber,
          strict: true,
        });
        history = events.map(log => {
          const args = log.args as { newOwner: Address; transferCount: bigint };
          return { newOwner: args.newOwner, transferCount: args.transferCount, blockNumber: log.blockNumber };
        });
        history.sort((first, second) =>
          first.transferCount < second.transferCount ? -1 : Number(first.transferCount > second.transferCount),
        );
      } catch {
        // The item can still be shown when its event query fails.
      }

      if (request === latest.current) setLookup({ status: "found", serial, passport, history });
    } catch {
      if (request === latest.current) {
        setLookup({ status: "error", message: "Не удалось прочитать паспорт. Проверьте сеть и повторите попытку." });
      }
    }
  }

  return (
    <>
      <div className="dpp-intro">
        <h1>Проверка паспорта</h1>
        <p>Введите серийный номер с товара, чтобы узнать, кто его зарегистрировал и как менялся владелец.</p>
      </div>
      <form
        className="dpp-lookup"
        name="passport-lookup"
        onSubmit={checkPassport}
        noValidate
        aria-busy={lookup.status === "loading"}
      >
        <label className="dpp-label" htmlFor="lookup-serial">
          Серийный номер
        </label>
        <div className="dpp-lookup-controls">
          <input
            id="lookup-serial"
            className="input dpp-input dpp-input-code"
            value={input}
            placeholder="Например, AU-26-0148"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={invalidSerial}
            aria-describedby={invalidSerial ? "lookup-feedback serial-hint" : "serial-hint"}
            onChange={event => {
              ++latest.current;
              setInput(event.target.value);
              setInvalidSerial(false);
              setLookup({ status: "idle" });
            }}
          />
          <button className="btn dpp-button" type="submit" disabled={lookup.status === "loading" || isLoading}>
            {lookup.status === "loading" ? "Проверяем…" : "Проверить паспорт"}
          </button>
        </div>
        <span className="dpp-hint" id="serial-hint">
          {serialHint}
        </span>
      </form>
      <div
        id="lookup-feedback"
        className="dpp-lookup-feedback"
        aria-live="polite"
        aria-atomic="true"
        data-testid="lookup-status"
      >
        {lookup.status === "loading" && <p className="dpp-message">Читаем данные из реестра…</p>}
        {lookup.status === "error" && (
          <p className="dpp-message" data-tone="error">
            {lookup.message}
          </p>
        )}
        {lookup.status === "missing" && (
          <p className="dpp-message">
            Паспорт <code>{lookup.serial}</code> не найден.
          </p>
        )}
        {lookup.status === "found" && <span className="sr-only">Паспорт {lookup.serial} найден.</span>}
      </div>
      {lookup.status === "found" && <PassportRecord {...lookup} />}
    </>
  );
}
