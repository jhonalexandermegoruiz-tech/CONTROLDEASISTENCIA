import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBqDvcEZBwex-4nMWWymzGPO-dTOndkkxo",
  authDomain: "app-de-asistencia--madre.firebaseapp.com",
  projectId: "app-de-asistencia--madre",
  storageBucket: "app-de-asistencia--madre.firebasestorage.app",
  messagingSenderId: "373756588706",
  appId: "1:373756588706:web:ab19bf6f1a30df979c9dfb"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
