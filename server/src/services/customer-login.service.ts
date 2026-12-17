import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

import Customer from "../models/Customer.js";

import type { CustomerLoginInput } from "../schemas/customer-auth.schema.js";

import AppError from "../utils/AppError.js";

import { createCustomerSessionAuth } from "./customer-session-auth.service.js";

const BCRYPT_SALT_ROUNDS = 12;

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  randomBytes(32).toString("hex"),
  BCRYPT_SALT_ROUNDS,
);

export const loginCustomer = async (input: CustomerLoginInput) => {
  const customer = await Customer.findOne({ email: input.email }).select(
    "+passwordHash",
  );

  if (!customer || !customer.passwordHash) {
    await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH);
    throw new AppError("Invalid email or password", 401);
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    customer.passwordHash,
  );

  if (!passwordMatches || customer.status !== "active") {
    throw new AppError("Invalid email or password", 401);
  }

  const now = new Date();

  const updatedCustomer = await Customer.findOneAndUpdate(
    {
      _id: customer._id,
      status: "active",
    },
    {
      $set: {
        lastLoginAt: now,
      },
    },
    {
      new: true,
    },
  ).select("_id name email");

  if (!updatedCustomer) {
    throw new AppError("Invalid email or password", 401);
  }

  return createCustomerSessionAuth({
    customer: updatedCustomer,
  });
};
