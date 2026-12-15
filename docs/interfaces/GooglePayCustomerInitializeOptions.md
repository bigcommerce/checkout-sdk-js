[**@bigcommerce/checkout-sdk**](../README.md)

***

[@bigcommerce/checkout-sdk](../README.md) / GooglePayCustomerInitializeOptions

# Interface: GooglePayCustomerInitializeOptions

## Properties

### buttonColor?

> `optional` **buttonColor?**: [`GooglePayButtonColor`](../type-aliases/GooglePayButtonColor.md)

All Google Pay payment buttons exist in two styles: dark (default) and light.
To provide contrast, use dark buttons on light backgrounds and light buttons on dark or colorful backgrounds.

***

### buttonType?

> `optional` **buttonType?**: [`GooglePayButtonType`](../type-aliases/GooglePayButtonType.md)

Variant buttons:
book: The "Book with Google Pay" payment button.
buy: The "Buy with Google Pay" payment button.
checkout: The "Checkout with Google Pay" payment button.
donate: The "Donate with Google Pay" payment button.
order: The "Order with Google Pay" payment button.
pay: The "Pay with Google Pay" payment button.
plain: The Google Pay payment button without the additional text (default).
subscribe: The "Subscribe with Google Pay" payment button.

Note: "long" and "short" button types have been renamed to "buy" and "plain", but are still valid button types
for backwards compatability.

***

### container

> **container**: `string`

This container is used to set an event listener, provide an element ID if you want users to be able to launch
the GooglePay wallet modal by clicking on a button. It should be an HTML element.

***

### filterAvailableShippingOptions?

> `optional` **filterAvailableShippingOptions?**: (`shippingOptions`) => `Promise`\<`ShippingOption`[]\>

#### Parameters

##### shippingOptions

`ShippingOption`[]

The available shipping options.

#### Returns

`Promise`\<`ShippingOption`[]\>

The filtered shipping options.
A function that filters the available shipping options.

***

### loadingContainerId?

> `optional` **loadingContainerId?**: `string`

The ID of an HTML element where a loading spinner is shown while the payment is being
submitted after the shopper confirms the Google Pay payment sheet.
It is used only when `payImmediately` is enabled.

***

### payImmediately?

> `optional` **payImmediately?**: `boolean`

When enabled, the payment is submitted straight after the shopper confirms
the Google Pay payment sheet, instead of redirecting them to the payment step.
By default, it follows the `isPlaceOrderInModalExperimentOn` flag of the payment method.

## Methods

### onClick()?

> `optional` **onClick**(): `void`

Callback that get called on wallet button click

#### Returns

`void`

***

### onError()?

> `optional` **onError**(`error`): `void`

A callback that gets called when GooglePay fails to initialize or
selects a payment option.

#### Parameters

##### error

`Error`

The error object describing the failure.

#### Returns

`void`
