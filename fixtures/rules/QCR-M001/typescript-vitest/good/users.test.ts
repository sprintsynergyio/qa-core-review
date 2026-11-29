import { expect, it, vi } from 'vitest';
import { UserRepository } from '../src/user-repository';
import { UserService } from '../src/users';

vi.mock('../src/user-repository');

// The reply of the mock goes into the code under test, and the result of that code is checked.
it('greets the user', async () => {
  const repository = new UserRepository();
  vi.mocked(repository.findById).mockResolvedValue({ id: 7, name: 'Ana' });
  const text = await new UserService(repository).greeting(7);
  expect(text).toBe('Welcome back, Ana');
});
