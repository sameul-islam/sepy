import Customer from "../models/Customer.js";
import AppError from "../utils/AppError.js";

export const updateCustomerProfile = async (
  customerId: string,
  input: { name: string },
) => {
  const customer = await Customer.findOneAndUpdate(
    {
      _id: customerId,
      status: "active",
    },
    {
      $set: {
        name: input.name,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  ).select("_id name email status emailVerifiedAt createdAt");

  if (!customer) {
    throw new AppError("Customer account not found", 404);
  }

  return customer;
};
