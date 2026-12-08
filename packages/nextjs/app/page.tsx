import type { Metadata } from "next";
import { PassportLookup } from "~~/components/passport/PassportLookup";

export const metadata: Metadata = {
  title: "Проверка паспорта",
};

export default function Home() {
  return <PassportLookup />;
}
