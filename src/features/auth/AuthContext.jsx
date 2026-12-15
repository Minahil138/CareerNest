import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { REGISTRABLE_ROLES, USER_ROLES } from "../../constants/roles";
import { supabase } from "../../lib/supabase";
import { accountApi, profileApi } from "../../services/careernestApi";
import { removeStoredFile } from "../../services/fileStorage";
import { removeAccountLocalData } from "../../services/localData";
import { AuthContext } from "./auth-context-value";

function mapProfile(profile) {
  if (!profile) return null;
  return {
    ...profile,
    displayName: profile.display_name,
    status: profile.account_status,
    resumeName: profile.resume_name,
    resumeType: profile.resume_type,
    resumeSize: profile.resume_size,
    photoFileName: profile.profile_picture_name,
  };
}

function toAuthUser(authUser) {
  if (!authUser) return null;
  return {
    id: authUser.id,
    uid: authUser.id,
    email: authUser.email || "",
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [recoverySession, setRecoverySession] = useState(false);
  const mountedRef = useRef(true);
  const requestGenerationRef = useRef(0);
  const currentUserIdRef = useRef(null);
  const profileUserIdRef = useRef(null);
  const profileRef = useRef(null);
  const pendingProfileRequestRef = useRef(null);

  const clearAuthState = useCallback(() => {
    requestGenerationRef.current += 1;
    currentUserIdRef.current = null;
    profileUserIdRef.current = null;
    profileRef.current = null;
    pendingProfileRequestRef.current = null;
    if (!mountedRef.current) return;
    setUser(null);
    setProfile(null);
    setRole(null);
    setRecoverySession(false);
    setLoading(false);
  }, []);

  const loadSession = useCallback((authUser, { refreshProfile = false } = {}) => {
    if (!authUser) {
      clearAuthState();
      setAuthError("");
      return Promise.resolve(null);
    }

    const userId = authUser.id;
    const isSameUser = currentUserIdRef.current === userId;
    const hasCurrentProfile = isSameUser
      && profileUserIdRef.current === userId
      && Boolean(profileRef.current);

    if (hasCurrentProfile && !refreshProfile) {
      setUser((current) => current?.id === userId
        ? { ...current, email: authUser.email || current.email }
        : current);
      return Promise.resolve(profileRef.current);
    }

    const pendingRequest = pendingProfileRequestRef.current;
    if (pendingRequest?.userId === userId) {
      return pendingRequest.promise;
    }

    if (!isSameUser) {
      requestGenerationRef.current += 1;
      pendingProfileRequestRef.current = null;
      currentUserIdRef.current = userId;
      profileUserIdRef.current = null;
      profileRef.current = null;
      setProfile(null);
      setRole(null);
      setLoading(true);
      setAuthError("");
    } else if (!hasCurrentProfile) {
      setLoading(true);
      setAuthError("");
    } else {
      setAuthError("");
    }

    setUser((current) => current?.id === userId
      ? { ...current, email: authUser.email || current.email }
      : toAuthUser(authUser));

    const requestGeneration = requestGenerationRef.current + 1;
    requestGenerationRef.current = requestGeneration;
    const request = (async () => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userId)
          .maybeSingle();

        if (error) throw error;
        if (!mountedRef.current
          || currentUserIdRef.current !== userId
          || requestGenerationRef.current !== requestGeneration) {
          return null;
        }

        if (!data) {
          profileUserIdRef.current = null;
          profileRef.current = null;
          setProfile(null);
          setRole(null);
          setAuthError("Your account is missing its profile. Sign out and contact an administrator.");
          setLoading(false);
          return null;
        }

        const mappedProfile = mapProfile(data);
        profileUserIdRef.current = userId;
        profileRef.current = mappedProfile;
        setProfile(mappedProfile);
        setRole(data.role);
        setUser({
          ...toAuthUser(authUser),
          displayName: mappedProfile.displayName,
        });
        setAuthError(data.account_status !== "active" ? "This account is suspended." : "");
        setLoading(false);
        return mappedProfile;
      } catch (error) {
        if (mountedRef.current
          && currentUserIdRef.current === userId
          && requestGenerationRef.current === requestGeneration) {
          if (!hasCurrentProfile) {
            profileUserIdRef.current = null;
            profileRef.current = null;
            setProfile(null);
            setRole(null);
          }
          setAuthError(error.message || "Unable to load your profile.");
          setLoading(false);
        }
        throw error;
      }
    })();
    const trackedRequest = request.finally(() => {
      if (pendingProfileRequestRef.current?.promise === trackedRequest) {
        pendingProfileRequestRef.current = null;
      }
    });
    pendingProfileRequestRef.current = { userId, promise: trackedRequest };
    return trackedRequest;
  }, [clearAuthState]);

  useEffect(() => {
    let active = true;
    let initialSessionHandled = false;
    let authEventReceivedBeforeInitialSession = false;
    mountedRef.current = true;

    const updateSessionFromEvent = (authUser, options) => {
      loadSession(authUser, options).catch((loadError) => {
        if (active) setAuthError(loadError.message || "Unable to load your profile.");
      });
    };

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;
        const authUser = session?.user || null;

        if (event === "INITIAL_SESSION") {
          if (initialSessionHandled) return;
          initialSessionHandled = true;
          if (!authEventReceivedBeforeInitialSession) {
            updateSessionFromEvent(authUser);
          }
          return;
        }

        authEventReceivedBeforeInitialSession = true;

        if (event === "SIGNED_OUT") {
          clearAuthState();
          setAuthError("");
          return;
        }

        if (event === "PASSWORD_RECOVERY") {
          setRecoverySession(Boolean(authUser));
          setAuthError("");
          updateSessionFromEvent(authUser);
          if (authUser) {
            window.history.replaceState({}, "", "#/auth/recovery");
            window.dispatchEvent(new HashChangeEvent("hashchange"));
          }
          return;
        }

        if (event === "SIGNED_IN" && authUser) {
          updateSessionFromEvent(authUser);
          return;
        }

        if (event === "TOKEN_REFRESHED" && authUser
          && authUser.id !== currentUserIdRef.current) {
          updateSessionFromEvent(authUser);
          return;
        }

        if (event === "USER_UPDATED" && authUser) {
          updateSessionFromEvent(authUser, { refreshProfile: true });
        }
      }
    );

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || initialSessionHandled || authEventReceivedBeforeInitialSession) return;
      if (error) {
        clearAuthState();
        setAuthError(error.message || "Unable to restore your session.");
        return;
      }
      updateSessionFromEvent(data.session?.user || null);
    }).catch((error) => {
      if (!active || initialSessionHandled || authEventReceivedBeforeInitialSession) return;
      clearAuthState();
      setAuthError(error.message || "Unable to restore your session.");
    });

    return () => {
      active = false;
      mountedRef.current = false;
      requestGenerationRef.current += 1;
      pendingProfileRequestRef.current = null;
      subscription.subscription.unsubscribe();
    };
  }, [clearAuthState, loadSession]);

  const register = useCallback(async ({ email, password, displayName, role: requestedRole }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = displayName.trim();

    if (!REGISTRABLE_ROLES.includes(requestedRole)) {
      throw new Error("Choose Job Hunter or Employer to create an account.");
    }
    if (normalizedName.length < 2) {
      throw new Error("Enter your full name.");
    }

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${window.location.pathname}#/login`,
        data: {
          display_name: normalizedName,
          role: requestedRole,
        },
      },
    });

    if (error) throw error;

    if (!data.session) {
      return {
        requiresEmailConfirmation: true,
        email: normalizedEmail,
      };
    }

    await loadSession(data.user);
    return { requiresEmailConfirmation: false, email: normalizedEmail };
  }, [loadSession]);

  const login = useCallback(async ({ email, password, adminOnly = false }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) throw error;
    if (!data.user) throw new Error("Supabase did not return an authenticated user.");

    const profileData = await loadSession(data.user);
    const { data: currentSession, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (currentSession.session?.user?.id !== data.user.id) {
      throw new Error("The sign-in session changed before authentication completed.");
    }

    if (!profileData) {
      await supabase.auth.signOut();
      throw new Error("Your account is missing its profile. Contact an administrator.");
    }

    if (profileData.account_status !== "active") {
      await supabase.auth.signOut();
      throw new Error("This account is suspended.");
    }

    if (adminOnly && profileData.role !== USER_ROLES.ADMIN) {
      await supabase.auth.signOut();
      throw new Error("This account does not have active administrator access.");
    }

    return {
      uid: data.user.id,
      email: data.user.email || normalizedEmail,
      role: profileData.role,
      displayName: profileData.display_name,
    };
  }, [loadSession]);

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    clearAuthState();
  }, [clearAuthState]);

  const updateUserProfile = useCallback(async (changes) => {
    if (!user) throw new Error("Sign in to update your profile.");
    const requestGeneration = requestGenerationRef.current;
    const apiChanges = {};
    if (changes.displayName !== undefined) apiChanges.displayName = changes.displayName.trim();
    if (changes.phone !== undefined) apiChanges.phone = changes.phone;
    if (changes.education !== undefined) apiChanges.education = changes.education;
    if (changes.skills !== undefined) apiChanges.skills = changes.skills;
    if (changes.interests !== undefined) apiChanges.interests = changes.interests;
    if (changes.resumeName !== undefined) apiChanges.resumeName = changes.resumeName;
    if (changes.resumeType !== undefined) apiChanges.resumeType = changes.resumeType || null;
    if (changes.resumeSize !== undefined) apiChanges.resumeSize = changes.resumeSize;
    if (changes.photoFileName !== undefined) apiChanges.profilePictureName = changes.photoFileName;

    if (!Object.keys(apiChanges).length) return profile;

    const data = await profileApi.update(apiChanges);
    if (!mountedRef.current || requestGenerationRef.current !== requestGeneration) return null;

    const updatedProfile = mapProfile({
      ...profile,
      id: data.id,
      email: data.email,
      display_name: data.displayName,
      account_status: data.accountStatus,
      phone: data.phone,
      education: data.education,
      skills: data.skills,
      interests: data.interests,
      resume_name: data.resumeName,
      resume_type: data.resumeType,
      resume_size: data.resumeSize,
      profile_picture_name: data.profilePictureName,
      created_at: data.createdAt,
      updated_at: data.updatedAt,
    });
    profileRef.current = updatedProfile;
    profileUserIdRef.current = user.id;
    setProfile(updatedProfile);
    setRole(data.role);
    setUser((current) => ({
      ...current,
      displayName: updatedProfile.displayName,
    }));
    return updatedProfile;
  }, [user, profile]);

  const resetPassword = useCallback(async (email) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) throw new Error("Enter your email address first.");

    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!recoverySession) {
      throw new Error("This password recovery link is invalid or has expired.");
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
    if (!data.user) {
      throw new Error("Unable to update your password because no recovery session was found.");
    }

    setRecoverySession(false);
  }, [recoverySession]);

  const deleteAccount = useCallback(async () => {
    if (!user?.id || !profile || !["student", "employer"].includes(profile.role)) {
      throw new Error("Only signed-in student and employer accounts can be deleted.");
    }

    const userId = user.id;
    await accountApi.deleteCurrent();

    const cleanupIssues = [];
    try {
      removeAccountLocalData(userId);
    } catch {
      cleanupIssues.push("local records");
    }

    const fileKeys = [
      `resume:${userId}`,
      `profile-photo:${userId}`,
      `company-logo:${userId}`,
    ];
    await Promise.all(fileKeys.map(async (key) => {
      try {
        await removeStoredFile(key);
      } catch {
        cleanupIssues.push("browser files");
      }
    }));

    try {
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) cleanupIssues.push("local session");
    } catch {
      cleanupIssues.push("local session");
    }
    clearAuthState();

    return { localCleanupComplete: cleanupIssues.length === 0 };
  }, [user, profile, clearAuthState]);

  const value = useMemo(() => ({
    user,
    profile,
    role,
    loading,
    authError,
    register,
    login,
    logout,
    updateUserProfile,
    resetPassword,
    updatePassword,
    recoverySession,
    deleteAccount,
  }), [user, profile, role, loading, authError, register, login, logout, updateUserProfile, resetPassword, updatePassword, recoverySession, deleteAccount]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
