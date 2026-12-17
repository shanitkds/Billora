import type { Metadata } from "next";
import { PageHeader } from "@/src/components/layout/PageHeader";
import { NotificationList } from "@/src/features/notifications/components/NotificationList";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" description="Updates about your invoices." />
      <NotificationList />
    </div>
  );
}
