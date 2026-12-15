import { createUserSupabaseClient } from "../supabaseClient.js";

function readBearerToken(request) {
  const authorization = request.headers.authorization;
  if (!authorization) return null;

  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const token = match[1].trim();
  if (!token || /\s/.test(token)) return null;
  return token;
}

function isSupabaseAuthError(error) {
  if (!error) return false;

  if (error.status === 401 || error.status === 403) return true;
  if (/auth|jwt|token/i.test(error.name || "")) return true;

  const code = String(error.code || "").toLowerCase();
  if (["bad_jwt", "invalid_jwt", "expired_token", "session_not_found"].includes(code)) {
    return true;
  }

  const message = String(error.message || "").toLower();
  return (
    message.includes("invalid jwt") ||
    message.includes("jwt expired") ||
    message.includes("token is expired") ||
    message.includes("invalid or expired")
  );
}

export async function authenticate(request, response, next) {
  if (!request.headers.authorization) {
    response.status(401).json({ error: "Missing bearer token." });
    return;
  }

  const accessToken = readBearerToken(request);

  if (!accessToken) {
    response.status(401).json({ error: "Invalid authorization header." });
    return;
  }

  try {
    const supabase = createUserSupabaseClient(accessToken);
    const { data, error } = await supabase.auth.getUser(accessToken);

    if (error || !data?.user) {
      response.status(401).json({ error: "Invalid or expired access token." });
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id,email,display_name,role,account_status,phone,education,skills,interests,created_at,updated_at")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileError) {
      next(profileError);
      return;
    }

    if (!profile) {
      response.status(404).json({ error: "Authenticated profile was not found." });
      return;
    }

    if (profile.account_status !== "active") {
      response.status(403).json({ error: "This account is suspended." });
      return;
    }

    request.auth = {
      user: data.user,
      profile,
      supabase,
      accessToken,
    };
    next();
  } catch (error) {
    if (isSupabaseAuthError(error)) {
      response.status(401).json({ error: "Invalid or expired access token." });
      return;
    }
    next(error);
  }
}
