import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { createSupabaseAdminClient } from "../supabaseClient.js";

const router = Router();

router.get("/me", authenticate, (request, response) => {
  const { user, profile } = request.auth;

  response.json({
    id: user.id,
    email: user.email,
    profile: {
      id: profile.id,
      displayName: profile.display_name,
      role: profile.role,
      accountStatus: profile.account_status,
      phone: profile.phone,
      education: profile.education,
      skills: profile.skills,
      interests: profile.interests,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    },
  });
});

router.delete("/me", authenticate, async (request, response, next) => {
  if (!["student", "employer"].includes(request.auth.profile.role)) {
    response.status(403).json({ error: "Only student and employer accounts can be deleted." });
    return;
  }

  try {
    const adminSupabase = createSupabaseAdminClient();
    const { error } = await adminSupabase.auth.admin.deleteUser(request.auth.user.id);

    if (error) {
      next(error);
      return;
    }

    response.status(204).end();
  } catch (error) {
    if (error.code === "ACCOUNT_DELETION_NOT_CONFIGURED") {
      response.status(503).json({ error: error.message });
      return;
    }
    next(error);
  }
});

export default router;
