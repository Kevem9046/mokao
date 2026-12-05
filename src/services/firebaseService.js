import { initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  collection,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  addDoc,
} from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const configured = Object.values(firebaseConfig).every(Boolean)
let app
let auth
let db

if (configured) {
  app = initializeApp(firebaseConfig)
  auth = getAuth(app)
  db = getFirestore(app)
}

export const firebaseService = {
  isConfigured: () => configured,
  getCurrentUser() {
    return auth?.currentUser || null
  },
  async getIdToken() {
    const user = auth?.currentUser
    if (!user) throw new Error('Entre na sua conta para usar os recursos de IA.')
    return user.getIdToken()
  },
  onAuthChanged(callback) {
    if (!auth) return () => {}
    return onAuthStateChanged(auth, callback)
  },
  async register(name, email, password) {
    if (!auth) throw new Error('Configure o Firebase no arquivo .env antes de criar uma conta.')
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    if (name) await updateProfile(credential.user, { displayName: name })
    return credential.user
  },
  async login(email, password) {
    if (!auth) throw new Error('Configure o Firebase no arquivo .env antes de entrar.')
    const credential = await signInWithEmailAndPassword(auth, email, password)
    return credential.user
  },
  async logout() {
    if (auth) await signOut(auth)
  },
  async saveResult(userId, result) {
    if (!db) throw new Error('Firebase nao configurado.')
    return addDoc(collection(db, 'users', userId, 'results'), {
      ...result,
      createdAt: serverTimestamp(),
    })
  },
  listenResults(userId, callback) {
    if (!db) return () => {}
    const resultsQuery = query(collection(db, 'users', userId, 'results'), orderBy('createdAt', 'desc'))
    return onSnapshot(resultsQuery, (snapshot) => {
      callback(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })))
    }, (error) => callback([], error))
  },
}
