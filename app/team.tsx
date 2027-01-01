import { useCallback, useEffect, useState } from 'react';
import { activatePro, createInvite, monthlyReport, myAgency } from '../src/lib/api';
import { addCarer } from '../src/lib/admin';
import type { Agency } from '../src/lib/types';
import { Body, Button, Card, Field, Label, Screen, Title } from '../src/ui/theme';

export default function Team() {
  const [agency, setAgency] = useState<Agency | null>(null);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const load = useCallback(async () => setAgency(await myAgency()), []);
  useEffect(() => { load(); }, [load]);

  async function run(action: () => Promise<string>) {
    try {
      setMessage(await action());
      await load();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  if (!agency) return <Screen><Body>Loading</Body></Screen>;
  const month = new Date().toISOString().slice(0, 7);

  return (
    <Screen>
      <Title>{agency.name}</Title>
      <Card>
        <Label>Plan: {agency.plan}</Label>
        {agency.plan === 'pro' ? (
          <Button title="Monthly report" onPress={() => run(async () => {
            const r = await monthlyReport(month);
            return `${r.done} of ${r.visits} visits done in ${month}`;
          })} />
        ) : (
          <Button title="Upgrade to Pro, $29 a month" onPress={() => run(async () => { await activatePro(); return 'Pro is on'; })} />
        )}
      </Card>
      <Label>Invite</Label>
      <Button quiet title="New carer invite code" onPress={() => run(async () => `Code ${await createInvite('carer')}`)} />
      <Label>Add a carer</Label>
      <Field placeholder="Name" value={name} onChangeText={setName} />
      <Field placeholder="Email" value={email} onChangeText={setEmail} />
      <Field placeholder="Starting password" value={password} onChangeText={setPassword} secureTextEntry />
      <Button quiet title="Add carer" onPress={() => run(async () => {
        await addCarer(agency.id, email, password, name);
        return `${name} can now sign in`;
      })} />
      {message ? <Body>{message}</Body> : null}
    </Screen>
  );
}
