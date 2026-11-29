import { expect, it, vi } from 'vitest';
import { UserRepository } from '../src/user-repository';
import { greeting } from '../src/users';

vi.mock('../src/user-repository');

// The fixed reply goes through a variable first. The assertion still checks what the mock was told to return.
it('reads the user', async () => {
  const repository = new UserRepository();
  vi.mocked(repository.findById).mockResolvedValue({ id: 7, name: 'Ana' });
  const user = await repository.findById(7);
  expect(user.name).toBe('Ana'); // expect: QCR-M001
  expect(greeting(user)).toBe('Welcome back, Ana');
});
