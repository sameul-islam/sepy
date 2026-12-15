import type { Request, Response, NextFunction } from "express";

import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

const CUSTOMER_ORIGIN = new URL(env.CLIENT_URL).origin;

const requireCustomerOrigin = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const origin = req.get("origin");

  if (!origin || origin !== CUSTOMER_ORIGIN) {
    next(new AppError("Forbidden request origin", 403));
    return;
  }

  next();
};

export default requireCustomerOrigin;
