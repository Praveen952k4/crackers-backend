# Transporter Endpoint Updates

## Schema Alignment

The transporter endpoints have been updated to align with the Prisma schema:

1. Fixed the Transporter model reference from `userId` to `id` in update operations
2. Added validation for DeliveryStatus enum values in the status update endpoint
3. Improved payment mode handling by ensuring enum values are properly validated
4. Added order ID to all delivery responses for better traceability
5. Added notes field to order information in delivery responses
6. Added tracking for cancelled deliveries in the dashboard statistics

## Status Update Endpoint Improvements

The delivery status update endpoint now:

1. Validates status values against the DeliveryStatus enum
2. Properly handles payment mode updates when deliveries are marked as completed
3. Ensures payment status is updated to "paid" when payment information is provided
4. Returns more comprehensive delivery and order information

## Dashboard Statistics Enhancement

The dashboard statistics now include:

1. Count of cancelled deliveries
2. More detailed payment mode statistics
3. Better order information in recent deliveries

## All Status Values

The valid status values for delivery updates are:

- assigned
- in_transit
- delivered
- cancelled

## Payment Mode Values

The valid payment mode values are:

- COD
- UPI
