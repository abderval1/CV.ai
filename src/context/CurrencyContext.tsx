import React, { createContext, useContext, useState, useEffect } from 'react';

export type SupportedCurrency = 'USD' | 'BRL';

export interface CurrencyConfig {
  code: SupportedCurrency;
  symbol: string;
  name: string;
  flag: string;
  exchangeRateToUSD: number; // 1 USD = X in this currency
  format: (amountInUSD: number) => string;
}

const formatDecimal = (val: number) => {
  const num = Number(val);
  const safeVal = Number.isFinite(num) ? Math.max(0, num) : 0;
  const rounded = Math.round(safeVal * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2);
};

export const CURRENCIES: Record<SupportedCurrency, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar (USD)',
    flag: '🇺🇸',
    exchangeRateToUSD: 1,
    format: (amt) => `$${formatDecimal(amt)}`
  },
  BRL: {
    code: 'BRL',
    symbol: 'R$',
    name: 'Brazilian Real (BRL)',
    flag: '🇧🇷',
    exchangeRateToUSD: 5.4,
    format: (amt) => {
      const safeAmt = Number.isFinite(Number(amt)) ? Number(amt) : 0;
      return `R$ ${formatDecimal(safeAmt * 5.4)}`;
    }
  }
};

interface CurrencyContextType {
  currency: SupportedCurrency;
  setCurrency: (c: SupportedCurrency) => void;
  config: CurrencyConfig;
  formatPrice: (amountInUSD: number) => string;
  convertFromUSD: (amountInUSD: number, targetCurrency?: SupportedCurrency) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => {
    try {
      const saved = localStorage.getItem('saas_currency');
      return saved === 'BRL' || saved === 'USD' ? saved : 'USD';
    } catch {
      return 'USD';
    }
  });

  const setCurrency = (c: SupportedCurrency) => {
    const safeCurrency: SupportedCurrency = c === 'BRL' ? 'BRL' : 'USD';
    setCurrencyState(safeCurrency);
    try {
      localStorage.setItem('saas_currency', safeCurrency);
    } catch {
      // ignore storage restrictions
    }
  };

  const config = CURRENCIES[currency] || CURRENCIES.USD;

  const formatPrice = (amountInUSD: number) => {
    return config.format(amountInUSD);
  };

  const convertFromUSD = (amountInUSD: number, targetCurrency?: SupportedCurrency) => {
    const target = targetCurrency || currency;
    const rate = CURRENCIES[target]?.exchangeRateToUSD ?? 1;
    const safeAmt = Number.isFinite(Number(amountInUSD)) ? Number(amountInUSD) : 0;
    return Math.round(safeAmt * rate * 100) / 100;
  };

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, config, formatPrice, convertFromUSD }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};
