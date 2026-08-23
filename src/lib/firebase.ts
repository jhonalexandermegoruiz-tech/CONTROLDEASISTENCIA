import { initializeApp } from "firebase/app";
import { getFirestore, enableIndexedDbPersistence } from "firebase/firestore";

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

try {
  enableIndexedDbPersistence(db, { forceOwnership: false })
    .catch((err) => {
      if (err.code === 'failed-precondition') {
        console.warn('Firebase: persistencia offline no disponible — múltiples pestañas abiertas. Funciona en una sola pestaña.');
      } else if (err.code === 'unimplemented') {
        console.warn('Firebase: el navegador no soporta persistencia offline (IndexedDB).');
      } else {
        console.warn('Firebase: error al activar persistencia offline:', err.code);
      }
    });
} catch (err) {
  console.warn('Firebase: error inesperado al configurar persistencia:', err);
}
