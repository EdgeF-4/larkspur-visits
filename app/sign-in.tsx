import { useRouter } from 'expo-router';
import { useState } from 'react';
import { signIn, signUp } from '../src/lib/api';
import { Body, Button, Field, Screen, Title } from '../src/ui/theme';

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  async function run(action: () => Promise<unknown>, next: '/' | '/join') {
    setMessage('');
    try {
      await action();
      router.replace(next);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <Screen>
      <Title>Your visits, in your pocket</Title>
      <Field placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" testID="email" />
      <Field placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry testID="password" />
      <Button title="Sign in" onPress={() => run(() => signIn(email, password), '/')} />
      <Button quiet title="I have an invite code" onPress={() => run(() => signUp(email, password, email), '/join')} />
      {message ? <Body>{message}</Body> : null}
    </Screen>
  );
}
