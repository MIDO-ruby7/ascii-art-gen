import { Outlet } from "react-router-dom";
import SiteHeader from "@/components/SiteHeader";

export default function AppShell() {
  return (
    <div className="min-h-screen bg-page text-white">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 pb-16 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
