import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  orderBy,
  limit,
  Firestore,
  Unsubscribe
} from 'firebase/firestore';
import {
  Job,
  ActivityLog,
  Resume,
  CoverLetter,
  Application,
  Contact,
  FollowUp,
  Interview,
  UserProfile
} from '../types';

// Environment-based Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || 'demo-app.firebaseapp.com',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || 'demo-app',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || 'demo-app.appspot.com',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '123456789',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || '1:123456789:web:abcdef'
};

// Singleton Firebase initialization
const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db: Firestore = getFirestore(app);

// Collection Names
export const COLLECTIONS = {
  JOBS: 'jobs',
  ACTIVITIES: 'activities',
  RESUMES: 'resumes',
  COVER_LETTERS: 'cover_letters',
  APPLICATIONS: 'applications',
  CONTACTS: 'contacts',
  FOLLOW_UPS: 'follow_ups',
  INTERVIEWS: 'interviews',
  USERS: 'users'
} as const;


/* --- JOBS --- */
export const subscribeJobs = (ownerId: string, onUpdate: (jobs: Job[]) => void, onError?: (err: Error) => void): Unsubscribe => {
  const jobsRef = collection(db, COLLECTIONS.JOBS);
  const q = query(jobsRef, where('ownerId', '==', ownerId));
  return onSnapshot(q, (snapshot) => {
    const jobs: Job[] = [];
    snapshot.forEach((docSnap) => jobs.push({ id: docSnap.id, ...docSnap.data() } as Job));
    onUpdate(jobs);
  }, (err) => {
    console.error('subscribeJobs error:', err);
    if (onError) onError(err);
  });
};

export const getJobs = async (ownerId: string): Promise<Job[]> => {
  const jobsRef = collection(db, COLLECTIONS.JOBS);
  const q = query(jobsRef, where('ownerId', '==', ownerId));
  const snapshot = await getDocs(q);
  const jobs: Job[] = [];
  snapshot.forEach((docSnap) => jobs.push({ id: docSnap.id, ...docSnap.data() } as Job));
  return jobs;
};

export const getJob = async (jobId: string, ownerId: string): Promise<Job | null> => {
  const snap = await getDoc(doc(db, COLLECTIONS.JOBS, jobId));
  if (!snap.exists()) return null;
  const data = snap.data() as Job;
  if (data.ownerId !== ownerId) return null;
  return { id: snap.id, ...data };
};

export const addJob = async (job: Omit<Job, 'id' | 'updatedAt'>): Promise<Job> => {
  const jobsRef = collection(db, COLLECTIONS.JOBS);
  const newDocRef = doc(jobsRef);
  const newJob: Job = { ...job, id: newDocRef.id, updatedAt: new Date().toISOString() };
  await setDoc(newDocRef, newJob);
  await logActivity({
    id: `act-${Date.now()}`,
    jobId: newJob.id,
    timestamp: new Date().toISOString(),
    description: `Created job position ${newJob.title} at ${newJob.company}`,
    type: 'STAGE_CHANGE'
  }, job.ownerId);
  return newJob;
};

export const updateJob = async (jobId: string, updates: Partial<Job>, ownerId: string): Promise<void> => {
  const ref = doc(db, COLLECTIONS.JOBS, jobId);
  await updateDoc(ref, { ...updates, updatedAt: new Date().toISOString() });
};

export const updateJobStage = async (jobId: string, newStage: Job['stage'], ownerId: string): Promise<void> => {
  const jobRef = doc(db, COLLECTIONS.JOBS, jobId);
  await updateDoc(jobRef, { stage: newStage, updatedAt: new Date().toISOString() });
  await logActivity({
    id: `act-${Date.now()}`,
    jobId,
    timestamp: new Date().toISOString(),
    description: `Moved stage to ${newStage}`,
    type: 'STAGE_CHANGE'
  }, ownerId);
};

export const deleteJob = async (jobId: string, ownerId: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTIONS.JOBS, jobId));
};

/* --- ACTIVITIES --- */
export const subscribeActivities = (ownerId: string, onUpdate: (activities: ActivityLog[]) => void): Unsubscribe => {
  const actRef = collection(db, COLLECTIONS.ACTIVITIES);
  const q = query(actRef, where('ownerId', '==', ownerId), orderBy('timestamp', 'desc'), limit(50));
  return onSnapshot(q, (snapshot) => {
    const activities: ActivityLog[] = [];
    snapshot.forEach((docSnap) => activities.push({ id: docSnap.id, ...docSnap.data() } as ActivityLog));
    onUpdate(activities);
  }, (err) => console.error('subscribeActivities error:', err));
};

export const logActivity = async (activity: ActivityLog, ownerId: string): Promise<void> => {
  const actRef = doc(collection(db, COLLECTIONS.ACTIVITIES));
  await setDoc(actRef, { ...activity, id: actRef.id, ownerId });
};

export const getActivities = async (ownerId: string): Promise<ActivityLog[]> => {
  const actRef = collection(db, COLLECTIONS.ACTIVITIES);
  const q = query(actRef, where('ownerId', '==', ownerId), orderBy('timestamp', 'desc'), limit(50));
  const snap = await getDocs(q);
  const list: ActivityLog[] = [];
  snap.forEach(d => list.push({ id: d.id, ...d.data() } as ActivityLog));
  return list;
};

/* --- APPLICATIONS --- */
export const subscribeApplications = (ownerId: string, onUpdate: (apps: Application[]) => void): Unsubscribe => {
  const ref = collection(db, COLLECTIONS.APPLICATIONS);
  const q = query(ref, where('ownerId', '==', ownerId));
  return onSnapshot(q, (snap) => {
    const apps: Application[] = [];
    snap.forEach((d) => apps.push({ id: d.id, ...d.data() } as Application));
    onUpdate(apps);
  });
};

export const getApplication = async (id: string, ownerId: string): Promise<Application | null> => {
  const snap = await getDoc(doc(db, COLLECTIONS.APPLICATIONS, id));
  if (!snap.exists()) return null;
  const data = snap.data() as Application;
  if ((data as any).ownerId !== ownerId) return null;
  return { id: snap.id, ...data };
};

export const addApplication = async (appData: Omit<Application, 'id'>, ownerId: string): Promise<Application> => {
  const ref = doc(collection(db, COLLECTIONS.APPLICATIONS));
  const newApp: Application = { ...appData, id: ref.id };
  await setDoc(ref, { ...newApp, ownerId });
  return newApp;
};

export const updateApplication = async (id: string, updates: Partial<Application>, ownerId: string): Promise<void> => {
  await updateDoc(doc(db, COLLECTIONS.APPLICATIONS, id), updates);
};

export const deleteApplication = async (id: string, ownerId: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTIONS.APPLICATIONS, id));
};

/* --- RESUMES & RESUME VERSIONS --- */
export const subscribeResumes = (ownerId: string, onUpdate: (resumes: Resume[]) => void): Unsubscribe => {
  const ref = collection(db, COLLECTIONS.RESUMES);
  const q = query(ref, where('ownerId', '==', ownerId));
  return onSnapshot(q, (snap) => {
    const resumes: Resume[] = [];
    snap.forEach((d) => resumes.push({ id: d.id, ...d.data() } as Resume));
    onUpdate(resumes);
  });
};

export const getResume = async (id: string, ownerId: string): Promise<Resume | null> => {
  const snap = await getDoc(doc(db, COLLECTIONS.RESUMES, id));
  if (!snap.exists()) return null;
  const data = snap.data() as Resume;
  if ((data as any).ownerId !== ownerId) return null;
  return { id: snap.id, ...data };
};

export const saveResume = async (resume: Resume, ownerId: string): Promise<void> => {
  const ref = doc(db, COLLECTIONS.RESUMES, resume.id);
  await setDoc(ref, { ...resume, ownerId, updatedAt: new Date().toISOString() }, { merge: true });
};

export const deleteResume = async (id: string, ownerId: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTIONS.RESUMES, id));
};

/* --- COVER LETTERS --- */
export const subscribeCoverLetters = (ownerId: string, onUpdate: (letters: CoverLetter[]) => void): Unsubscribe => {
  const ref = collection(db, COLLECTIONS.COVER_LETTERS);
  const q = query(ref, where('ownerId', '==', ownerId));
  return onSnapshot(q, (snap) => {
    const letters: CoverLetter[] = [];
    snap.forEach((d) => letters.push({ id: d.id, ...d.data() } as CoverLetter));
    onUpdate(letters);
  });
};

export const getCoverLetter = async (id: string, ownerId: string): Promise<CoverLetter | null> => {
  const snap = await getDoc(doc(db, COLLECTIONS.COVER_LETTERS, id));
  if (!snap.exists()) return null;
  const data = snap.data() as CoverLetter;
  if ((data as any).ownerId !== ownerId) return null;
  return { id: snap.id, ...data };
};

export const saveCoverLetter = async (letter: CoverLetter, ownerId: string): Promise<void> => {
  const ref = doc(db, COLLECTIONS.COVER_LETTERS, letter.id);
  await setDoc(ref, { ...letter, ownerId, updatedAt: new Date().toISOString() }, { merge: true });
};

export const deleteCoverLetter = async (id: string, ownerId: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTIONS.COVER_LETTERS, id));
};

/* --- CONTACTS --- */
export const subscribeContacts = (ownerId: string, onUpdate: (contacts: Contact[]) => void): Unsubscribe => {
  const ref = collection(db, COLLECTIONS.CONTACTS);
  const q = query(ref, where('ownerId', '==', ownerId));
  return onSnapshot(q, (snap) => {
    const contacts: Contact[] = [];
    snap.forEach((d) => contacts.push({ id: d.id, ...d.data() } as Contact));
    onUpdate(contacts);
  });
};

export const getContact = async (id: string, ownerId: string): Promise<Contact | null> => {
  const snap = await getDoc(doc(db, COLLECTIONS.CONTACTS, id));
  if (!snap.exists()) return null;
  const data = snap.data() as Contact;
  if ((data as any).ownerId !== ownerId) return null;
  return { id: snap.id, ...data };
};

export const addContact = async (contact: Omit<Contact, 'id'>, ownerId: string): Promise<Contact> => {
  const ref = doc(collection(db, COLLECTIONS.CONTACTS));
  const newContact: Contact = { ...contact, id: ref.id };
  await setDoc(ref, { ...newContact, ownerId });
  return newContact;
};

export const updateContact = async (id: string, updates: Partial<Contact>, ownerId: string): Promise<void> => {
  await updateDoc(doc(db, COLLECTIONS.CONTACTS, id), updates);
};

export const deleteContact = async (id: string, ownerId: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTIONS.CONTACTS, id));
};

/* --- FOLLOW-UPS --- */
export const subscribeFollowUps = (ownerId: string, onUpdate: (followUps: FollowUp[]) => void): Unsubscribe => {
  const ref = collection(db, COLLECTIONS.FOLLOW_UPS);
  const q = query(ref, where('ownerId', '==', ownerId));
  return onSnapshot(q, (snap) => {
    const followUps: FollowUp[] = [];
    snap.forEach((d) => followUps.push({ id: d.id, ...d.data() } as FollowUp));
    onUpdate(followUps);
  });
};

export const getFollowUp = async (id: string, ownerId: string): Promise<FollowUp | null> => {
  const snap = await getDoc(doc(db, COLLECTIONS.FOLLOW_UPS, id));
  if (!snap.exists()) return null;
  const data = snap.data() as FollowUp;
  if ((data as any).ownerId !== ownerId) return null;
  return { id: snap.id, ...data };
};

export const addFollowUp = async (item: Omit<FollowUp, 'id'>, ownerId: string): Promise<FollowUp> => {
  const ref = doc(collection(db, COLLECTIONS.FOLLOW_UPS));
  const newItem: FollowUp = { ...item, id: ref.id };
  await setDoc(ref, { ...newItem, ownerId });
  return newItem;
};

export const updateFollowUp = async (id: string, updates: Partial<FollowUp>, ownerId: string): Promise<void> => {
  await updateDoc(doc(db, COLLECTIONS.FOLLOW_UPS, id), updates);
};

export const deleteFollowUp = async (id: string, ownerId: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTIONS.FOLLOW_UPS, id));
};

/* --- INTERVIEWS --- */
export const subscribeInterviews = (ownerId: string, onUpdate: (interviews: Interview[]) => void): Unsubscribe => {
  const ref = collection(db, COLLECTIONS.INTERVIEWS);
  const q = query(ref, where('ownerId', '==', ownerId));
  return onSnapshot(q, (snap) => {
    const interviews: Interview[] = [];
    snap.forEach((d) => interviews.push({ id: d.id, ...d.data() } as Interview));
    onUpdate(interviews);
  });
};

export const getInterview = async (id: string, ownerId: string): Promise<Interview | null> => {
  const snap = await getDoc(doc(db, COLLECTIONS.INTERVIEWS, id));
  if (!snap.exists()) return null;
  const data = snap.data() as Interview;
  if ((data as any).ownerId !== ownerId) return null;
  return { id: snap.id, ...data };
};

export const addInterview = async (item: Omit<Interview, 'id'>, ownerId: string): Promise<Interview> => {
  const ref = doc(collection(db, COLLECTIONS.INTERVIEWS));
  const newItem: Interview = { ...item, id: ref.id };
  await setDoc(ref, { ...newItem, ownerId });
  return newItem;
};

export const updateInterview = async (id: string, updates: Partial<Interview>, ownerId: string): Promise<void> => {
  await updateDoc(doc(db, COLLECTIONS.INTERVIEWS, id), updates);
};

export const deleteInterview = async (id: string, ownerId: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTIONS.INTERVIEWS, id));
};

/* --- USER PROFILE / SETTINGS --- */
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    const userRef = doc(db, COLLECTIONS.USERS, uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return { uid: snap.id, ...snap.data() } as UserProfile;
    }
    return null;
  } catch (error) {
    console.error('getUserProfile error:', error);
    return null;
  }
};

export const updateUserProfile = async (uid: string, profile: Partial<UserProfile>): Promise<void> => {
  try {
    const userRef = doc(db, COLLECTIONS.USERS, uid);
    await setDoc(userRef, profile, { merge: true });
  } catch (error) {
    console.error('updateUserProfile error:', error);
    throw error;
  }
};

/* Default Export Object */
export const firestoreService = {
  // Jobs
  subscribeJobs,
  getJobs,
  getJob,
  addJob,
  updateJob,
  updateJobStage,
  deleteJob,

  // Activities
  subscribeActivities,
  logActivity,
  getActivities,

  // Applications
  subscribeApplications,
  getApplication,
  addApplication,
  updateApplication,
  deleteApplication,

  // Resumes
  subscribeResumes,
  getResume,
  saveResume,
  deleteResume,

  // Cover Letters
  subscribeCoverLetters,
  getCoverLetter,
  saveCoverLetter,
  deleteCoverLetter,

  // Contacts
  subscribeContacts,
  getContact,
  addContact,
  updateContact,
  deleteContact,

  // Follow-ups
  subscribeFollowUps,
  getFollowUp,
  addFollowUp,
  updateFollowUp,
  deleteFollowUp,

  // Interviews
  subscribeInterviews,
  getInterview,
  addInterview,
  updateInterview,
  deleteInterview,

  // User Profile
  getUserProfile,
  updateUserProfile
};
