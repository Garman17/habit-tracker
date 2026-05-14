import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBYtDqcME8RPIlGEMFpAVMoi2yT4fcO3QU",
  authDomain: "habit-tracker-39924.firebaseapp.com",
  projectId: "habit-tracker-39924",
  storageBucket: "habit-tracker-39924.firebasestorage.app",
  messagingSenderId: "953355547759",
  appId: "1:953355547759:web:d53ab495c856f7340a499a"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();