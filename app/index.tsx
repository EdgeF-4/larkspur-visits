import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { listVisits, myAgency, myProfile, signOut } from '../src/lib/api';
import { supabase } from '../src/lib/supabase';
import type { Agency, Profile, VisitRow } from '../src/lib/types';
import { Body, Button, Card, Door, Label, Row, Screen, Stack, Strong, Title } from '../src/ui/theme';

export default function Visits() {
  const router = useRouter();
  const [visits, setVisits] = useState<VisitRow[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [agency, setAgency] = useState<Agency | null>(null);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) return router.replace('/sign-in');
        setProfile(await myProfile());
        setAgency(await myAgency());
        setVisits(await listVisits());
      })();
    }, [router]),
  );

  return (
    <Screen>
      <Title>{visits.length === 1 ? '1 visit' : `${visits.length} visits`} this month</Title>
      <Body quiet>{[profile?.full_name, agency?.name].filter(Boolean).join(', ')}</Body>
      {visits.map((v) => (
        <Card key={v.id} onPress={() => router.push(`/visit/${v.id}`)}>
          <Row>
            <Door name={v.clients?.display_name ?? ''} address={v.clients?.address ?? ''} />
            <Stack>
              <Label>
                {new Date(v.starts_at).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}, {v.status}
              </Label>
              <Strong>{v.clients?.display_name}</Strong>
              <Body quiet>{v.clients?.address}</Body>
            </Stack>
          </Row>
        </Card>
      ))}
      {profile?.role === 'manager' ? <Button title="Team and plan" onPress={() => router.push('/team')} /> : null}
      <Button quiet title="Sign out" onPress={async () => { await signOut(); router.replace('/sign-in'); }} />
    </Screen>
  );
}
