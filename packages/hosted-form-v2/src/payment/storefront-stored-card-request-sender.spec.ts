import { createRequestSender, RequestSender } from '@bigcommerce/request-sender';

import {
    StoredCardHostedFormDataMock,
    StoredCardHostedFormInstrumentFormAPIMock,
    StoredCardHostedFormInstrumentFormMock,
} from '../stored-card-hosted-form.mock';

import StorefrontStoredCardRequestSender from './storefront-stored-card-request-sender';

describe('StorefrontStoredCardRequestSender', () => {
    let requestSender: RequestSender;
    let storefrontStoredCardRequestSender: StorefrontStoredCardRequestSender;

    beforeEach(() => {
        requestSender = createRequestSender();
        storefrontStoredCardRequestSender = new StorefrontStoredCardRequestSender(requestSender);

        // TODO: remove ts-ignore and update test with related type (PAYPAL-4383)
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        jest.spyOn(requestSender, 'post').mockResolvedValue(undefined);
    });

    describe('#submitPaymentMethod', () => {
        const headers = {
            Authorization: StoredCardHostedFormDataMock.vaultToken,
            Accept: 'application/vnd.bc.v1+json',
            'Content-Type': 'application/vnd.bc.v1+json',
        };

        it('saves payment method', async () => {
            await storefrontStoredCardRequestSender.submitPaymentInstrument(
                StoredCardHostedFormDataMock,
                StoredCardHostedFormInstrumentFormMock,
            );

            const { instrument, billingAddress } = StoredCardHostedFormInstrumentFormAPIMock;

            expect(requestSender.post).toHaveBeenCalledWith(
                `${StoredCardHostedFormDataMock.paymentsUrl}/stores/${StoredCardHostedFormDataMock.storeHash}/customers/${StoredCardHostedFormDataMock.shopperId}/stored_instruments`,
                {
                    body: JSON.stringify({
                        instrument,
                        billing_address: billingAddress,
                        provider_id: StoredCardHostedFormDataMock.providerId,
                        default_instrument:
                            StoredCardHostedFormInstrumentFormAPIMock.default_Instrument,
                        currency_code: StoredCardHostedFormDataMock.currencyCode,
                        human_verification_supported: true,
                    }),
                    headers,
                },
            );
        });

        it('includes additional_action in the body when a verification token is provided', async () => {
            await storefrontStoredCardRequestSender.submitPaymentInstrument(
                StoredCardHostedFormDataMock,
                StoredCardHostedFormInstrumentFormMock,
                'grecaptcha-token-123',
            );

            const { instrument, billingAddress } = StoredCardHostedFormInstrumentFormAPIMock;

            expect(requestSender.post).toHaveBeenCalledWith(
                `${StoredCardHostedFormDataMock.paymentsUrl}/stores/${StoredCardHostedFormDataMock.storeHash}/customers/${StoredCardHostedFormDataMock.shopperId}/stored_instruments`,
                {
                    body: JSON.stringify({
                        instrument,
                        billing_address: billingAddress,
                        provider_id: StoredCardHostedFormDataMock.providerId,
                        default_instrument:
                            StoredCardHostedFormInstrumentFormAPIMock.default_Instrument,
                        currency_code: StoredCardHostedFormDataMock.currencyCode,
                        human_verification_supported: true,
                        additional_action: {
                            type: 'recaptcha_v2_verification',
                            data: { human_verification_token: 'grecaptcha-token-123' },
                        },
                    }),
                    headers,
                },
            );
        });

        describe('when the request fails', () => {
            const additionalActionRequired = {
                type: 'recaptcha_v2_verification',
                data: { key: 'site-key' },
            };

            it('parses a raw JSON string error body', async () => {
                jest.spyOn(requestSender, 'post').mockRejectedValue({
                    status: 422,
                    body: JSON.stringify({
                        code: 30060,
                        additional_action_required: additionalActionRequired,
                    }),
                });

                await expect(
                    storefrontStoredCardRequestSender.submitPaymentInstrument(
                        StoredCardHostedFormDataMock,
                        StoredCardHostedFormInstrumentFormMock,
                    ),
                ).rejects.toEqual({
                    status: 422,
                    body: { code: 30060, additional_action_required: additionalActionRequired },
                });
            });

            it('rethrows an already parsed error body unchanged', async () => {
                const error = { status: 422, body: { code: 30060 } };

                jest.spyOn(requestSender, 'post').mockRejectedValue(error);

                await expect(
                    storefrontStoredCardRequestSender.submitPaymentInstrument(
                        StoredCardHostedFormDataMock,
                        StoredCardHostedFormInstrumentFormMock,
                    ),
                ).rejects.toBe(error);
            });

            it('rethrows the error unchanged when the body is not valid JSON', async () => {
                const error = { status: 502, body: '<html>Bad Gateway</html>' };

                jest.spyOn(requestSender, 'post').mockRejectedValue(error);

                await expect(
                    storefrontStoredCardRequestSender.submitPaymentInstrument(
                        StoredCardHostedFormDataMock,
                        StoredCardHostedFormInstrumentFormMock,
                    ),
                ).rejects.toBe(error);
            });
        });
    });
});
