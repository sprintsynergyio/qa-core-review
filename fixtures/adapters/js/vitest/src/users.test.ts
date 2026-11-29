import { expect, it, vi } from 'vitest';
import { UserRepository } from './user-repository';
import { UserService } from './user-service';

vi.mock('./user-repository');

it('greets the user that the repository returns', async () => {
  const repository = new UserRepository();
  vi.mocked(repository.findById).mockResolvedValue({ id: 7, name: 'Ana' });
  const service = new UserService(repository);
  const greeting = await service.greeting(7);
  expect(greeting).toBe('Welcome back, Ana');
});

it('reads the user back from the mock', async () => {
  const repository = new UserRepository();
  vi.mocked(repository.findById).mockResolvedValue({ id: 7, name: 'Ana' });
  const user = await repository.findById(7);
  expect(user.name).toBe('Ana');
});
