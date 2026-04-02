import { db } from './auth.js';
import {
  doc, getDoc, setDoc, getDocs,
  collection, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const lessonsCol = (cid, sid) => collection(db, 'courses', cid, 'sections', sid, 'lessons');

export async function markLessonComplete(lessonId) {
  await setDoc(doc(db,'progress',lessonId), { completed:true, completedAt:serverTimestamp() }, { merge:true });
}
export async function markLessonIncomplete(lessonId) {
  await setDoc(doc(db,'progress',lessonId), { completed:false, completedAt:null }, { merge:true });
}
export async function saveNote(lessonId, noteText) {
  await setDoc(doc(db,'progress',lessonId), { note:noteText }, { merge:true });
}
export async function getLessonProgress(lessonId) {
  const snap = await getDoc(doc(db,'progress',lessonId));
  return snap.exists() ? snap.data() : { completed:false, note:'' };
}
export async function getCourseProgress(courseId) {
  const sectionsSnap = await getDocs(collection(db,'courses',courseId,'sections'));
  const progressSnap = await getDocs(collection(db,'progress'));
  const progressMap  = {};
  progressSnap.forEach(d => { progressMap[d.id] = d.data().completed||false; });
  let total=0, completed=0;
  for (const s of sectionsSnap.docs) {
    const ls = await getDocs(lessonsCol(courseId, s.id));
    ls.forEach(l => { total++; if (progressMap[l.id]) completed++; });
  }
  return { completed, total, percent: total>0 ? Math.round((completed/total)*100) : 0 };
}
