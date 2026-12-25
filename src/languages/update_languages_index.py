from pathlib import Path

TARGET = Path(r"D:\xampp\htdocs\TRACKLINK.ONLINE\src\languages\index.js")

CONTENT = """export {
  LanguageProvider,
  LocalizationProvider,
  useLocalization,
  useTranslation,
  useTranslationKeys,
  withBrandingVersion,
  useHeaderLogo,
  useLoginLogo,
} from './LanguageProvider';
export { default as LanguagesPage } from './LanguagePage';
export { default as tracklinkStrings } from './tracklinkStrings';
"""


def main() -> None:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(CONTENT.lstrip("\n"), encoding="utf-8", newline="\n")
    print(f"Updated {TARGET}")


if __name__ == "__main__":
    main()