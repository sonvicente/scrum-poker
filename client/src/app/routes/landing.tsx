import { NameForm } from '@/features/identity/components/NameForm';
import { useIdentity } from '@/features/identity/hooks/useIdentity';

// Placeholder: the room feature plugs in here in the next task.
export function LandingRoute() {
  const { identity, setName } = useIdentity();
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      {identity ? <p>Olá, {identity.name}</p> : <NameForm onSubmit={setName} />}
    </main>
  );
}
