class CurrencyMeta {
  final String code;
  final String name;
  final String symbol;
  final int decimals;
  const CurrencyMeta(this.code, this.name, this.symbol, this.decimals);
}

const currencies = <CurrencyMeta>[
  CurrencyMeta('USD', 'US Dollar', r'$', 2),
  CurrencyMeta('CAD', 'Canadian Dollar', r'CA$', 2),
  CurrencyMeta('MXN', 'Mexican Peso', r'MX$', 2),
  CurrencyMeta('BRL', 'Brazilian Real', r'R$', 2),
  CurrencyMeta('GBP', 'British Pound', '£', 2),
  CurrencyMeta('EUR', 'Euro', '€', 2),
  CurrencyMeta('CHF', 'Swiss Franc', 'CHF', 2),
  CurrencyMeta('SEK', 'Swedish Krona', 'kr', 2),
  CurrencyMeta('PLN', 'Polish Zloty', 'zł', 2),
  CurrencyMeta('ZAR', 'South African Rand', 'R', 2),
  CurrencyMeta('GHS', 'Ghanaian Cedi', 'GH₵', 2),
  CurrencyMeta('NGN', 'Nigerian Naira', '₦', 2),
  CurrencyMeta('KES', 'Kenyan Shilling', 'KSh', 2),
  CurrencyMeta('AUD', 'Australian Dollar', r'A$', 2),
  CurrencyMeta('NZD', 'New Zealand Dollar', r'NZ$', 2),
  CurrencyMeta('JPY', 'Japanese Yen', '¥', 0),
  CurrencyMeta('KRW', 'South Korean Won', '₩', 0),
  CurrencyMeta('PHP', 'Philippine Peso', '₱', 2),
  CurrencyMeta('INR', 'Indian Rupee', '₹', 2),
  CurrencyMeta('TWD', 'New Taiwan Dollar', r'NT$', 2),
  CurrencyMeta('HKD', 'Hong Kong Dollar', r'HK$', 2),
  CurrencyMeta('SGD', 'Singapore Dollar', r'S$', 2),
  CurrencyMeta('CNY', 'Chinese Yuan', 'CN¥', 2),
];

CurrencyMeta getCurrency(String? code) {
  for (final c in currencies) {
    if (c.code == code) return c;
  }
  return currencies.first;
}
