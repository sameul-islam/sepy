import type { Request, Response, NextFunction } from "express";

import {
  getActiveActivities,
  getAdminActivities,
  createActivity,
  updateActivity,
  deactivateActivity,
  getActivityUsage,
  getHomepageActivities,
  getAdminHomepageActivityConfig,
  updateHomepageActivities,
} from "../services/activity.service.js";

import type {
  CreateActivityInput,
  UpdateActivityInput,
  AdminActivityListQuery,
  HomepageActivityConfigInput,
} from "../schemas/activity.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const getActivitiesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const activities = await getActiveActivities();

    sendSuccess(res, 200, "Activities retrieved successfully", activities);
  } catch (error) {
    next(error);
  }
};

export const getAdminActivitiesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: AdminActivityListQuery;
    };

    const result = await getAdminActivities(query);

    sendSuccess(res, 200, "Admin activities retrieved successfully", result);
  } catch (error) {
    next(error);
  }
};

export const createActivityController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: CreateActivityInput;
    };

    const activity = await createActivity(body);

    sendSuccess(res, 201, "Activity created successfully", activity);
  } catch (error) {
    next(error);
  }
};

export const updateActivityController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body, params } = res.locals.validatedData as {
      body: UpdateActivityInput;
      params: { id: string };
    };

    const activity = await updateActivity(params.id, body);

    sendSuccess(res, 200, "Activity updated successfully", activity);
  } catch (error) {
    next(error);
  }
};

export const deactivateActivityController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { params } = res.locals.validatedData as {
      params: { id: string };
    };

    const activity = await deactivateActivity(params.id);

    sendSuccess(res, 200, "Activity deactivated successfully", activity);
  } catch (error) {
    next(error);
  }
};

export const getActivityUsageController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { params } = res.locals.validatedData as {
      params: { id: string };
    };

    // Fetch the activity first so the usage check uses its current name.
    const activities = await getAdminActivities({
      page: 1,
      limit: 100,
      sort: "sort-order",
    });

    const activity = activities.activities.find(
      (item) => String(item._id) === params.id,
    );

    if (!activity) {
      res.status(404).json({
        success: false,
        message: "Activity not found",
      });
      return;
    }

    const usage = await getActivityUsage(activity.slug);

    sendSuccess(res, 200, "Activity usage retrieved successfully", usage);
  } catch (error) {
    next(error);
  }
};

export const getHomepageActivitiesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const activities = await getHomepageActivities();

    sendSuccess(
      res,
      200,
      "Homepage activities retrieved successfully",
      activities,
    );
  } catch (error) {
    next(error);
  }
};

export const getAdminHomepageActivitiesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const config = await getAdminHomepageActivityConfig();

    sendSuccess(
      res,
      200,
      "Admin homepage activity configuration retrieved successfully",
      config,
    );
  } catch (error) {
    next(error);
  }
};

export const updateHomepageActivitiesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: HomepageActivityConfigInput;
    };

    const config = await updateHomepageActivities(body);

    sendSuccess(res, 200, "Homepage activities updated successfully", config);
  } catch (error) {
    next(error);
  }
};
