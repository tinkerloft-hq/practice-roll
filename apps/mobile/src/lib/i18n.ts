import { getLocales } from "expo-localization";
import { isLocale, setLocale } from "@/paraglide/runtime";

export const initLocale = () => {
  const preferred = getLocales().find((locale) => isLocale(locale.languageCode));
  if (preferred?.languageCode && isLocale(preferred.languageCode)) {
    void setLocale(preferred.languageCode, { reload: false });
  }
};
