"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePreferences } from "./preferences";

export function SiteHeader() {
  const { language, setLanguage, theme, setTheme } = usePreferences();
  const pathname = usePathname();
  const vi = language === "vi";

  return (
    <>
      <a className="skip-link" href="#main-content">
        {vi ? "Chuyển đến nội dung" : "Skip to content"}
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link
            className="wordmark"
            href="/"
            aria-label={vi ? "Tour Advisor - Trang chủ" : "Tour Advisor home"}
          >
            <span className="brand-mark" aria-hidden="true">
              ✳
            </span>
            <span>
              tour<span className="brand-light">advisor</span>
            </span>
          </Link>
          <nav
            className="site-nav"
            aria-label={vi ? "Điều hướng chính" : "Main navigation"}
          >
            <Link
              className="header-link"
              href="/find"
              aria-current={pathname === "/find" ? "page" : undefined}
            >
              {vi ? "Tìm tour" : "Find a tour"}
            </Link>
            <div
              className="language-switch"
              role="group"
              aria-label={vi ? "Ngôn ngữ" : "Language"}
            >
              <button
                type="button"
                lang="en"
                aria-pressed={language === "en"}
                onClick={() => setLanguage("en")}
              >
                EN
              </button>
              <button
                type="button"
                lang="vi"
                aria-pressed={language === "vi"}
                onClick={() => setLanguage("vi")}
              >
                VI
              </button>
            </div>
            <button
              className="theme-toggle"
              type="button"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label={
                theme === "light"
                  ? vi
                    ? "Bật giao diện tối"
                    : "Switch to dark mode"
                  : vi
                    ? "Bật giao diện sáng"
                    : "Switch to light mode"
              }
              title={
                theme === "light"
                  ? vi
                    ? "Giao diện tối"
                    : "Dark mode"
                  : vi
                    ? "Giao diện sáng"
                    : "Light mode"
              }
            >
              {theme === "light" ? (
                <span aria-hidden="true">☾</span>
              ) : (
                <span aria-hidden="true">☀</span>
              )}
            </button>
          </nav>
        </div>
      </header>
    </>
  );
}
