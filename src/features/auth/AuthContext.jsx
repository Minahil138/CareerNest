import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getCurrentDemoUserId,
  getRecord,
  getRecords,
  removeRecord,
  saveRecord,
  setCurrentDemoUserId,
} from "../../services/localData";
import { REGISTRABLE_ROLES, USER_ROLES } from "../../constants/roles";
import { AuthContext } from "./auth-context-value";
import { removeStoredFile } from "../../services/fileStorage";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    try {
      const currentId = getCurrentDemoUserId();
      const currentProfile = currentId ? getRecord("users", currentId) : null;
      if (currentProfile) {
        setUser({
          uid: currentProfile.id,
          email: currentProfile.email,
          displayName: currentProfile.displayName,
        });
        setProfile(currentProfile);
        setRole(currentProfile.role);
      }
    } catch (error) {
      setAuthError(error.message || "Unable to load the local demo account.");
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async ({ email, displayName, role: requestedRole }) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!REGISTRABLE_ROLES.includes(requestedRole)) {
      throw new Error("Choose Job Hunter or Employer to create a demo account.");
    }
    if (getRecords("users").some((item) => item.email.toLowerCase() === normalizedEmail)) {
      throw new Error("A local demo account already exists for this email. Log in instead.");
    }

    const id = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newProfile = {
      id,
      uid: id,
      email: normalizedEmail,
      displayName: displayName.trim(),
      role: requestedRole,
      status: "active",
      phone: "",
      education: "",
      skills: [],
      interests: [],
      createdAt: new Date().toISOString(),
    };
    saveRecord("users", id, newProfile);
    if (requestedRole === USER_ROLES.EMPLOYER) {
      saveRecord("companies", id, {
        ownerId: id,
        name: "",
        description: "",
        industry: "",
        website: "",
        location: "",
        contactEmail: normalizedEmail,
        isPublic: false,
      });
    }
    setCurrentDemoUserId(id);
    setUser({ uid: id, email: normalizedEmail, displayName: newProfile.displayName });
    setProfile(newProfile);
    setRole(requestedRole);
    return { uid: id, email: normalizedEmail, displayName: newProfile.displayName };
  }, []);

  const login = useCallback(async ({ email, adminOnly = false }) => {
    if (adminOnly) {
      throw new Error("Administrator sign-in requires a backend and is unavailable in this front-end demo.");
    }
    const normalizedEmail = email.trim().toLowerCase();
    const account = getRecords("users").find((item) => item.email.toLowerCase() === normalizedEmail);
    if (!account) throw new Error("No local demo account exists for this email. Create an account first.");
    if (account.status !== "active") throw new Error("This local demo account is suspended.");

    setCurrentDemoUserId(account.id);
    setUser({ uid: account.id, email: account.email, displayName: account.displayName });
    setProfile(account);
    setRole(account.role);
    return { uid: account.id, email: account.email, displayName: account.displayName, role: account.role };
  }, []);

  const previewAdmin = useCallback(async () => {
    const id = "demo-admin";
    const adminProfile = {
      id,
      uid: id,
      email: "admin@careernest.demo",
      displayName: "Demo Administrator",
      role: USER_ROLES.ADMIN,
      status: "active",
    };
    saveRecord("users", id, adminProfile);
    setCurrentDemoUserId(id);
    setUser({ uid: id, email: adminProfile.email, displayName: adminProfile.displayName });
    setProfile(adminProfile);
    setRole(USER_ROLES.ADMIN);
  }, []);

  const logout = useCallback(async () => {
    setCurrentDemoUserId(null);
    setUser(null);
    setProfile(null);
    setRole(null);
  }, []);

  const updateUserProfile = useCallback(async (changes) => {
    if (!user) throw new Error("Sign in to update your demo profile.");
    const updatedProfile = saveRecord("users", user.uid, {
      ...profile,
      ...changes,
      updatedAt: new Date().toISOString(),
    });
    setProfile(updatedProfile);
    if (changes.displayName) {
      setUser((current) => ({ ...current, displayName: changes.displayName.trim() }));
    }
  }, [user, profile]);

  const resetPassword = useCallback(async () => {
    throw new Error("Password reset is unavailable without a backend. Demo passwords are not stored.");
  }, []);

  const deleteDemoAccount = useCallback(async () => {
    if (!user) throw new Error("Sign in to delete this local demo account.");
    const accountId = user.uid;
    const roleToDelete = profile?.role;
    removeRecord("users", accountId);
    if (roleToDelete === USER_ROLES.EMPLOYER) {
      removeRecord("companies", accountId);
      getRecords("jobs")
        .filter((job) => job.employerId === accountId)
        .forEach((job) => removeRecord("jobs", job.id));
    }
    getRecords("applications")
      .filter((application) => application.studentId === accountId || application.employerId === accountId)
      .forEach((application) => removeRecord("applications", application.id));
    getRecords("savedJobs")
      .filter((savedJob) => savedJob.userId === accountId)
      .forEach((savedJob) => removeRecord("savedJobs", savedJob.id));
    getRecords("reports")
      .filter((report) => report.reporterId === accountId)
      .forEach((report) => removeRecord("reports", report.id));
    await Promise.all([
      removeStoredFile(`profile-photo:${accountId}`),
      removeStoredFile(`resume:${accountId}`),
      removeStoredFile(`company-logo:${accountId}`),
    ]);
    setCurrentDemoUserId(null);
    setUser(null);
    setProfile(null);
    setRole(null);
  }, [user, profile]);

  const value = useMemo(() => ({
    user,
    profile,
    role,
    loading,
    authError,
    register,
    login,
    previewAdmin,
    logout,
    updateUserProfile,
    resetPassword,
    deleteDemoAccount,
  }), [user, profile, role, loading, authError, register, login, previewAdmin, logout, updateUserProfile, resetPassword, deleteDemoAccount]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
