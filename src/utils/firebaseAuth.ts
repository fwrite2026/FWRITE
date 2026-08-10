import { initializeApp } from "firebase/app";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Flag to indicate if we are in the middle of a sign-in flow
let isSigningIn = false;
// Cache the access token in memory
let cachedAccessToken: string | null = null;
// Cache the user in memory
let cachedUser: User | null = null;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      cachedUser = user;
      // If we don't have the cached access token (e.g. page refreshed), we need the user to sign in again to get the token.
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedUser = null;
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Must be called from a button click or user interaction for basic login
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken || "google_authenticated";
    cachedUser = result.user;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    const errCode = error?.code || "";
    const errMsg = error?.message || String(error);

    // Check if error is related to popup closed by user
    if (
      errCode === "auth/popup-closed-by-user" ||
      errCode === "auth/cancelled-popup-request" ||
      errMsg.includes("popup-closed-by-user") ||
      errMsg.includes("cancelled-popup-request")
    ) {
      console.warn("Google Sign-In popup was closed before completion.");
      throw error;
    }

    console.error("Sign in error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Explicitly called when user chooses to Connect Google Drive
export const connectGoogleDrive = async (): Promise<{ email: string; accessToken: string } | null> => {
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope("https://www.googleapis.com/auth/drive.file");
    provider.setCustomParameters({ prompt: "select_account" });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || "";
    const email = result.user.email || "";

    if (!accessToken) {
      console.warn("No Google Drive access token returned from OAuth popup.");
    }

    return { email, accessToken };
  } catch (error: any) {
    const errCode = error?.code || "";
    const errMsg = error?.message || String(error);

    if (
      errCode === "auth/popup-closed-by-user" ||
      errCode === "auth/cancelled-popup-request" ||
      errMsg.includes("popup-closed-by-user") ||
      errMsg.includes("cancelled-popup-request")
    ) {
      console.warn("Connect Google Drive popup was closed before completion.");
      throw error;
    }

    console.error("Connect Google Drive error:", error);
    throw error;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const getFirebaseUser = (): User | null => {
  return cachedUser;
};

export const logoutGoogle = async () => {
  await signOut(auth);
  cachedAccessToken = null;
  cachedUser = null;
};
