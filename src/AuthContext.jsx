import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateAuthProfile,
} from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { auth, db, firebaseReady } from "./firebase";
import { AuthContext } from "./auth-context-value";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(firebaseReady);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    if (!auth || !db) return undefined;

    return onAuthStateChanged(
      auth,
      async (nextUser) => {
        setUser(nextUser);
        setAuthError("");

        if (!nextUser) {
          setProfile(null);
          setRole(null);
          setLoading(false);
          return;
        }

        try {
          const [userDoc, token] = await Promise.all([
            getDoc(doc(db, "users", nextUser.uid)),
            nextUser.getIdTokenResult(),
          ]);
          const nextProfile = userDoc.exists() ? userDoc.data() : null;
          setProfile(nextProfile);
          setRole(token.claims.admin === true ? "admin" : nextProfile?.role ?? null);
          setLoading(false);
        } catch (error) {
          setProfile(null);
          setRole(null);
          setAuthError(error.message || "Unable to load your account.");
          setLoading(false);
        }
      },
      (error) => {
        setAuthError(error.message || "Unable to check your sign-in status.");
        setLoading(false);
      }
    );
  }, []);

  const register = useCallback(async ({ email, password, displayName, role: requestedRole }) => {
    if (!auth || !db) throw new Error("Firebase is not configured yet.");
    if (!["student", "employer"].includes(requestedRole)) {
      throw new Error("Choose Student or Employer to register.");
    }

    const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
    try {
      await updateAuthProfile(result.user, { displayName: displayName.trim() });
      const newProfile = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: displayName.trim(),
        role: requestedRole,
        status: "active",
        phone: "",
        education: "",
        skills: [],
        interests: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const batch = writeBatch(db);
      batch.set(doc(db, "users", result.user.uid), newProfile);
      if (requestedRole === "employer") {
        batch.set(doc(db, "companies", result.user.uid), {
          ownerId: result.user.uid,
          name: "",
          description: "",
          industry: "",
          website: "",
          location: "",
          contactEmail: result.user.email,
          isPublic: false,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setProfile(newProfile);
      setRole(requestedRole);
      setUser(result.user);
      return result.user;
    } catch (error) {
      await result.user.delete();
      throw error;
    }
  }, []);

  const login = useCallback(async ({ email, password, adminOnly = false }) => {
    if (!auth) throw new Error("Firebase is not configured yet.");
    const result = await signInWithEmailAndPassword(auth, email.trim(), password);
    const token = await result.user.getIdTokenResult(true);
    if (adminOnly && token.claims.admin !== true) {
      await signOut(auth);
      throw new Error("This account is not authorized for administrator access.");
    }
    return result.user;
  }, []);

  const logout = useCallback(() => {
    if (!auth) return Promise.resolve();
    return signOut(auth);
  }, []);

  const updateUserProfile = useCallback(async (changes) => {
    if (!user || !db) throw new Error("Sign in to update your profile.");
    const allowed = {
      displayName: changes.displayName?.trim(),
      phone: changes.phone?.trim(),
      education: changes.education?.trim(),
      skills: changes.skills,
      interests: changes.interests,
      resumePath: changes.resumePath,
      photoURL: changes.photoURL,
      updatedAt: serverTimestamp(),
    };
    Object.keys(allowed).forEach((key) => {
      if (allowed[key] === undefined) delete allowed[key];
    });
    await updateDoc(doc(db, "users", user.uid), allowed);
    if (changes.displayName?.trim()) {
      await updateAuthProfile(user, { displayName: changes.displayName.trim() });
    }
    setProfile((current) => ({ ...current, ...allowed }));
  }, [user]);

  const resetPassword = useCallback(async (email) => {
    if (!auth) throw new Error("Firebase is not configured yet.");
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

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
  }), [user, profile, role, loading, authError, register, login, logout, updateUserProfile, resetPassword]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
