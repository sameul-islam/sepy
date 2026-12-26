import type { Request, Response, NextFunction } from "express";

import { createOrder } from "../services/order.service.js";

import type { CreateOrderInput } from "../schemas/order.schema.js";
import type { OrderCustomerAuth } from "../services/order.service.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const createOrderController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: CreateOrderInput;
    };

    const customerAuth = (res.locals.customerAuth ??
      null) as OrderCustomerAuth | null;

    const result = await createOrder(body, customerAuth);

    const { order, alreadyExisted } = result;

    // Never expose internal product costs or courier costs to customers.
    const responseData = {
      orderNumber: order.orderNumber,
      status: order.status,
      verification: {
        status: order.verification!.status,
      },
      items: order.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        sku: item.sku,
        productName: item.productName,
        size: item.size,
        color: item.color,
        imageUrl: item.imageUrl,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineSubtotal: item.lineSubtotal,
      })),
      shippingAddress: {
        recipientName: order.shippingAddress.recipientName,
        phone: order.shippingAddress.phone,
        divisionName: order.shippingAddress.divisionName,
        districtName: order.shippingAddress.districtName,
        upazilaName: order.shippingAddress.upazilaName,
        streetAddress: order.shippingAddress.streetAddress,
        deliveryNote: order.shippingAddress.deliveryNote,
      },
      totals: {
        subtotal: order.totals!.subtotal,
        itemDiscountTotal: order.totals!.itemDiscountTotal,
        deliveryCharge: order.totals!.deliveryCharge,
        shippingDiscount: order.totals!.shippingDiscount,
        discountTotal: order.totals!.discountTotal,
        grandTotal: order.totals!.grandTotal,
      },
      currency: order.currency,
      payment: {
        method: order.payment!.method,
        status: order.payment!.status,
      },
      createdAt: order.createdAt,
    };

    sendSuccess(
      res,
      alreadyExisted ? 200 : 201,
      alreadyExisted
        ? "Existing order retrieved successfully"
        : "Order placed successfully. Our team will contact you for phone verification.",
      responseData,
    );
  } catch (error) {
    next(error);
  }
};
