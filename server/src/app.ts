import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";
import healthRoutes from "./routes/health.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import activityRoutes from "./routes/activity.routes.js";
import productRoutes from "./routes/product.routes.js";
import variantRoutes from "./routes/variant.routes.js";
import authRoutes from "./routes/auth.routes.js";
import { env } from "./config/env.js";
import uploadRoutes from "./routes/upload.routes.js";
import adminDashboardRoutes from "./routes/admin-dashboard.routes.js";
import adminCustomerRoutes from "./routes/customer-admin.routes.js";
import adminAuditRoutes from "./routes/admin-audit.routes.js";
import databaseMaintenanceRoutes from "./routes/database-maintenance.routes.js";
import storeSettingsRoutes from "./routes/store-settings.routes.js";
import geographyRoutes from "./routes/geography.routes.js";
import adminGeographyRoutes from "./routes/admin-geography.routes.js";
import shippingZoneRoutes from "./routes/shipping-zone.routes.js";
import shippingQuoteRoutes from "./routes/shipping-quote.routes.js";
import promotionRoutes from "./routes/promotion.routes.js";
import orderRoutes from "./routes/order.routes.js";
import adminOrderRoutes from "./routes/order-admin.routes.js";

const app = express();

app.use(
  cors({
    origin: [env.CLIENT_URL, env.ADMIN_URL],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(
  express.json({
    limit: "100kb",
    type: (req) =>
      !(
        req.method === "POST" &&
        /^\/api\/v1\/products\/?(?:\?|$)/.test(req.url ?? "")
      ),
  }),
);
app.use(cookieParser());

app.use("/api/v1/health", healthRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/activities", activityRoutes);
app.use("/api/v1/geography", geographyRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/variants", variantRoutes);
app.use("/api/v1/shipping", shippingQuoteRoutes);
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/uploads", uploadRoutes);
app.use("/api/v1/admin/dashboard", adminDashboardRoutes);
app.use("/api/v1/admin/customers", adminCustomerRoutes);
app.use("/api/v1/admin/audit-logs", adminAuditRoutes);
app.use("/api/v1/admin/database-maintenance", databaseMaintenanceRoutes);
app.use("/api/v1/admin/store-settings", storeSettingsRoutes);
app.use("/api/v1/admin/geography", adminGeographyRoutes);
app.use("/api/v1/admin/shipping-zones", shippingZoneRoutes);
app.use("/api/v1/admin/promotions", promotionRoutes);
app.use("/api/v1/admin/orders", adminOrderRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
