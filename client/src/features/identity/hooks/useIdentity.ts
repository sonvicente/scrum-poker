import { useCallback, useState } from 'react';

const ID_KEY = 'scrum-poker:clientId';
const NAME_KEY = 'scrum-poker:name';

export type Identity = { clientId: string; name: string };

function loadClientId(): string {
  let id = localStorage.getItem(ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(ID_KEY, id);
  }
  return id;
}

export function useIdentity(): { identity: Identity | null; setName: (name: string) => void } {
  const [clientId] = useState(loadClientId);
  const [name, setNameState] = useState<string | null>(() => localStorage.getItem(NAME_KEY));

  const setName = useCallback((next: string) => {
    localStorage.setItem(NAME_KEY, next);
    setNameState(next);
  }, []);

  return { identity: name ? { clientId, name } : null, setName };
}
