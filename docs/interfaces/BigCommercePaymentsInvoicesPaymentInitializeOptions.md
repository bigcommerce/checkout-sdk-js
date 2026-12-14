[**@bigcommerce/checkout-sdk**](../README.md)

***

[@bigcommerce/checkout-sdk](../README.md) / BigCommercePaymentsInvoicesPaymentInitializeOptions

# Interface: BigCommercePaymentsInvoicesPaymentInitializeOptions

A set of options that are required to initialize the BigCommercePayments Invoices payment
method.

```js
service.initializePayment({
    methodId: 'bigcommerce_payments_invoices',
    bigcommerce_payments_invoices: {
        getPoNumber: () => document.getElementById('po-number').value,
    },
});
```

## Properties

### getPoNumber?

> `optional` **getPoNumber?**: () => `string` \| `undefined`

A callback that returns the purchase order number the shopper entered, if any.
It is read when the order is submitted. The value is sent to PayPal as the invoice
reference number. It is optional and limited to 120 characters.

#### Returns

`string` \| `undefined`
