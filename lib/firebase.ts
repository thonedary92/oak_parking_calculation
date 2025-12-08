"use client"

import { initializeApp } from "firebase/app"
import { getAnalytics, type Analytics } from "firebase/analytics"

const firebaseConfig = {
  apiKey: "AIzaSyAR8OeZfkgcszhUarJwlTYRu_Z_DoEYS7U",
  authDomain: "oakparking-85183.firebaseapp.com",
  projectId: "oakparking-85183",
  storageBucket: "oakparking-85183.firebasestorage.app",
  messagingSenderId: "280274620466",
  appId: "1:280274620466:web:7729bc25ffd0d0e67d6c2b",
  measurementId: "G-TT3K93V60V",
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)

// Initialize Analytics (only in browser)
let analytics: Analytics | null = null
if (typeof window !== "undefined") {
  analytics = getAnalytics(app)
}

export { app, analytics }
