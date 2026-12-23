import {
    OrderRequestBody,
    PaymentInitializeOptions,
    PaymentMethod,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import { WithStripeBCPPaymentInitializeOptions } from './stripe-bcp-initialize-options';

const gatewayId = 'sbcpayments';
const methodId = 'checkout_session';

export const defaultAccordionLayout: Record<string, string | number | boolean> = {
    defaultCollapsed: false,
    radios: true,
    spacedAccordionItems: false,
    type: 'accordion',
    visibleAccordionItemsCount: 0,
};
export const defaultAccordionStyles: Record<string, string | number> = { fieldText: '#ccc' };

export function getStripeBCPMock(method = methodId): PaymentMethod {
    return {
        id: method,
        skipRedirectConfirmationAlert: true,
        gateway: gatewayId,
        logoUrl: '',
        method,
        supportedCards: [],
        config: {
            displayName: 'Stripe',
            merchantId: '',
            testMode: true,
        },
        initializationData: {
            stripePublishableKey: 'key',
            stripeConnectedAccount: 'key',
            browserLanguageEnabled: false,
            shopperLanguage: 'en',
        },
        type: 'PAYMENT_TYPE_API',
        clientToken: 'clientToken',
        returnUrl: 'http://www.example.com',
    };
}

export function getStripeBCPInitializeOptionsMock(
    appearance = defaultAccordionStyles,
): PaymentInitializeOptions & WithStripeBCPPaymentInitializeOptions {
    return {
        methodId,
        gatewayId,
        [gatewayId]: {
            containerId: `${gatewayId}-${methodId}-component-field`,
            currencySelectorContainerId: 'currencySelectorContainerId',
            layout: defaultAccordionLayout,
            appearance,
            render: jest.fn(),
        },
    };
}

export function getStripeBCPOrderRequestBodyMock(
    stripePaymentMethodType = methodId,
): OrderRequestBody {
    return {
        payment: {
            methodId: stripePaymentMethodType,
            gatewayId,
        },
    };
}
