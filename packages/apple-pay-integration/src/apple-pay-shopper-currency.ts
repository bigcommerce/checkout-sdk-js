import {
    PaymentIntegrationSelectors,
    PaymentMethod,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

// PAYPAL-7593 (PoC): Apple Pay of BigCommerce Payments in the currency the shopper chose at
// checkout (PAYPAL-7373). The cart stays in the store currency; BigPay creates the PayPal order
// in the shopper's currency at PayPal's FX rate, so the payment sheet must show that amount.

const BIGCOMMERCE_PAYMENTS_GATEWAY = 'bigcommerce_payments';
// The BCP method that carries the shopper currency offer (bcapp sends it on every BCP method)
const BIGCOMMERCE_PAYMENTS_METHOD_ID = 'bigcommerce_payments';

interface ShopperCurrencyOffer {
    currency: string;
    exchangeRate: string;
    fxId: string;
    isSelected: boolean;
}

interface WithShopperCurrencyOffer {
    shopperCurrencyOffer?: ShopperCurrencyOffer | null;
}

export interface ApplePayShopperCurrency {
    currencyCode: string;
    fxId: string;
    convert(amount: number): string;
}

/**
 * @returns {ApplePayShopperCurrency | undefined} the currency the Apple Pay sheet is shown in, or undefined to keep the cart's
 */
export default function getApplePayShopperCurrency(
    state: PaymentIntegrationSelectors,
    applePayMethod: PaymentMethod,
): ApplePayShopperCurrency | undefined {
    if (applePayMethod.initializationData?.gateway !== BIGCOMMERCE_PAYMENTS_GATEWAY) {
        return;
    }

    const offer = state.getPaymentMethod<WithShopperCurrencyOffer>(BIGCOMMERCE_PAYMENTS_METHOD_ID)
        ?.initializationData?.shopperCurrencyOffer;

    if (!offer?.isSelected || !offer.currency || !offer.exchangeRate) {
        return;
    }

    const decimalPlaces = currencyDecimalPlaces(offer.currency);
    const rate = Number(offer.exchangeRate);

    return {
        currencyCode: offer.currency,
        fxId: offer.fxId,
        // Rounded half up to the currency's minor unit, as BigPay does for the PayPal order
        // (ShopperCurrencyConversion.convert), so the sheet total matches the order amount.
        convert: (amount: number) => roundHalfUp(amount * rate, decimalPlaces),
    };
}

function currencyDecimalPlaces(currency: string): number {
    try {
        return (
            new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions()
                .maximumFractionDigits ?? 2
        );
    } catch {
        return 2;
    }
}

function roundHalfUp(value: number, decimalPlaces: number): string {
    const factor = 10 ** decimalPlaces;
    const sign = value < 0 ? -1 : 1;
    // The epsilon absorbs binary float error, e.g. 1.005 * 100 = 100.49999...
    const rounded = (sign * Math.round(Math.abs(value) * factor + 1e-8)) / factor;

    return rounded.toFixed(decimalPlaces);
}
