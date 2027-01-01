// The login session lives in the Keychain or Keystore. A session is often larger
// than one secure entry should be, so it is split into pieces.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const PIECE = 600; // characters; at most 1800 bytes
const name = (key: string, part: string | number) => `${key.replace(/[^A-Za-z0-9._-]/g, '_')}.${part}`;

async function remove(key: string) {
  const count = Number((await SecureStore.getItemAsync(name(key, 'count'))) ?? 0);
  await SecureStore.deleteItemAsync(name(key, 'count'));
  for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(name(key, i));
}

async function write(key: string, value: string) {
  await remove(key);
  const count = Math.ceil(value.length / PIECE);
  for (let i = 0; i < count; i++) {
    await SecureStore.setItemAsync(name(key, i), value.slice(i * PIECE, (i + 1) * PIECE));
  }
  await SecureStore.setItemAsync(name(key, 'count'), String(count));
}

async function read(key: string) {
  const count = Number((await SecureStore.getItemAsync(name(key, 'count'))) ?? 0);
  if (!count) return null;
  let value = '';
  for (let i = 0; i < count; i++) {
    const piece = await SecureStore.getItemAsync(name(key, i));
    if (piece === null) return null;
    value += piece;
  }
  return value;
}

const secure = {
  async getItem(key: string) {
    // Move a session saved by an older version, then delete the plain copy.
    const old = await AsyncStorage.getItem(key);
    if (old !== null) {
      await write(key, old);
      await AsyncStorage.removeItem(key);
      return old;
    }
    return read(key);
  },
  setItem: write,
  async removeItem(key: string) {
    await AsyncStorage.removeItem(key);
    await remove(key);
  },
};

// The browser preview has no Keystore.
export const sessionStorage = Platform.OS === 'web' ? AsyncStorage : secure;
