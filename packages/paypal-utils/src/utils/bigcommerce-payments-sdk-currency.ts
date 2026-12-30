import { PaymentMethodClientUnavailableError } from '@bigcommerce/checkout-sdk/payment-integration-api';

import { PayPalHostWindow, PayPalSDK } from '../paypal-types';

/**
 * BigCommerce Payments only. Both the paypal-utils and the bigcommerce-payments-integration loaders
 * put the SDK on `window.bigCommercePaymentsPayPalSDK`, and the script loader doesn't run a URL it
 * loaded before: these shared records keep the currency of each SDK and the SDK each URL created.
 */
const sdkCurrencies = new WeakMap<object, string>();
const sdkByScriptSrc = new Map<string, object>();

function getHostWindow(): PayPalHostWindow {
    return window;
}

export function getBigCommercePaymentsSdkCurrency(sdk?: object): string | undefined {
    return sdk ? sdkCurrencies.get(sdk) : undefined;
}

// An SDK no loader recorded has an unknown currency, so it is loaded again
export function shouldLoadBigCommercePaymentsSdk(currencyCode: string | undefined): boolean {
    const sdkOnPage = getHostWindow().bigCommercePaymentsPayPalSDK;

    if (!sdkOnPage) {
        return true;
    }

    const sdkCurrency = getBigCommercePaymentsSdkCurrency(sdkOnPage);

    return sdkCurrency === undefined || sdkCurrency !== currencyCode;
}

/**
 * Called right after a script load: leaves the SDK this load should use on the page and records
 * which URL created it and in which currency.
 */
export function settleLoadedBigCommercePaymentsSdk(
    scriptSrc: string,
    sdkBeforeLoad: object | undefined,
    currencyCode: string | undefined,
): void {
    const hostWindow = getHostWindow();
    const sdkOnPage = hostWindow.bigCommercePaymentsPayPalSDK;
    const sdkOnPageCurrency = getBigCommercePaymentsSdkCurrency(sdkOnPage);
    const sdkCreatedBySrc = sdkByScriptSrc.get(scriptSrc);
    // Loads can overlap, so an SDK that replaced the earlier one is not always this load's.
    // The load resolves right after its script runs: an SDK no load has recorded yet
    // is the one this script created. A recorded one was put there by an overlapping load.
    const isCreatedByThisLoad =
        !!sdkOnPage && sdkOnPage !== sdkBeforeLoad && sdkOnPageCurrency === undefined;

    if (sdkOnPage && isCreatedByThisLoad) {
        sdkByScriptSrc.set(scriptSrc, sdkOnPage);
    } else if (sdkCreatedBySrc) {
        // A URL loaded before is not run again: switch back to the SDK it created
        hostWindow.bigCommercePaymentsPayPalSDK = sdkCreatedBySrc as PayPalSDK;
    } else if (sdkOnPage && sdkOnPageCurrency !== currencyCode) {
        // No SDK for this URL, and the one on the page is in another currency or in one no load
        // recorded: the script didn't run (or created nothing), and the SDK on the page may come
        // from another URL. Don't hand it back or record it as this currency.
        throw new PaymentMethodClientUnavailableError();
    }

    const loadedSdk = hostWindow.bigCommercePaymentsPayPalSDK;

    if (currencyCode && loadedSdk) {
        sdkCurrencies.set(loadedSdk, currencyCode);
    }
}
