import Link from "next/link";

export default function NotFound() {
  return (
    <div className="dpp-intro">
      <h1>Страница не найдена</h1>
      <Link href="/" className="btn dpp-button">
        К проверке паспорта
      </Link>
    </div>
  );
}
