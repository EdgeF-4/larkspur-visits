import { useRouter } from 'expo-router';
import { useState } from 'react';
import { redeemInvite } from '../src/lib/api';
import { Body, Button, Field, Screen, Title } from '../src/ui/theme';

export default function Join() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');

  return (
    <Screen>
      <Title>Enter your invite code</Title>
      <Field placeholder="Invite code" value={code} onChangeText={setCode} />
      <Button title="Join" onPress={async () => {
        try {
          if (await redeemInvite(code)) router.replace('/');
          else setMessage('That code did not work');
        } catch (err) {
          setMessage((err as Error).message);
        }
      }} />
      {message ? <Body>{message}</Body> : null}
    </Screen>
  );
}
