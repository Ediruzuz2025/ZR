import { initializeApp, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { getFunctions } from "firebase/functions";
WebBrowser.maybeCompleteAuthSession();

const firebaseConfig = {
  apiKey: "AIzaSyBts_gvH-uVk7m3-rTkrCLlxJ7Vb_L7jSk",
  authDomain: "skiptheride.firebaseapp.com",
  projectId: "skiptheride",
  storageBucket: "skiptheride.firebasestorage.app",
  messagingSenderId: "577076618336",
  appId: "1:577076618336:web:84cce92e93522c91ae8f05"
};

const app = initializeApp(firebaseConfig);

// Fix: Initialize Auth with persistent storage
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

const db = getFirestore(app);
const storage = getStorage(app);
const functions = getFunctions(app, 'us-central1');

export { auth, db, storage, functions };
