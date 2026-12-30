import { createScriptLoader } from '@bigcommerce/script-loader';

import { CreditCardPaymentInitializeOptions } from '@bigcommerce/checkout-sdk/credit-card-integration';
import {
    HostedFieldType,
    InvalidArgumentError,
    NotInitializedError,
    PaymentInvalidFormError,
} from '@bigcommerce/checkout-sdk/payment-integration-api';

import { BlueSnapHostedFieldType } from '../bluesnap-direct-constants';
import getBlueSnapDirectSdkMock from '../mocks/bluesnap-direct-sdk.mock';
import getBlueSnapPaymentInitializeOptionsMocks from '../mocks/credit-card-payment-initialize-options.mock';
import {
    BlueSnapDirectSdk,
    BlueSnapDirectCardType as CardType,
    BlueSnapDirectErrorCode as ErrorCode,
    BlueSnapDirectErrorDescription as ErrorDescription,
    BlueSnapDirectEventOrigin as EventOrigin,
    BlueSnapDirectHostedFieldTagId as HostedFieldTagId,
    BlueSnapDirectHostedPaymentFieldsOptions as HostedPaymentFieldsOptions,
} from '../types';

import BlueSnapDirectHostedForm from './bluesnap-direct-hosted-form';
import BlueSnapHostedInputValidator from './bluesnap-direct-hosted-input-validator';
import BluesnapDirectNameOnCardInput from './bluesnap-direct-name-on-card-input';
import BlueSnapDirectScriptLoader from './bluesnap-direct-script-loader';

describe('BlueSnapDirectHostedForm', () => {
    let sdkMocks: ReturnType<typeof getBlueSnapDirectSdkMock>;
    let blueSnapDirectSdkMock: BlueSnapDirectSdk;
    let scriptLoader: BlueSnapDirectScriptLoader;
    let nameOnCardInput: BluesnapDirectNameOnCardInput;
    let hostedInputValidator: BlueSnapHostedInputValidator;
    let hostedForm: BlueSnapDirectHostedForm;

    let optionsMocks: ReturnType<typeof getBlueSnapPaymentInitializeOptionsMocks>;
    let ccOptionsMock: CreditCardPaymentInitializeOptions;
    let storedCCOptionsMock: CreditCardPaymentInitializeOptions;
    let fieldset: HTMLFieldSetElement;
    let ccCvvContainer: HTMLDivElement;
    let ccExpiryContainer: HTMLDivElement;
    let ccNumberContainer: HTMLDivElement;
    let ccNameContainer: HTMLDivElement;

    beforeEach(() => {
        sdkMocks = getBlueSnapDirectSdkMock();
        blueSnapDirectSdkMock = sdkMocks.sdk;
        scriptLoader = new BlueSnapDirectScriptLoader(createScriptLoader());
        jest.spyOn(scriptLoader, 'load').mockResolvedValue(blueSnapDirectSdkMock);

        jest.spyOn(document, 'createElement');
        nameOnCardInput = new BluesnapDirectNameOnCardInput();
        jest.spyOn(nameOnCardInput, 'attach').mockReturnValue(undefined);
        jest.spyOn(nameOnCardInput, 'detach').mockReturnValue(undefined);
        jest.spyOn(nameOnCardInput, 'getValue').mockReturnValue('John Doe');

        hostedInputValidator = new BlueSnapHostedInputValidator();
        jest.spyOn(hostedInputValidator, 'initialize');
        jest.spyOn(hostedInputValidator, 'initializeValidationFields');
        jest.spyOn(hostedInputValidator, 'validate');

        hostedForm = new BlueSnapDirectHostedForm(nameOnCardInput, hostedInputValidator);

        optionsMocks = getBlueSnapPaymentInitializeOptionsMocks();
        ccOptionsMock = optionsMocks.ccOptions;
        storedCCOptionsMock = {
            ...optionsMocks.ccOptions,
            form: {
                ...optionsMocks.ccOptions.form,
                fields: {
                    [HostedFieldType.CardCodeVerification]: {
                        containerId: optionsMocks.ccCvvContainerId,
                        instrumentId: 'instrumentId',
                    },
                    [HostedFieldType.CardNumberVerification]: {
                        containerId: optionsMocks.ccNumberContainerId,
                        instrumentId: 'instrumentId',
                    },
                },
            },
        };

        fieldset = document.createElement('fieldset');
        ccCvvContainer = document.createElement('div');
        ccExpiryContainer = document.createElement('div');
        ccNumberContainer = document.createElement('div');
        ccNameContainer = document.createElement('div');

        ccCvvContainer.id = optionsMocks.ccCvvContainerId;
        ccExpiryContainer.id = optionsMocks.ccExpiryContainerId;
        ccNumberContainer.id = optionsMocks.ccNumberContainerId;
        ccNameContainer.id = optionsMocks.ccNameContainerId;

        document.body
            .appendChild(fieldset)
            .append(ccCvvContainer, ccExpiryContainer, ccNumberContainer, ccNameContainer);
    });

    afterEach(() => {
        document.body.removeChild(fieldset);
        jest.spyOn(document, 'createElement').mockRestore();
    });

    describe('#initialize', () => {
        it('should initialize hosted form successfully', () => {
            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);

            expect(hostedInputValidator.initialize).toHaveBeenCalled();
        });

        it('should initialize hosted form for stored card successfully', () => {
            hostedForm.initialize(blueSnapDirectSdkMock, storedCCOptionsMock.form.fields);

            expect(hostedInputValidator.initializeValidationFields).toHaveBeenCalled();
        });
    });

    describe('#attach', () => {
        it('should set custom BlueSnap attributes to the hosted fields containers', async () => {
            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock);

            expect(ccCvvContainer.dataset.bluesnap).toBe(HostedFieldTagId.CardCode);
            expect(ccExpiryContainer.dataset.bluesnap).toBe(HostedFieldTagId.CardExpiry);
            expect(ccNumberContainer.dataset.bluesnap).toBe(HostedFieldTagId.CardNumber);
            expect(ccNameContainer.dataset.bluesnap).toBe(HostedFieldTagId.CardName);
        });

        it('should set custom BlueSnap attributes to the stored card hosted fields containers', async () => {
            hostedForm.initialize(blueSnapDirectSdkMock, storedCCOptionsMock.form.fields);
            await hostedForm.attach('pfToken', storedCCOptionsMock);

            expect(ccCvvContainer.dataset.bluesnap).toBe(HostedFieldTagId.CardCode);
            expect(ccNumberContainer.dataset.bluesnap).toBe(HostedFieldTagId.CardNumber);
        });

        it('should create hosted payment fields', async () => {
            const expectedStyle = {
                color: 'rgb (51, 51, 51)',
                'font-family': 'Montserrat, Arial, Helvetica, sans-serif',
                'font-size': '13px',
                'font-weight': '508',
            };
            const expectedOptions = {
                token: 'pfToken',
                onFieldEventHandler: {
                    setupComplete: expect.any(Function),
                    onFocus: expect.any(Function),
                    onBlur: expect.any(Function),
                    onError: expect.any(Function),
                    onType: expect.any(Function),
                    onEnter: expect.any(Function),
                    onValid: expect.any(Function),
                },
                ccnPlaceHolder: '',
                cvvPlaceHolder: '',
                expPlaceHolder: 'MM / YY',
                style: {
                    input: expectedStyle,
                    '.invalid': expectedStyle,
                    ':focus': expectedStyle,
                },
                '3DS': false,
            };

            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock);

            expect(blueSnapDirectSdkMock.hostedPaymentFieldsCreate).toHaveBeenCalledWith(
                expectedOptions,
            );
            expect(nameOnCardInput.attach).toHaveBeenCalledWith(
                expectedOptions,
                undefined,
                undefined,
            );
        });

        it('should create hosted payment fields for stored cards without name input', async () => {
            hostedForm.initialize(blueSnapDirectSdkMock, storedCCOptionsMock.form.fields);
            await hostedForm.attach('pfToken', storedCCOptionsMock);

            expect(nameOnCardInput.attach).not.toHaveBeenCalled();
        });

        it('should add enterpriseId to hosted payment fields options when provided', async () => {
            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock, false, '650947181750627');

            expect(blueSnapDirectSdkMock.hostedPaymentFieldsCreate).toHaveBeenCalledWith(
                expect.objectContaining({ enterpriseId: '650947181750627' }),
            );
        });

        it('should not add enterpriseId to hosted payment fields options when not provided', async () => {
            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock);

            expect(blueSnapDirectSdkMock.hostedPaymentFieldsCreate).toHaveBeenCalledWith(
                expect.not.objectContaining({ enterpriseId: expect.anything() }),
            );
        });

        it('should create hosted payment fields with 3DS enabled', async () => {
            const expectedOptions = expect.objectContaining({ '3DS': true });

            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock, true);

            expect(blueSnapDirectSdkMock.hostedPaymentFieldsCreate).toHaveBeenCalledWith(
                expectedOptions,
            );
            expect(nameOnCardInput.attach).toHaveBeenCalledWith(
                expectedOptions,
                undefined,
                undefined,
            );
        });

        describe('should call the UI event callbacks:', () => {
            test('onFocus', async () => {
                const triggerFocus = () => {
                    const { onFieldEventHandler: { onFocus } = {} } = (
                        blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                    ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                    onFocus?.(HostedFieldTagId.CardNumber);
                };

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);
                triggerFocus();

                expect(ccOptionsMock.form.onFocus).toHaveBeenCalledWith({
                    fieldType: BlueSnapHostedFieldType.ccn,
                });
            });

            test('onBlur', async () => {
                const triggerBlur = () => {
                    const { onFieldEventHandler: { onBlur } = {} } = (
                        blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                    ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                    onBlur?.(HostedFieldTagId.CardNumber);
                };

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);
                triggerBlur();

                expect(ccOptionsMock.form.onBlur).toHaveBeenCalledWith({
                    fieldType: BlueSnapHostedFieldType.ccn,
                });
            });

            test('onEnter', async () => {
                const triggerEnter = () => {
                    const { onFieldEventHandler: { onEnter } = {} } = (
                        blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                    ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                    onEnter?.(HostedFieldTagId.CardNumber);
                };

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);
                triggerEnter();

                expect(ccOptionsMock.form.onEnter).toHaveBeenCalledWith({
                    fieldType: BlueSnapHostedFieldType.ccn,
                });
            });

            test('onCardTypeChange', async () => {
                const triggerCardTypeChange = () => {
                    const { onFieldEventHandler: { onType } = {} } = (
                        blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                    ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                    onType?.(HostedFieldTagId.CardNumber, 'MASTERCARD', undefined);
                };

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);
                triggerCardTypeChange();

                expect(ccOptionsMock.form.onCardTypeChange).toHaveBeenCalledWith({
                    cardType: CardType.MASTERCARD,
                });
            });

            describe('onValidate', () => {
                test('when onError is called', async () => {
                    const triggerError = () => {
                        const { onFieldEventHandler: { onError } = {} } = (
                            blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                        ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                        onError?.(
                            HostedFieldTagId.CardNumber,
                            ErrorCode.INVALID_OR_EMPTY,
                            ErrorDescription.INVALID,
                            EventOrigin.ON_BLUR,
                        );
                    };

                    hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                    await hostedForm.attach('pfToken', ccOptionsMock);
                    triggerError();

                    expect(ccOptionsMock.form.onValidate).toHaveBeenCalledWith(
                        hostedInputValidator.validate({
                            tagId: HostedFieldTagId.CardNumber,
                            errorDescription: ErrorDescription.INVALID,
                        }),
                    );
                });

                test('when onValid is called', async () => {
                    const triggerValid = () => {
                        const { onFieldEventHandler: { onValid } = {} } = (
                            blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                        ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                        onValid?.(HostedFieldTagId.CardNumber);
                    };

                    hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                    await hostedForm.attach('pfToken', ccOptionsMock);
                    triggerValid();

                    expect(ccOptionsMock.form.onValidate).toHaveBeenCalledWith(
                        hostedInputValidator.validate({
                            tagId: HostedFieldTagId.CardNumber,
                        }),
                    );
                });
            });
        });

        describe('throws an error if...', () => {
            test('hosted form has not been initialized', async () => {
                const attach = hostedForm.attach('pfToken', ccOptionsMock);

                await expect(attach).rejects.toThrow(NotInitializedError);
            });

            test('fields is not a HostedCardFieldOptionsMap or HostedStoredCardFieldOptionsMap', async () => {
                const attach = () => {
                    ccOptionsMock.form.fields = {};

                    return hostedForm.attach('pfToken', ccOptionsMock);
                };

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);

                await expect(attach()).rejects.toThrow(InvalidArgumentError);
            });

            test('stored card containers are not in the DOM', async () => {
                document.body.removeChild(fieldset);

                hostedForm.initialize(blueSnapDirectSdkMock, storedCCOptionsMock.form.fields);

                await expect(hostedForm.attach('pfToken', storedCCOptionsMock)).rejects.toThrow(
                    InvalidArgumentError,
                );
                expect(blueSnapDirectSdkMock.hostedPaymentFieldsCreate).not.toHaveBeenCalled();

                document.body.appendChild(fieldset);
            });

            test('invalid containers are provided', async () => {
                const attach = () => {
                    Object.values(ccOptionsMock.form.fields).forEach((field) => {
                        field.containerId = 'foo';
                    });

                    return hostedForm.attach('pfToken', ccOptionsMock);
                };

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);

                await expect(attach()).rejects.toThrow(InvalidArgumentError);
            });

            test('when onError is called with an unexpected error', async () => {
                const triggerError = () => {
                    const { onFieldEventHandler: { onError } = {} } = (
                        blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                    ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                    onError?.(
                        HostedFieldTagId.CardNumber,
                        ErrorCode.THREE_DS_NOT_ENABLED,
                        ErrorDescription.THREE_DS_NOT_ENABLED,
                        undefined,
                    );
                };

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);

                expect(triggerError).toThrow(
                    'An unexpected error has occurred: {"tagId":"ccn","errorCode":"14100","errorDescription":"3D Secure is not enabled"}',
                );
                expect(ccOptionsMock.form.onValidate).not.toHaveBeenCalled();
            });
        });

        describe('when onError is called after the form has been torn down', () => {
            const getOnError = () => {
                const { onFieldEventHandler: { onError } = {} } = (
                    blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                return onError;
            };

            const triggerUnexpectedError = (onError?: ReturnType<typeof getOnError>) =>
                onError?.(
                    undefined,
                    ErrorCode.THREE_DS_NOT_ENABLED,
                    ErrorDescription.THREE_DS_NOT_ENABLED,
                    undefined,
                );

            test('ignores the error if the form has been detached', async () => {
                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);

                hostedForm.detach();

                expect(() => triggerUnexpectedError(getOnError())).not.toThrow();
                expect(ccOptionsMock.form.onValidate).not.toHaveBeenCalled();
            });

            test('ignores the error if a hosted field container is no longer in the DOM', async () => {
                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);

                fieldset.removeChild(ccNumberContainer);

                expect(() => triggerUnexpectedError(getOnError())).not.toThrow();
            });

            test('ignores the error if a stored card container is no longer in the DOM', async () => {
                hostedForm.initialize(blueSnapDirectSdkMock, storedCCOptionsMock.form.fields);
                await hostedForm.attach('pfToken', storedCCOptionsMock);

                fieldset.removeChild(ccCvvContainer);

                expect(() => triggerUnexpectedError(getOnError())).not.toThrow();
            });

            test('resolves a pending attach instead of leaving it hanging', async () => {
                (blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock).mockImplementation(
                    () => undefined,
                );

                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);

                const attach = hostedForm.attach('pfToken', ccOptionsMock);

                hostedForm.detach();
                triggerUnexpectedError(getOnError());

                await expect(attach).resolves.toBeUndefined();
            });

            test('still throws unexpected errors after the form is attached again', async () => {
                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);
                hostedForm.detach();

                await hostedForm.attach('pfToken', ccOptionsMock);

                const { onFieldEventHandler: { onError } = {} } = (
                    blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                ).mock.calls[1][0] as HostedPaymentFieldsOptions;

                expect(() => triggerUnexpectedError(onError)).toThrow(
                    'An unexpected error has occurred',
                );
            });

            test('ignores a late error from a previous attach even after the form is attached again', async () => {
                hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
                await hostedForm.attach('pfToken', ccOptionsMock);
                hostedForm.detach();

                await hostedForm.attach('pfToken', ccOptionsMock);

                const { onFieldEventHandler: { onError: staleOnError } = {} } = (
                    blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                expect(() => triggerUnexpectedError(staleOnError)).not.toThrow();
            });
        });
    });

    describe('#validate', () => {
        it('should call the onValidate callback and return the BlueSnapDirectHostedForm instance', async () => {
            const pretendUserEntersValidData = () => {
                const { onFieldEventHandler: { onValid } = {} } = (
                    blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                onValid?.(HostedFieldTagId.CardNumber);
                onValid?.(HostedFieldTagId.CardExpiry);
                onValid?.(HostedFieldTagId.CardCode);
                onValid?.(HostedFieldTagId.CardName);
            };
            const placeOrder = () => hostedForm.validate();

            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock);
            pretendUserEntersValidData();

            expect(placeOrder()).toBe(hostedForm);
            expect(ccOptionsMock.form.onValidate).toHaveBeenCalledWith(
                hostedInputValidator.validate(),
            );
        });

        it('should call the onValidate callback and throw an error', async () => {
            const pretendUserForgetsFillCcName = () => {
                const { onFieldEventHandler: { onValid } = {} } = (
                    blueSnapDirectSdkMock.hostedPaymentFieldsCreate as jest.Mock
                ).mock.calls[0][0] as HostedPaymentFieldsOptions;

                onValid?.(HostedFieldTagId.CardNumber);
                onValid?.(HostedFieldTagId.CardExpiry);
                onValid?.(HostedFieldTagId.CardCode);
            };
            const placeOrder = () => hostedForm.validate();

            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock);
            pretendUserForgetsFillCcName();

            expect(placeOrder).toThrow(PaymentInvalidFormError);
            expect(ccOptionsMock.form.onValidate).toHaveBeenCalledWith(
                hostedInputValidator.validate(),
            );
        });

        it('should throw an error with details', async () => {
            const expectedErrors = {
                cardNumber: [{ message: 'Credit card number is required', type: 'required' }],
                cardExpiry: [{ message: 'Expiration date is required', type: 'required' }],
                cardCode: [{ message: 'CVV is required', type: 'required' }],
                cardName: [{ message: 'Full name is required', type: 'required' }],
            };
            const getErrorDetails = () => {
                try {
                    hostedForm.validate();
                } catch (err) {
                    return (err as PaymentInvalidFormError).details;
                }
            };

            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);
            await hostedForm.attach('pfToken', ccOptionsMock);

            expect(getErrorDetails()).toStrictEqual(expectedErrors);
        });
    });

    describe('#submit', () => {
        it('should submit payment data successfully', async () => {
            const placeOrder = () => hostedForm.submit(undefined, true);

            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);

            await expect(placeOrder()).resolves.toStrictEqual({
                ...sdkMocks.callbackResults,
                cardHolderName: 'John Doe',
            });
        });

        it('should submit payment data successfully without cardholder name', async () => {
            const placeOrder = () => hostedForm.submit(undefined, false);

            hostedForm.initialize(blueSnapDirectSdkMock, ccOptionsMock.form.fields);

            await expect(placeOrder()).resolves.toStrictEqual({
                ...sdkMocks.callbackResults,
            });
        });

        it('should fail to submit payment data', async () => {
            const initialize = () => {
                const sdkWithErrors = getBlueSnapDirectSdkMock('0').sdk;

                return hostedForm.initialize(sdkWithErrors);
            };
            const placeOrder = () => hostedForm.submit();

            initialize();

            await expect(placeOrder()).rejects.toThrow(
                'Submission failed with status: 0 and errors: [{"errorCode":"0","errorDescription":"unknown","eventType":"Server Error","tagId":"cvv"}]',
            );
        });

        it('should fail to submit payment data if 3DS auth fails', async () => {
            const initialize = () => {
                const sdkWithErrors = getBlueSnapDirectSdkMock('14101').sdk;

                return hostedForm.initialize(sdkWithErrors);
            };
            const placeOrder = () => hostedForm.submit();

            initialize();

            await expect(placeOrder()).rejects.toThrow('3D Secure authentication failed');
        });

        it('throws an error if hosted form has not been initialized', async () => {
            const placeOrder = () => hostedForm.submit();

            await expect(placeOrder()).rejects.toThrow(NotInitializedError);
        });
    });

    describe('#detach', () => {
        it('should detach name on card input', () => {
            hostedForm.detach();

            expect(nameOnCardInput.detach).toHaveBeenCalled();
        });
    });
});
