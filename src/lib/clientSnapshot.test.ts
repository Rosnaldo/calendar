import { clientOfTask, clientSnapshot, findClientSnapshot, withClientSnapshot } from './clientSnapshot';

const maria = { id: 'c1', name: 'Maria', address: 'Rua A, 10', phone: '' };

describe('clientSnapshot', () => {
  it('copies only the client fields that have a value', () => {
    expect(clientSnapshot({ ...maria, createdAt: 'x' } as never)).toEqual({ id: 'c1', name: 'Maria', address: 'Rua A, 10' });
    expect(clientSnapshot(null)).toBeNull();
  });

  it('finds the client by id', () => {
    expect(findClientSnapshot('c1', [maria])).toEqual({ id: 'c1', name: 'Maria', address: 'Rua A, 10' });
    expect(findClientSnapshot('none', [maria])).toBeNull();
    expect(findClientSnapshot('c9', [maria])).toBeNull();
  });

  it('reads the copy of a history task first, else the live client', () => {
    expect(clientOfTask({ client: { id: 'c1', name: 'Maria (antiga)' } }, [maria])?.name).toBe('Maria (antiga)');
    expect(clientOfTask({ clientId: 'c1' }, [maria])?.name).toBe('Maria');
    expect(clientOfTask({ clientId: 'c9' }, [maria])).toBeNull();
  });

  it('turns a live task into history fields', () => {
    const out = withClientSnapshot({ id: 't1', clientId: 'c1', duration: 2 }, [maria]);
    expect(out).toEqual({ id: 't1', duration: 2, client: { id: 'c1', name: 'Maria', address: 'Rua A, 10' } });
  });
});
