import { backupDocs, backupName, makeBackup } from './backup';

describe('backup copies', () => {
  it('counts only real records and leaves out its own row', () => {
    const b = makeBackup(
      [
        { ns: 'fahrtenbuch', id: 't1', data: { km: 1 } },
        { ns: 'fahrtenbuch', id: 'settings', data: {} },
        { ns: '_profile', id: 'gdbackup', data: { at: 1 } },
        { ns: '_profile', id: 'bank', data: {} },
      ],
      { s: 1 },
      'a@b.c',
      new Date('2026-12-26T10:00:00Z'),
    );
    expect(b.n).toBe(1);
    expect(Object.keys(b.out.docs)).toEqual(['fahrtenbuch', '_profile']);
    expect(b.out.docs['_profile']).toHaveLength(1);
    expect(backupName(new Date('2026-12-26T10:00:00Z'))).toBe('TB-Transport 2026-12-26.json');
  });

  it('reads new copies, old Claude exports, and refuses other files', () => {
    expect(
      backupDocs({ app: 'TB Transport', docs: { ausgaben: [{ id: 'e1', data: 1 }] }, status: 2 }),
    ).toEqual({
      docs: { ausgaben: [{ id: 'e1', data: 1 }] },
      status: 2,
    });
    expect(backupDocs({ fahrtenbuch: [{ id: 't', data: 0 }] })?.docs['fahrtenbuch']).toHaveLength(
      1,
    );
    expect(backupDocs({ hello: 1 })).toBeNull();
    expect(backupDocs('x')).toBeNull();
  });
});
