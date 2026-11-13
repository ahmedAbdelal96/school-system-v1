"use client";
import React, { useState } from "react";
import NativeSelect from "@/components/ui/native-select";

interface CountryCode {
  code: string;
  label: string;
}

interface PhoneInputProps {
  countries: CountryCode[];
  placeholder?: string;
  onChange?: (phoneNumber: string) => void;
  selectPosition?: "start" | "end"; // New prop for dropdown position
}

const PhoneInput: React.FC<PhoneInputProps> = ({
  countries,
  placeholder = "+1 (555) 000-0000",
  onChange,
  selectPosition = "start", // Default position is 'start'
}) => {
  const [selectedCountry, setSelectedCountry] = useState<string>("US");
  const [phoneNumber, setPhoneNumber] = useState<string>("+1");

  const countryCodes: Record<string, string> = countries.reduce(
    (acc, { code, label }) => ({ ...acc, [code]: label }),
    {}
  );

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCountry = e.target.value;
    setSelectedCountry(newCountry);
    setPhoneNumber(countryCodes[newCountry]);
    if (onChange) {
      onChange(countryCodes[newCountry]);
    }
  };

  const handlePhoneNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newPhoneNumber = e.target.value;
    setPhoneNumber(newPhoneNumber);
    if (onChange) {
      onChange(newPhoneNumber);
    }
  };

  return (
    <div className="relative flex">
      {/* Dropdown position: Start */}
      {selectPosition === "start" && (
        <div className="absolute">
          <NativeSelect
            value={selectedCountry}
            onChange={handleCountryChange}
            className="h-11 appearance-none rounded-l-lg border-0 border-r border-border-light bg-transparent py-3 pl-3.5 pr-8 leading-tight text-text-secondary shadow-none focus:ring-0"
          >
            {countries.map((country) => (
              <option
                key={country.code}
                value={country.code}
                className="text-text-secondary bg-surface-primary"
              >
                {country.code}
              </option>
            ))}
          </NativeSelect>
          <div className="absolute inset-y-0 flex items-center text-text-muted pointer-events-none bg-none right-3">
            <svg
              className="stroke-current"
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M4.79175 7.396L10.0001 12.6043L15.2084 7.396"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      )}

      {/* Input field */}
      <input
        type="tel"
        value={phoneNumber}
        onChange={handlePhoneNumberChange}
        placeholder={placeholder}
        className={`dark:bg-dark-900 h-11 w-full ${
          selectPosition === "start" ? "pl-[84px]" : "pr-[84px]"
        } rounded-lg border border-border-light bg-surface-primary py-3 px-4 text-sm text-text-primary shadow-theme-xs placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20`}
      />

      {/* Dropdown position: End */}
      {selectPosition === "end" && (
        <div className="absolute right-0">
          <NativeSelect
            value={selectedCountry}
            onChange={handleCountryChange}
            className="h-11 appearance-none rounded-r-lg border-0 border-l border-border-light bg-transparent py-3 pl-3.5 pr-8 leading-tight text-text-secondary shadow-none focus:ring-0"
          >
            {countries.map((country) => (
              <option
                key={country.code}
                value={country.code}
                className="text-text-secondary bg-surface-primary"
              >
                {country.code}
              </option>
            ))}
          </NativeSelect>
          <div className="absolute inset-y-0 flex items-center text-text-muted pointer-events-none right-3">
            <svg
              className="stroke-current"
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M4.79175 7.396L10.0001 12.6043L15.2084 7.396"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
};

export default PhoneInput;
