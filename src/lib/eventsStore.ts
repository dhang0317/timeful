import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { EventResponse, TimefulEvent } from '../types/event';
import { toDateString } from './timeUtils';

const LOCAL_EVENTS_KEY = 'timeful_local_events_v1';
const LOCAL_RESPONSES_KEY = 'timeful_local_responses_v1';
const RECENT_EVENTS_KEY = 'timeful_recent_events_v1';

function generateShortId(length = 8): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function readLocalMap<T>(key: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalMap<T>(key: string, data: Record<string, T>) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveRecentEvent(event: Pick<TimefulEvent, 'id' | 'name' | 'createdAt'>) {
  try {
    const raw = localStorage.getItem(RECENT_EVENTS_KEY);
    const list: Array<Pick<TimefulEvent, 'id' | 'name' | 'createdAt'>> = raw ? JSON.parse(raw) : [];
    const filtered = list.filter((e) => e.id !== event.id);
    filtered.unshift(event);
    localStorage.setItem(RECENT_EVENTS_KEY, JSON.stringify(filtered.slice(0, 12)));
  } catch {
    // ignore
  }
}

export function getRecentEvents(): Array<Pick<TimefulEvent, 'id' | 'name' | 'createdAt'>> {
  try {
    const raw = localStorage.getItem(RECENT_EVENTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Built-in interactive demo event so visitors can immediately try the availability grid.
 */
export function getDemoEvent(): { event: TimefulEvent; responses: EventResponse[] } {
  const today = new Date();
  const dates: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push(toDateString(d));
  }

  const event: TimefulEvent = {
    id: 'demo',
    name: 'Product Design Sync',
    mode: 'datetime',
    dates,
    startHour: 9,
    endHour: 17,
    incrementMinutes: 30,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei',
    createdAt: Date.now() - 3600_000,
  };

  const responses: EventResponse[] = [
    {
      id: 'demo-alex',
      name: 'Alex Chen',
      slots: [
        `${dates[0]}|10:00`, `${dates[0]}|10:30`, `${dates[0]}|11:00`, `${dates[0]}|11:30`,
        `${dates[1]}|10:00`, `${dates[1]}|10:30`, `${dates[1]}|11:00`, `${dates[1]}|14:00`, `${dates[1]}|14:30`,
        `${dates[2]}|13:00`, `${dates[2]}|13:30`, `${dates[2]}|14:00`, `${dates[2]}|14:30`,
        `${dates[3]}|10:00`, `${dates[3]}|10:30`, `${dates[3]}|11:00`,
      ],
      updatedAt: Date.now() - 2400_000,
    },
    {
      id: 'demo-maya',
      name: 'Maya Lin',
      slots: [
        `${dates[0]}|10:30`, `${dates[0]}|11:00`, `${dates[0]}|11:30`, `${dates[0]}|15:00`, `${dates[0]}|15:30`,
        `${dates[1]}|10:00`, `${dates[1]}|10:30`, `${dates[1]}|11:00`, `${dates[1]}|14:00`, `${dates[1]}|14:30`,
        `${dates[2]}|14:00`, `${dates[2]}|14:30`, `${dates[2]}|15:00`,
        `${dates[4]}|09:30`, `${dates[4]}|10:00`, `${dates[4]}|10:30`,
      ],
      updatedAt: Date.now() - 1800_000,
    },
    {
      id: 'demo-sam',
      name: 'Sam Patel',
      slots: [
        `${dates[0]}|11:00`, `${dates[0]}|11:30`,
        `${dates[1]}|10:00`, `${dates[1]}|10:30`, `${dates[1]}|11:00`, `${dates[1]}|13:30`, `${dates[1]}|14:00`, `${dates[1]}|14:30`,
        `${dates[2]}|14:00`, `${dates[2]}|14:30`,
        `${dates[3]}|10:00`, `${dates[3]}|10:30`,
      ],
      updatedAt: Date.now() - 900_000,
    },
    {
      id: 'demo-chloe',
      name: 'Chloe Wu',
      slots: [
        `${dates[1]}|10:00`, `${dates[1]}|10:30`, `${dates[1]}|11:00`, `${dates[1]}|14:00`, `${dates[1]}|14:30`,
        `${dates[2]}|13:30`, `${dates[2]}|14:00`, `${dates[2]}|14:30`,
        `${dates[3]}|10:00`, `${dates[3]}|10:30`, `${dates[3]}|11:00`,
      ],
      updatedAt: Date.now() - 300_000,
    },
  ];

  return { event, responses };
}

export async function createEvent(
  input: Omit<TimefulEvent, 'id' | 'createdAt'>
): Promise<{ event: TimefulEvent; storage: 'firestore' | 'local' }> {
  const id = generateShortId(8);
  const event: TimefulEvent = {
    ...input,
    id,
    dates: [...input.dates].sort(),
    createdAt: Date.now(),
  };

  // Always cache locally for instant load & offline resilience
  const localEvents = readLocalMap<TimefulEvent>(LOCAL_EVENTS_KEY);
  localEvents[id] = event;
  writeLocalMap(LOCAL_EVENTS_KEY, localEvents);
  saveRecentEvent({ id: event.id, name: event.name, createdAt: event.createdAt });

  try {
    await Promise.race([
      setDoc(doc(db, 'events', id), event),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 4500)),
    ]);
    return { event, storage: 'firestore' };
  } catch (err) {
    console.warn('[Timeful] Firestore write failed, using local storage fallback:', err);
    return { event, storage: 'local' };
  }
}

export function subscribeEvent(
  eventId: string,
  callbacks: {
    onEvent: (event: TimefulEvent | null, source: 'firestore' | 'local') => void;
    onResponses: (responses: EventResponse[]) => void;
    onError?: (err: Error) => void;
  }
): () => void {
  if (eventId === 'demo') {
    const demo = getDemoEvent();
    const localResponses = readLocalMap<Record<string, EventResponse>>(LOCAL_RESPONSES_KEY)['demo'];
    const mergedResponses = localResponses
      ? Object.values(localResponses)
      : demo.responses;
    callbacks.onEvent(demo.event, 'local');
    callbacks.onResponses(mergedResponses);
    return () => {};
  }

  const localEvent = readLocalMap<TimefulEvent>(LOCAL_EVENTS_KEY)[eventId] || null;
  const localRespMap = readLocalMap<Record<string, EventResponse>>(LOCAL_RESPONSES_KEY)[eventId] || {};

  let resolvedFromFirestore = false;
  const unsubs: Unsubscribe[] = [];

  try {
    const eventRef = doc(db, 'events', eventId);
    const unsubEvent = onSnapshot(
      eventRef,
      (snap) => {
        resolvedFromFirestore = true;
        if (snap.exists()) {
          const data = snap.data() as TimefulEvent;
          callbacks.onEvent(data, 'firestore');
        } else if (localEvent) {
          callbacks.onEvent(localEvent, 'local');
        } else {
          callbacks.onEvent(null, 'firestore');
        }
      },
      (err) => {
        console.warn('[Timeful] Firestore event listener error:', err);
        callbacks.onEvent(localEvent, 'local');
        callbacks.onResponses(Object.values(localRespMap));
        callbacks.onError?.(err);
      }
    );
    unsubs.push(unsubEvent);

    const responsesRef = collection(db, 'events', eventId, 'responses');
    const unsubResp = onSnapshot(
      responsesRef,
      (snap) => {
        const list: EventResponse[] = [];
        snap.forEach((d) => list.push(d.data() as EventResponse));
        list.sort((a, b) => a.updatedAt - b.updatedAt);
        callbacks.onResponses(list);
      },
      (err) => {
        console.warn('[Timeful] Firestore responses listener error:', err);
        if (!resolvedFromFirestore) {
          callbacks.onResponses(Object.values(localRespMap));
        }
      }
    );
    unsubs.push(unsubResp);
  } catch (err) {
    callbacks.onEvent(localEvent, 'local');
    callbacks.onResponses(Object.values(localRespMap));
    callbacks.onError?.(err as Error);
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function saveResponse(
  eventId: string,
  response: Omit<EventResponse, 'updatedAt'>
): Promise<'firestore' | 'local'> {
  const fullResponse: EventResponse = {
    ...response,
    updatedAt: Date.now(),
  };

  // Save locally first
  const allLocal = readLocalMap<Record<string, EventResponse>>(LOCAL_RESPONSES_KEY);
  if (!allLocal[eventId]) {
    if (eventId === 'demo') {
      const demo = getDemoEvent();
      allLocal[eventId] = Object.fromEntries(demo.responses.map((r) => [r.id, r]));
    } else {
      allLocal[eventId] = {};
    }
  }
  allLocal[eventId][fullResponse.id] = fullResponse;
  writeLocalMap(LOCAL_RESPONSES_KEY, allLocal);

  if (eventId === 'demo') {
    return 'local';
  }

  try {
    await Promise.race([
      setDoc(doc(db, 'events', eventId, 'responses', fullResponse.id), fullResponse),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 4500)),
    ]);
    return 'firestore';
  } catch (err) {
    console.warn('[Timeful] Firestore response write failed, saved locally:', err);
    return 'local';
  }
}

export async function deleteResponse(eventId: string, responseId: string): Promise<void> {
  const allLocal = readLocalMap<Record<string, EventResponse>>(LOCAL_RESPONSES_KEY);
  if (allLocal[eventId]?.[responseId]) {
    delete allLocal[eventId][responseId];
    writeLocalMap(LOCAL_RESPONSES_KEY, allLocal);
  }

  if (eventId === 'demo') return;

  try {
    await deleteDoc(doc(db, 'events', eventId, 'responses', responseId));
  } catch (err) {
    console.warn('[Timeful] Firestore delete failed:', err);
  }
}
