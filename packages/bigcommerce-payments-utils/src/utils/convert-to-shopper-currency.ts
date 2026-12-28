// PayPal does not accept decimals in these currencies (the same list as in BigPay)
const CURRENCIES_WITHOUT_DECIMALS = ['HUF', 'JPY', 'TWD'];

/**
 * The PayPal amount in the shopper's currency, rounded the way BigPay rounds the PayPal order:
 * half up to the decimals PayPal supports for the currency
 */
export default function convertToShopperCurrency(
    amount: number,
    exchangeRate: string,
    currency: string,
): string {
    const decimals = CURRENCIES_WITHOUT_DECIMALS.includes(currency) ? 0 : 2;
    const factor = 10 ** decimals;
    // Drops the binary floating point error (1.005 * 100 = 100.49999999999999) before rounding
    const minorUnits = Number((amount * Number(exchangeRate) * factor).toPrecision(15));

    return (Math.round(minorUnits) / factor).toFixed(decimals);
}
