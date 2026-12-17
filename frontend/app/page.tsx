import { redirect } from "next/navigation";

/** "/" has no page of its own: proxy.ts sends guests to /login, everyone else lands on the dashboard. */
export default function Home() {
  redirect("/dashboard");
}
