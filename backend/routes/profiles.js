import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";

const router = Router();

const protectedFields = new Set([
  "id",
  "email",
  "role",
  "account_status",
  "accountStatus",
  "created_at",
  "createdAt",
  "updated_at",
  "updatedAt",
]);

const editableFields = new Set([
  "displayName",
  "phone",
  "education",
  "skills",
  "interests",
  "resumeName",
  "resumeType",
  "resumeSize",
  "profilePictureName",
]);

function formatProfile(profile) {
  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.display_name,
    role: profile.role,
    accountStatus: profile.account_status,
    phone: profile.phone,
    education: profile.education,
    skills: profile.skills,
    interests: profile.interests,
    resumeName: profile.resume_name,
    resumeType: profile.resume_type,
    resumeSize: profile.resume_size,
    profilePictureName: profile.profile_picture_name,
    createdAt: profile.created_at,
    updatedAt: profile.updated_at,
  };
}

function validateOptionalText(value, fieldName, maxLength) {
  if (value !== null && typeof value !== "string") {
    throw new Error(`${fieldName} must be a string or null.`);
  }
  if (typeof value === "string" && value.length > maxLength) {
    throw new Error(`${fieldName} must be ${maxLength} characters or fewer.`);
  }
}

function validateStringArray(value, fieldName) {
  if (!Array.isArray(value)) {
    throw new Error(`${fieldName} must be an array.`);
  }
  if (value.length > 100) {
    throw new Error(`${fieldName} must contain no more than 100 items.`);
  }
  for (const item of value) {
    if (typeof item !== "string" || item.length > 100) {
      throw new Error(`${fieldName} items must be strings of 100 characters or fewer.`);
    }
  }
}

function validateUpdates(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("The request body must be a JSON object.");
  }

  const keys = Object.keys(body);
  if (!keys.length) {
    throw new Error("At least one editable profile field is required.");
  }

  for (const key of keys) {
    if (protectedFields.has(key)) {
      throw new Error(`${key} is protected and cannot be updated.`);
    }
    if (!editableFields.has(key)) {
      throw new Error(`Unsupported profile field: ${key}.`);
    }
  }

  const dbUpdates = {};

  if (Object.prototype.hasOwnProperty.call(body, "displayName")) {
    validateOptionalText(body.displayName, "displayName", 100);
    if (typeof body.displayName !== "string" || body.displayName.trim().length < 2) {
      throw new Error("displayName must be a string containing at least 2 characters.");
    }
    dbUpdates.display_name = body.displayName.trim();
  }

  if (Object.prototype.hasOwnProperty.call(body, "phone")) {
    validateOptionalText(body.phone, "phone", 50);
    dbUpdates.phone = body.phone;
  }

  if (Object.prototype.hasOwnProperty.call(body, "education")) {
    validateOptionalText(body.education, "education", 1000);
    dbUpdates.education = body.education;
  }

  if (Object.prototype.hasOwnProperty.call(body, "skills")) {
    validateStringArray(body.skills, "skills");
    dbUpdates.skills = body.skills.map((item) => item.trim()).filter(Boolean);
  }

  if (Object.prototype.hasOwnProperty.call(body, "interests")) {
    validateStringArray(body.interests, "interests");
    dbUpdates.interests = body.interests.map((item) => item.trim()).filter(Boolean);
  }

  if (Object.prototype.hasOwnProperty.call(body, "resumeName")) {
    validateOptionalText(body.resumeName, "resumeName", 255);
    dbUpdates.resume_name = body.resumeName;
  }

  if (Object.prototype.hasOwnProperty.call(body, "resumeType")) {
    if (
      body.resumeType !== null &&
      body.resumeType !== "application/pdf" &&
      body.resumeType !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      throw new Error("resumeType is not an allowed resume MIME type.");
    }
    dbUpdates.resume_type = body.resumeType;
  }

  if (Object.prototype.hasOwnProperty.call(body, "resumeSize")) {
    if (
      body.resumeSize !== null &&
      (!Number.isInteger(body.resumeSize) || body.resumeSize < 1 || body.resumeSize > 5242879)
    ) {
      throw new Error("resumeSize must be null or an integer from 1 to 5242879.");
    }
    dbUpdates.resume_size = body.resumeSize;
  }

  if (Object.prototype.hasOwnProperty.call(body, "profilePictureName")) {
    validateOptionalText(body.profilePictureName, "profilePictureName", 255);
    dbUpdates.profile_picture_name = body.profilePictureName;
  }

  return dbUpdates;
}

router.get("/me", authenticate, async (request, response, next) => {
  try {
    const { supabase, user } = request.auth;
    const { data, error } = await supabase
      .from("profiles")
      .select("id,email,display_name,role,account_status,phone,education,skills,interests,resume_name,resume_type,resume_size,profile_picture_name,created_at,updated_at")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      next(error);
      return;
    }
    if (!data) {
      response.status(404).json({ error: "Authenticated profile was not found." });
      return;
    }

    response.json(formatProfile(data));
  } catch (error) {
    next(error);
  }
});

router.patch("/me", authenticate, async (request, response, next) => {
  let updates;
  try {
    updates = validateUpdates(request.body);
  } catch (error) {
    response.status(400).json({ error: error.message });
    return;
  }

  try {
    const { supabase, user } = request.auth;
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("id,email,display_name,role,account_status,phone,education,skills,interests,resume_name,resume_type,resume_size,profile_picture_name,created_at,updated_at")
      .maybeSingle();

    if (error) {
      if (error.code === "23514" || error.status === 400) {
        response.status(400).json({ error: "Profile update violates a database validation rule." });
        return;
      }
      next(error);
      return;
    }
    if (!data) {
      response.status(404).json({ error: "Authenticated profile was not found." });
      return;
    }

    response.json(formatProfile(data));
  } catch (error) {
    next(error);
  }
});

export default router;
