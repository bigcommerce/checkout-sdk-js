import { RequestSender } from '@bigcommerce/request-sender';

import {
    ContentType,
    INTERNAL_USE_ONLY,
    InvalidArgumentError,
    MissingDataError,
    MissingDataErrorType,
    PaymentIntegrationService,
    SDK_VERSION_HEADERS,
} from '@bigcommerce/checkout-sdk/payment-integration-api';
import {
    PayPalCommerceSdk,
    PayPalGooglePaySdk,
} from '@bigcommerce/checkout-sdk/paypal-commerce-utils';

import getApprovalBillingAddress from '../get-approval-billing-address';
import { WithGooglePayCustomerInitializeOptions } from '../google-pay-customer-initialize-options';
import GooglePayCustomerStrategy from '../google-pay-customer-strategy';
import GooglePayPaymentProcessor from '../google-pay-payment-processor';
import { GooglePayPayPalCommerceInitializationData } from '../types';

import { ConfirmOrderStatus } from './types';

export default class GooglePayPaypalCommerceCustomerStrategy extends GooglePayCustomerStrategy {
    constructor(
        paymentIntegrationService: PaymentIntegrationService,
        googlePayPaymentProcessor: GooglePayPaymentProcessor,
        private _payPalCommerceSdk: PayPalCommerceSdk,
        private _requestSender: RequestSender,
    ) {
        super(paymentIntegrationService, googlePayPaymentProcessor);
    }

    protected async _placeOrder(
        methodId: keyof WithGooglePayCustomerInitializeOptions,
        isDeferred: boolean,
    ): Promise<void> {
        const state = this._paymentIntegrationService.getState();
        const { orderId } = await this._getOrderId(state.getCartOrThrow().id);
        const { card_information } =
            state.getPaymentMethodOrThrow<GooglePayPayPalCommerceInitializationData>(methodId)
                .initializationData || {};
        const nonce = await this._googlePayPaymentProcessor.getNonce(methodId);

        const payPalSdk = await this._getPayPalSdk();
        const billingAddress = getApprovalBillingAddress(this._paymentIntegrationService);

        const { status } = await payPalSdk.Googlepay().confirmOrder({
            orderId,
            paymentMethodData: {
                tokenizationData: {
                    type: 'PAYMENT_GATEWAY',
                    token: atob(nonce),
                },
                info: {
                    cardNetwork: card_information?.type || '',
                    cardDetails: card_information?.number || '',
                },
                type: 'CARD',
            },
            ...(billingAddress && { billingAddress }),
        });

        if (
            status !== ConfirmOrderStatus.Approved &&
            status !== ConfirmOrderStatus.PayerActionRequired
        ) {
            throw new InvalidArgumentError('Payment is not approved.');
        }

        const completeOrder = async () => {
            if (status === ConfirmOrderStatus.PayerActionRequired) {
                await payPalSdk.Googlepay().initiatePayerAction({ orderId });
            }

            await this._paymentIntegrationService.submitOrder({ useStoreCredit: false });
            await this._paymentIntegrationService.submitPayment({
                methodId,
                paymentData: {
                    formattedPayload: {
                        method_id: methodId,
                        paypal_account: {
                            order_id: orderId,
                        },
                    },
                },
            });
        };

        if (status === ConfirmOrderStatus.PayerActionRequired && !isDeferred) {
            this._additionalActionResult = completeOrder().then(
                () => true,
                () => false,
            );

            return;
        }

        await completeOrder();
    }

    private async _getPayPalSdk(): Promise<PayPalGooglePaySdk> {
        const state = this._paymentIntegrationService.getState();
        const paymentMethod =
            state.getPaymentMethodOrThrow<GooglePayPayPalCommerceInitializationData>(
                this._getMethodId(),
            );

        if (!paymentMethod.initializationData) {
            throw new MissingDataError(MissingDataErrorType.MissingPaymentMethod);
        }

        return this._payPalCommerceSdk.getPayPalGooglePaySdk(
            paymentMethod,
            state.getCartOrThrow().currency.code,
            state.getLocale(),
            true,
        );
    }

    private async _getOrderId(cartId: string): Promise<{ orderId: string }> {
        const { body } = await this._requestSender.post<{ orderId: string }>(
            '/api/storefront/payments/googlepaypaypalcommercecheckout',
            {
                headers: {
                    'X-API-INTERNAL': INTERNAL_USE_ONLY,
                    'Content-Type': ContentType.Json,
                    ...SDK_VERSION_HEADERS,
                },
                body: { cartId, shouldSaveInstrument: false },
            },
        );

        return body;
    }
}
