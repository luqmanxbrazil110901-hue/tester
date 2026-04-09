"use client";

import { Globe2 } from "lucide-react";

import { SUPPORTED_LOCALES, type Dictionary } from "@/lib/i18n";
import type { LocaleCode } from "@/lib/types";

export function LocaleSwitcher({
  currentLocale,
  dictionary,
  onChange,
}: Readonly<{
  currentLocale: LocaleCode;
  dictionary: Dictionary;
  onChange: (locale: LocaleCode) => void;
}>) {
  const labels: Record<LocaleCode, string> = {
    en: "English",
    "zh-CN": "中文",
    vi: "Tiếng Việt",
  };

  return (
    <div className="locale-switcher">
      <div className="locale-label">
        <Globe2 size={16} />
        <span>{dictionary.language}</span>
      </div>
      <div className="duration-row">
        {SUPPORTED_LOCALES.map((locale) => (
          <button
            className={`duration-chip ${currentLocale === locale ? "selected" : ""}`}
            key={locale}
            onClick={() => onChange(locale)}
            type="button"
          >
            {labels[locale]}
          </button>
        ))}
      </div>
    </div>
  );
}
