import type { Metadata } from "next";
import { PassportOperations } from "~~/components/passport/PassportOperations";

export const metadata: Metadata = {
  title: "Операции с паспортом",
};

export default function Operations() {
  return <PassportOperations />;
}
