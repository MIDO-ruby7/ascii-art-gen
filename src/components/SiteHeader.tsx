import { NavLink } from "react-router-dom";
import AuthButton from "@/components/AuthButton";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { chromeEn as en } from "@/lib/chromeEn";
import { useAuth } from "@/lib/auth/context";

/** Bottom-border tabs (no boxed “button” chrome). */
const tabClass = ({ isActive }: { isActive: boolean }) =>
  [
    "inline-flex items-center border-b-2 px-3 py-3 text-xs font-mono tracking-wide transition-colors sm:text-sm",
    "-mb-px", // sit on the header rule
    isActive
      ? "border-neon-cyan text-neon-cyan"
      : "border-transparent text-gray-500 hover:border-neon-cyan/35 hover:text-neon-cyan/90",
  ].join(" ");

export default function SiteHeader() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-50 bg-black/85 shadow-[0_4px_24px_-4px_rgba(34,211,238,0.12)] backdrop-blur-md">
      <div className="mx-auto max-w-6xl border-b border-neon-cyan/25 px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div className="flex min-w-0 flex-1 flex-wrap items-end gap-x-4 gap-y-0 sm:gap-x-8">
            <NavLink
              to="/"
              className="group flex shrink-0 flex-col py-2 font-mono leading-tight no-underline"
              end
            >
              <span className="text-[10px] leading-4 text-neon-purple/90 sm:text-xs tracking-[0.2em] uppercase">
                {en.brand.ascii}
              </span>
              <span className="text-sm font-bold tracking-tight text-neon-cyan text-glow-cyan sm:text-base">
                {en.brand.artGen}
              </span>
            </NavLink>

            <nav className="flex flex-wrap items-end gap-x-0.5 sm:gap-x-1" aria-label={en.nav.ariaMain}>
              <NavLink to="/" className={tabClass} end>
                {en.nav.create}
              </NavLink>
              <NavLink to="/gallery" className={tabClass}>
                {en.nav.gallery}
              </NavLink>
              {user && (
                <NavLink to="/my-art" className={tabClass}>
                  {en.nav.myArt}
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 pb-2 pl-1 sm:gap-3">
            <LanguageSwitcher />
            <AuthButton />
          </div>
        </div>
      </div>
    </header>
  );
}
