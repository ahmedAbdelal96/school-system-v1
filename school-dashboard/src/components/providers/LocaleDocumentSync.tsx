"use client";

import { useEffect } from "react";

// The root document layout persists across client-side locale navigation.
export function LocaleDocumentSync({ locale }: { locale: string }) {
  useEffect(() => {
    const isArabic = locale === "ar";
    document.documentElement.lang = locale;
    document.documentElement.dir = isArabic ? "rtl" : "ltr";
    document.body.classList.toggle("font-app-ar", isArabic);
    document.body.classList.toggle("font-app-en", !isArabic);
  }, [locale]);

  return null;
}
