import type { Address } from "viem";
import { UserRejectedRequestError } from "viem";
import { hardhat } from "viem/chains";
import { getParsedError } from "~~/utils/scaffold-eth/getParsedError";

export const PASSPORT_CONTRACT = "DigitalProductPassport";
export const PASSPORT_CHAIN = hardhat;

export type Passport = {
  name: string;
  manufacturer: Address;
  currentOwner: Address;
  transferCount: bigint;
  exists: boolean;
};

export type OwnershipEntry = {
  newOwner: Address;
  transferCount: bigint;
  blockNumber: bigint;
};

const contractErrors = [
  ["Only current owner can transfer", "Передать паспорт может только текущий владелец."],
  ["Only manufacturer can mint", "Регистрация доступна только кошельку производителя."],
  ["Item already exists", "Паспорт с таким номером уже зарегистрирован."],
  ["Item not found", "Паспорт с таким номером не найден."],
  ["Invalid serial", "Проверьте формат серийного номера."],
  ["Invalid item name", "Проверьте длину названия товара."],
  ["Invalid new owner", "Укажите другой адрес нового владельца."],
] as const;

export function getSerial(input: string) {
  const serial = input.trim();
  return /^[A-Za-z0-9][A-Za-z0-9-]{2,31}$/.test(serial) ? serial.toUpperCase() : undefined;
}

export const serialHint = "От 3 до 32 латинских букв, цифр и дефисов. Начните с буквы или цифры.";

export function describeWalletError(error: unknown, fallback: string) {
  const cause = getParsedError(error);
  const message = error instanceof Error ? `${error.message}\n${cause}` : cause;
  if (error instanceof UserRejectedRequestError || /user (rejected|denied)|request rejected by user/i.test(message)) {
    return "Действие отменено в MetaMask.";
  }
  if (/Provider not found|ConnectorNotFound|injected provider/i.test(message)) {
    return "Откройте приложение в браузере с расширением MetaMask.";
  }
  if (/insufficient funds/i.test(message)) {
    return "На кошельке недостаточно тестовых ETH для комиссии.";
  }
  if (/already pending/i.test(message)) {
    return "Откройте MetaMask и подтвердите или отклоните ожидающий запрос.";
  }
  return contractErrors.find(([reason]) => message.includes(reason))?.[1] ?? fallback;
}
