export type CountryOption = {
  code: string;
  label: string;
};

export const countryOptions: CountryOption[] = [
  { code: "CZ", label: "Czech Republic" },
  { code: "SK", label: "Slovakia" },
  { code: "PL", label: "Poland" },
  { code: "DE", label: "Germany" },
  { code: "AT", label: "Austria" },
  { code: "HU", label: "Hungary" },
  { code: "RO", label: "Romania" },
  { code: "FR", label: "France" },
  { code: "IT", label: "Italy" },
  { code: "ES", label: "Spain" },
  { code: "NL", label: "Netherlands" },
  { code: "BE", label: "Belgium" },
  { code: "GB", label: "United Kingdom" },
  { code: "US", label: "United States" }
];

export const findCountryLabel = (code?: string) =>
  countryOptions.find((item) => item.code === code)?.label ?? code ?? "";
