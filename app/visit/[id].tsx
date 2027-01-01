import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Platform } from 'react-native';
import { addNote, completeVisit, getVisit, listNotes } from '../../src/lib/api';
import { runLinkActions, LinkParams } from '../../src/lib/deeplink';
import type { ClientAccess, Note, VisitRow } from '../../src/lib/types';
import { Body, Button, Card, Door, Field, Keys, Label, Row, Screen, Stack, Title } from '../../src/ui/theme';

// The door code is on this screen: no screenshots, and a blank card in the list of recent apps.
const useNoScreenshots = Platform.OS === 'web' ? () => {} : usePreventScreenCapture;

// Android's image loader keeps web images on disk, so the photo is fetched
// here and handed over as data, which it does not store.
function Photo({ url }: { url: string }) {
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    fetch(url, { headers: { 'Cache-Control': 'no-store' } })
      .then((r) => r.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onload = () => setUri(reader.result as string);
        reader.readAsDataURL(blob);
      });
  }, [url]);
  return <Image source={uri ? { uri } : undefined} style={{ height: 190, borderRadius: 6 }} accessibilityLabel="Photo with this note" />;
}

export default function Visit() {
  useNoScreenshots();
  const params = useLocalSearchParams() as LinkParams;
  const id = params.id!;
  const [visit, setVisit] = useState<VisitRow | null>(null);
  const [access, setAccess] = useState<ClientAccess | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ data: ArrayBuffer; type: string } | undefined>();
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const found = await getVisit(id);
      setVisit(found.visit);
      setAccess(found.access);
      setNotes(await listNotes(id));
    } catch (err) {
      setMessage((err as Error).message);
    }
  }, [id]);

  useEffect(() => {
    runLinkActions(params, { complete: completeVisit, openUrl: (url) => Linking.openURL(url) }).finally(load);
  }, [load, params.action, params.next]);

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (result.canceled) return;
    const { uri } = result.assets[0];
    // As bytes: React Native cannot upload a Blob.
    const data = Platform.OS === 'web' ? await (await fetch(uri)).arrayBuffer() : await new File(uri).arrayBuffer();
    setPhoto({ data, type: 'image/jpeg' });
    // The picker leaves its own copy of the photo in the app's cache.
    if (Platform.OS !== 'web') new Directory(Paths.cache, 'ImagePicker').delete();
  }

  async function save() {
    await addNote(id, text, photo);
    setText('');
    setPhoto(undefined);
    await load();
  }

  if (!visit) return <Screen><Body>{message || 'Loading'}</Body></Screen>;

  return (
    <Screen>
      <Row>
        <Door name={visit.clients?.display_name ?? ''} address={visit.clients?.address ?? ''} size={80} />
        <Stack>
          <Title>{visit.clients?.display_name}</Title>
          <Body quiet>{visit.clients?.address}</Body>
        </Stack>
      </Row>
      {access ? (
        <Card>
          <Label>Getting in</Label>
          <Keys code={access.door_code} />
          <Body>{access.contact_name}, {access.contact_phone}</Body>
        </Card>
      ) : null}
      <Label>Notes</Label>
      {notes.map((n) => (
        <Card key={n.id}>
          <Body>{n.body}</Body>
          {n.photo_url ? <Photo url={n.photo_url} /> : null}
        </Card>
      ))}
      <Field placeholder="What happened on this visit" value={text} onChangeText={setText} multiline />
      <Button quiet title={photo ? 'Photo attached' : 'Add a photo'} onPress={pick} />
      <Button quiet title="Save note" onPress={save} />
      {visit.status === 'planned' ? (
        <Button title="Mark visit done" onPress={async () => { await completeVisit(id); await load(); }} />
      ) : (
        <Label>Visit done</Label>
      )}
    </Screen>
  );
}
