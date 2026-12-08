"use client";

import { useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { getAddress, isAddress, zeroAddress } from "viem";
import type { Hash } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import {
  PASSPORT_CHAIN,
  PASSPORT_CONTRACT,
  describeWalletError,
  getSerial,
  serialHint,
} from "~~/components/passport/shared";
import { useDeployedContractInfo } from "~~/hooks/scaffold-eth";

type Operation = "mint" | "transfer";
type Field = "serial" | "name" | "address";
type Feedback = {
  phase: "preparing" | "signing" | "pending" | "success" | "error";
  message: string;
  hash?: Hash;
  field?: Field;
};

const operations = {
  mint: {
    heading: "Регистрация товара",
    description: "Производитель выпускает паспорт и становится его первым владельцем.",
    action: "Зарегистрировать товар",
  },
  transfer: {
    heading: "Передача владения",
    description: "Текущий владелец передаёт паспорт на адрес покупателя.",
    action: "Передать владение",
  },
} as const;

function OperationForm({
  operation,
  feedback,
  busy,
  blocked,
  onEdit,
  onSubmit,
}: {
  operation: Operation;
  feedback?: Feedback;
  busy: boolean;
  blocked: boolean;
  onEdit: () => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}) {
  const { heading, description, action } = operations[operation];
  const headingId = `${operation}-heading`;
  const serialId = `${operation}-serial`;
  const feedbackId = `${operation}-feedback`;
  const isMint = operation === "mint";
  const field = isMint ? "name" : "address";
  const fieldId = `${operation}-${field}`;

  return (
    <section className="dpp-operation" aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      <p className="dpp-operation-description">{description}</p>
      <form
        name={operation}
        aria-labelledby={headingId}
        className="dpp-form"
        onSubmit={onSubmit}
        noValidate
        aria-busy={busy}
      >
        <div className="dpp-field">
          <label className="dpp-label" htmlFor={serialId}>
            Серийный номер
          </label>
          <input
            id={serialId}
            name="serial"
            className="input dpp-input dpp-input-code"
            placeholder="AU-26-0148"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={busy}
            aria-invalid={feedback?.field === "serial"}
            aria-describedby={feedback?.field === "serial" ? feedbackId : undefined}
            onChange={onEdit}
          />
        </div>
        <div className="dpp-field">
          <label className="dpp-label" htmlFor={fieldId}>
            {isMint ? "Название товара" : "Адрес нового владельца"}
          </label>
          <input
            id={fieldId}
            name={field}
            className={`input dpp-input${isMint ? "" : " dpp-input-code"}`}
            placeholder={isMint ? "Например, Auralis Studio One" : "0x…"}
            autoComplete="off"
            autoCapitalize={isMint ? undefined : "none"}
            spellCheck={false}
            disabled={busy}
            aria-invalid={feedback?.field === field}
            aria-describedby={feedback?.field === field ? feedbackId : undefined}
            onChange={onEdit}
          />
        </div>
        <button type="submit" className="btn dpp-button" disabled={blocked}>
          {action}
        </button>
      </form>
      <div
        id={feedbackId}
        className="dpp-operation-feedback"
        role="status"
        aria-atomic="true"
        data-testid={`${operation}-status`}
        data-phase={feedback?.phase ?? "idle"}
      >
        {feedback && (
          <>
            <p className="dpp-message" data-tone={feedback.phase}>
              {feedback.message}
            </p>
            {feedback.hash && (
              <p className="dpp-transaction-hash">
                Хеш транзакции
                <code>
                  {feedback.hash.slice(0, 18)}
                  <wbr />
                  {feedback.hash.slice(18, 34)}
                  <wbr />
                  {feedback.hash.slice(34, 50)}
                  <wbr />
                  {feedback.hash.slice(50)}
                </code>
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function PassportOperations() {
  const { address: account, chainId, connector } = useAccount();
  const publicClient = usePublicClient({ chainId: PASSPORT_CHAIN.id });
  const { writeContractAsync } = useWriteContract();
  const { data: deployment, isLoading } = useDeployedContractInfo({
    contractName: PASSPORT_CONTRACT,
    chainId: PASSPORT_CHAIN.id,
  });
  const [feedback, setFeedback] = useState<Partial<Record<Operation, Feedback>>>({});
  const [activeOperation, setActiveOperation] = useState<Operation | null>(null);
  const inFlight = useRef(false);

  function show(operation: Operation, update?: Feedback) {
    setFeedback(previous => ({ ...previous, [operation]: update }));
  }

  async function submit(event: SubmitEvent<HTMLFormElement>, operation: Operation) {
    event.preventDefault();
    if (inFlight.current || !account || chainId !== PASSPORT_CHAIN.id || !deployment || !publicClient) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const serial = getSerial(String(fields.get("serial") ?? ""));
    const name = String(fields.get("name") ?? "").trim();
    const recipient = String(fields.get("address") ?? "").trim();

    function invalid(field: Field, message: string) {
      show(operation, { phase: "error", field, message });
      (form.elements.namedItem(field) as HTMLInputElement | null)?.focus();
    }

    if (!serial) return invalid("serial", serialHint);
    if (operation === "mint" && (!name || new TextEncoder().encode(name).length > 96)) {
      return invalid("name", "Укажите название товара длиной до 96 байт.");
    }
    if (operation === "transfer" && (!isAddress(recipient) || recipient.toLowerCase() === zeroAddress)) {
      return invalid("address", "Введите действующий адрес кошелька из 42 символов, начиная с 0x.");
    }

    const call = {
      address: deployment.address,
      abi: deployment.abi,
      account,
      ...(operation === "mint"
        ? ({ functionName: "mintItem", args: [serial, name] } as const)
        : ({ functionName: "transferOwnership", args: [serial, getAddress(recipient)] } as const)),
    };

    inFlight.current = true;
    setActiveOperation(operation);
    let hash: Hash | undefined;
    try {
      show(operation, { phase: "preparing", message: "Проверяем условия операции…" });
      await publicClient.simulateContract(call);

      show(operation, { phase: "signing", message: "Подтвердите транзакцию в MetaMask…" });
      hash = await writeContractAsync({ ...call, connector, chainId: PASSPORT_CHAIN.id });
      show(operation, { phase: "pending", message: "Ожидаем подтверждения в сети…", hash });

      let replaced = false;
      const receipt = await publicClient.waitForTransactionReceipt({
        hash,
        confirmations: 1,
        timeout: 90_000,
        onReplaced: replacement => {
          hash = replacement.transaction.hash;
          replaced = replacement.reason !== "repriced";
        },
      });
      if (replaced || receipt.status !== "success") {
        show(operation, {
          phase: "error",
          message: replaced ? "Транзакция была заменена в MetaMask." : "Сеть отклонила транзакцию.",
          hash,
        });
        return;
      }

      const message =
        operation === "mint" ? `Паспорт ${serial} зарегистрирован.` : `Владение паспортом ${serial} передано.`;
      show(operation, { phase: "success", message, hash: receipt.transactionHash });
    } catch (error) {
      const fallback = hash
        ? "Не удалось получить подтверждение. Проверьте транзакцию в MetaMask."
        : "Не удалось выполнить операцию. Проверьте сеть и повторите попытку.";
      show(operation, { phase: "error", message: describeWalletError(error, fallback), hash });
    } finally {
      inFlight.current = false;
      setActiveOperation(null);
    }
  }

  const readyToWrite = account && chainId === PASSPORT_CHAIN.id && deployment;
  let connection = "";
  if (!account) connection = "Для записи подключите MetaMask.";
  else if (chainId !== PASSPORT_CHAIN.id) connection = "Для записи переключите MetaMask на сеть Hardhat.";
  else if (!deployment && !isLoading)
    connection = "Реестр недоступен. Проверьте запуск сети и развёртывание контракта, затем обновите страницу.";
  else if (isLoading) connection = "Подключаемся к реестру…";

  return (
    <>
      <div className="dpp-intro">
        <h1>Операции с паспортом</h1>
        <p>Выпустите цифровой паспорт или передайте владение через транзакцию в MetaMask.</p>
      </div>
      <div className="dpp-operation-notice" role="status">
        {connection}
      </div>
      <div className="dpp-operations">
        {(["mint", "transfer"] as const).map(operation => (
          <OperationForm
            key={operation}
            operation={operation}
            feedback={feedback[operation]}
            busy={activeOperation === operation}
            blocked={!readyToWrite || Boolean(activeOperation)}
            onEdit={() => show(operation)}
            onSubmit={event => submit(event, operation)}
          />
        ))}
      </div>
    </>
  );
}
